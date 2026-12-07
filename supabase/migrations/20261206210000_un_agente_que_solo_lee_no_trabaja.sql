-- ===========================================================================
--  Un agente que solo lee no trabaja
-- ===========================================================================
--
--  Con las tres herramientas de escritura que había, un agente podía anotar
--  movimientos y cobros, y nada más. No podía dar de alta un cliente, así que
--  no podía cotizarle; no podía cotizar, así que no podía facturar. Y hay un
--  problema anterior a todos esos: **no tenía de dónde sacar los
--  identificadores**. `anotar_movimiento` pide una cuenta, una categoría y un
--  trabajo, y la única herramienta que devolvía identificadores era
--  `cuanto_tengo`, que solo trae los de las cuentas.
--
--  Esta migración añade catorce herramientas: una de lectura que publica el
--  catálogo de identificadores, y trece de escritura que cubren el ciclo
--  entero —cliente, servicio, cotización, cronograma, emisión, documento,
--  horas— sin abrir un solo camino nuevo a la base.
--
--  Lo que NO cambia, y es lo que sostiene todo esto:
--
--  1. Las tablas que se tocan tienen RLS **forzada** y sus políticas son
--     `TO PUBLIC`, así que se aplican también al dueño de estas funciones.
--     `mcp_llamar` ya se hace pasar por el dueño del token antes de llamar
--     aquí, de modo que la política `clients_insert` —que exige rol owner,
--     admin, finance o commercial— se evalúa contra esa persona. Un token de
--     quien solo puede mirar no inserta, y el no lo dice la base, no este
--     archivo. Por eso ninguna función de aquí comprueba roles a mano: hacerlo
--     sería escribir una segunda vez una regla que ya está, y las dos se
--     separarían algún día.
--
--  2. Todo identificador que llega pasa por `app.mcp_de_la_org` antes de
--     llegar a una puerta. Es lo que impide que un token de una empresa
--     escriba en la otra.
--
--  3. Lo que ya tenía puerta se llama por su puerta: `emitir_cotizacion`,
--     `cambiar_estado_cotizacion`, `guardar_cronograma`, `emitir_documento`,
--     `add_quote_line_from_service`, `anotar_horas`, `actualizar_trabajo`.
--     Así las validaciones de negocio corren igual que cuando las dispara una
--     persona desde la pantalla: un cronograma que no suma el total se rechaza
--     al agente por la misma razón y con el mismo mensaje.
--
--  Lo que sigue estando cerrado a propósito: pagar una factura de proveedor,
--  anular cualquier cosa, borrar cualquier cosa, tocar los interruptores del
--  MCP, crear o revocar llaves, y mover dinero entre cuentas propias.
--
--  F5-8.
-- ===========================================================================


-- ---------------------------------------------------------------------------
-- Un ayudante más: el entero
-- ---------------------------------------------------------------------------
--
-- Los minutos de `anotar_horas` son un entero, y un entero que llega como
-- «3.5» o como «tres» tiene que morir aquí y no dentro de la puerta.

create or replace function app.mcp_entero(p_args jsonb, p_nombre text, p_obligatorio boolean default true)
returns integer
language plpgsql immutable set search_path = public, pg_temp as $fn$
declare v_txt text := nullif(btrim(coalesce(p_args ->> p_nombre, '')), '');
begin
  if v_txt is null then
    if p_obligatorio then
      raise exception 'falta_argumento: hace falta «%»', p_nombre;
    end if;
    return null;
  end if;

  if v_txt !~ '^-?[0-9]+$' then
    raise exception 'argumento_invalido: «%» tiene que ser un número entero', p_nombre;
  end if;

  return v_txt::integer;
end $fn$;


-- ---------------------------------------------------------------------------
-- La herramienta que hace usables a las demás
-- ---------------------------------------------------------------------------
--
-- Sin esto, un agente que quiere anotar un gasto tiene que adivinar un uuid.
-- Devuelve nombres **y** identificadores de todo lo que las herramientas de
-- escritura piden como argumento.
--
-- Los costos de los insumos salen solo si el dueño del token puede verlos:
-- `can_see_costs` es la misma comprobación que decide si la pantalla de un rol
-- comercial enseña el margen. Un token no amplía lo que su dueño ve.

create or replace function app.mcp_mi_catalogo(p_org uuid, p_args jsonb)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $fn$
declare
  v_ent    uuid    := app.mcp_empresa(p_org, p_args);
  v_costos boolean := app.can_see_costs(p_org);
begin
  return jsonb_build_object(
    'empresas', coalesce((
      select jsonb_agg(jsonb_build_object(
               'empresa_id', le.id,
               'razon_social', le.legal_name,
               'ruc', le.tax_id,
               'moneda', le.default_currency_code)
             order by le.legal_name)
        from legal_entities le
       where le.organization_id = p_org and le.is_active
         and (v_ent is null or le.id = v_ent)), '[]'::jsonb),

    'cuentas', coalesce((
      select jsonb_agg(jsonb_build_object(
               'cuenta_id', a.id, 'cuenta', a.name, 'banco', a.bank_name,
               'moneda', a.currency_code, 'empresa_id', a.legal_entity_id)
             order by a.name)
        from cash_accounts a
       where a.organization_id = p_org and a.is_active
         and (v_ent is null or a.legal_entity_id = v_ent)), '[]'::jsonb),

    'clientes', coalesce((
      select jsonb_agg(jsonb_build_object(
               'cliente_id', c.id, 'nombre', c.name, 'ruc', c.tax_id, 'correo', c.email)
             order by c.name)
        from clients c
       where c.organization_id = p_org and c.is_active), '[]'::jsonb),

    'proveedores', coalesce((
      select jsonb_agg(jsonb_build_object(
               'proveedor_id', s.id, 'nombre', s.name, 'ruc', s.tax_id)
             order by s.name)
        from suppliers s
       where s.organization_id = p_org and s.is_active), '[]'::jsonb),

    'servicios', coalesce((
      select jsonb_agg(jsonb_build_object(
               'servicio_id', sv.id, 'codigo', sv.code, 'nombre', sv.name,
               'tipo', sv.kind, 'moneda', sv.suggested_currency_code,
               'honorario_pct', sv.default_fee_pct::text,
               'empresa_id', sv.legal_entity_id,
               'categoria', sc.name)
             order by sv.code)
        from services sv
        left join service_categories sc on sc.id = sv.category_id
       where sv.organization_id = p_org and sv.is_active
         and (v_ent is null or sv.legal_entity_id = v_ent)), '[]'::jsonb),

    'categorias_de_servicio', coalesce((
      select jsonb_agg(jsonb_build_object('categoria_id', sc.id, 'nombre', sc.name)
             order by sc.sort, sc.name)
        from service_categories sc
       where sc.organization_id = p_org and sc.is_active), '[]'::jsonb),

    'categorias_de_dinero', coalesce((
      select jsonb_agg(jsonb_build_object(
               'categoria_id', fc.id, 'nombre', fc.name, 'direccion', fc.direction)
             order by fc.direction, fc.name)
        from financial_categories fc
       where fc.organization_id = p_org), '[]'::jsonb),

    'insumos', coalesce((
      select jsonb_agg(jsonb_build_object(
               'insumo_id', ci.id, 'nombre', ci.name, 'tipo', ci.kind,
               'unidad', ci.unit, 'moneda', ci.currency_code,
               'costo_unitario', case when v_costos then ci.unit_cost::text else null end)
             order by ci.name)
        from cost_items ci
       where ci.organization_id = p_org and ci.is_active), '[]'::jsonb),

    'marcas', coalesce((
      select jsonb_agg(jsonb_build_object('marca_id', b.id, 'nombre', b.name)
             order by b.name)
        from brands b
       where b.organization_id = p_org), '[]'::jsonb),

    'impuestos', coalesce((
      select jsonb_agg(jsonb_build_object(
               'nombre', tr.name, 'tasa_pct', tr.rate::text,
               'por_defecto', tr.is_default, 'empresa_id', tr.legal_entity_id)
             order by tr.name)
        from tax_rates tr
       where tr.organization_id = p_org
         and (v_ent is null or tr.legal_entity_id = v_ent)), '[]'::jsonb),

    'cotizaciones_abiertas', coalesce((
      select jsonb_agg(jsonb_build_object(
               'cotizacion_id', q.id, 'numero', q.number, 'estado', q.status,
               'cliente', c.name, 'moneda', q.currency_code)
             order by q.created_at desc)
        from quotes q
        join clients c on c.id = q.client_id
       where q.organization_id = p_org
         and q.status in ('draft', 'sent', 'negotiation', 'approved')
         and (v_ent is null or q.legal_entity_id = v_ent)), '[]'::jsonb),

    'trabajos_abiertos', coalesce((
      select jsonb_agg(jsonb_build_object(
               'trabajo_id', j.id, 'nombre', j.name, 'estado', j.status,
               'cliente', c.name)
             order by j.created_at desc)
        from jobs j
        join clients c on c.id = j.client_id
       where j.organization_id = p_org
         and (v_ent is null or j.legal_entity_id = v_ent)), '[]'::jsonb),

    'cuotas_por_documentar', coalesce((
      select jsonb_agg(jsonb_build_object(
               'cuota_id', psi.id, 'concepto', psi.label,
               'importe', psi.amount::text, 'moneda', psi.currency_code,
               'vence', psi.due_date, 'cotizacion', q.number)
             order by psi.due_date)
        from payment_schedule_items psi
        join quotes q on q.id = psi.quote_id
       where psi.organization_id = p_org
         and psi.status = 'planned'
         and (v_ent is null or psi.legal_entity_id = v_ent)), '[]'::jsonb));
end $fn$;


-- ---------------------------------------------------------------------------
-- Fichas: lo que no es dinero
-- ---------------------------------------------------------------------------
--
-- Un cliente, un proveedor, un insumo y un servicio son fichas. No mueven
-- caja, no cambian ningún resultado y se desactivan sin dejar un agujero. Son
-- las que un agente puede crear con menos consecuencia, y las que más falta
-- hacen: sin cliente no hay cotización, y sin servicio no hay línea.
--
-- Van por `insert` directo, igual que la pantalla. No es un atajo: la política
-- de inserción de cada tabla es la que decide, y es la misma que se le aplica
-- a una persona.

create or replace function app.mcp_crear_cliente(p_org uuid, p_args jsonb)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $fn$
declare
  v_nombre text := app.mcp_texto(p_args, 'nombre');
  v_correo text := app.mcp_texto(p_args, 'correo', false);
  v_fila   clients;
begin
  -- Si va a recibir avisos de cobro, el correo tiene que parecer un correo:
  -- una dirección mal escrita se descubre el día que el aviso no llega.
  if v_correo is not null and v_correo !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'correo_invalido: «%» no parece una dirección de correo', v_correo;
  end if;

  insert into clients (organization_id, name, tax_id, email, notes)
  values (p_org, v_nombre,
          app.mcp_texto(p_args, 'ruc', false),
          v_correo,
          app.mcp_texto(p_args, 'notas', false))
  returning * into v_fila;

  return jsonb_build_object(
    'cliente_id', v_fila.id, 'nombre', v_fila.name,
    'ruc', v_fila.tax_id, 'correo', v_fila.email);
end $fn$;

create or replace function app.mcp_crear_proveedor(p_org uuid, p_args jsonb)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $fn$
declare v_fila suppliers;
begin
  insert into suppliers (organization_id, name, tax_id, email, notes)
  values (p_org,
          app.mcp_texto(p_args, 'nombre'),
          app.mcp_texto(p_args, 'ruc', false),
          app.mcp_texto(p_args, 'correo', false),
          app.mcp_texto(p_args, 'notas', false))
  returning * into v_fila;

  return jsonb_build_object(
    'proveedor_id', v_fila.id, 'nombre', v_fila.name, 'ruc', v_fila.tax_id);
end $fn$;

create or replace function app.mcp_crear_insumo(p_org uuid, p_args jsonb)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $fn$
declare
  v_tipo   text := coalesce(app.mcp_texto(p_args, 'tipo', false), 'other');
  v_ent    uuid := app.mcp_uuid(p_args, 'empresa', false);
  v_moneda text := upper(coalesce(app.mcp_texto(p_args, 'moneda', false), 'PEN'));
  v_fila   cost_items;
begin
  if v_tipo not in ('role', 'tool', 'external', 'other') then
    raise exception
      'tipo_invalido: «tipo» es «role» (una persona), «tool» (una herramienta), «external» (un tercero) u «other»';
  end if;

  perform app.mcp_de_la_org(p_org, 'legal_entities', v_ent);

  insert into cost_items (organization_id, name, kind, unit, unit_cost, currency_code, notes, legal_entity_id)
  values (p_org,
          app.mcp_texto(p_args, 'nombre'),
          v_tipo::cost_item_kind,
          app.mcp_texto(p_args, 'unidad'),
          app.mcp_importe(p_args, 'costo_unitario'),
          v_moneda,
          app.mcp_texto(p_args, 'notas', false),
          v_ent)
  returning * into v_fila;

  return jsonb_build_object(
    'insumo_id', v_fila.id, 'nombre', v_fila.name, 'tipo', v_fila.kind,
    'unidad', v_fila.unit, 'costo_unitario', v_fila.unit_cost::text,
    'moneda', v_fila.currency_code);
end $fn$;

create or replace function app.mcp_crear_servicio(p_org uuid, p_args jsonb)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $fn$
declare
  v_ent  uuid := app.mcp_uuid(p_args, 'empresa');
  v_cat  uuid := app.mcp_uuid(p_args, 'categoria', false);
  v_tipo text := coalesce(app.mcp_texto(p_args, 'tipo', false), 'one_off');
  v_fila services;
begin
  if v_tipo not in ('one_off', 'recurring', 'retainer') then
    raise exception
      'tipo_invalido: «tipo» es «one_off» (un trabajo y se acaba), «recurring» (se repite) o «retainer» (fee mensual)';
  end if;

  perform app.mcp_de_la_org(p_org, 'legal_entities', v_ent);
  perform app.mcp_de_la_org(p_org, 'service_categories', v_cat);

  insert into services (
    organization_id, legal_entity_id, code, name, category_id, description,
    kind, periodicity, suggested_currency_code, default_fee_pct)
  values (
    p_org, v_ent,
    app.mcp_texto(p_args, 'codigo'),
    app.mcp_texto(p_args, 'nombre'),
    v_cat,
    app.mcp_texto(p_args, 'descripcion', false),
    v_tipo::service_kind,
    app.mcp_texto(p_args, 'periodicidad', false),
    upper(coalesce(app.mcp_texto(p_args, 'moneda', false), 'PEN')),
    coalesce(app.mcp_importe(p_args, 'honorario_pct', false), 0))
  returning * into v_fila;

  return jsonb_build_object(
    'servicio_id', v_fila.id, 'codigo', v_fila.code, 'nombre', v_fila.name,
    'tipo', v_fila.kind, 'moneda', v_fila.suggested_currency_code,
    'honorario_pct', v_fila.default_fee_pct::text);
end $fn$;

-- La receta de un servicio: qué insumos lleva y cuántos. Es lo que permite
-- que «Cada trabajo» compare lo cotizado contra lo real, así que un servicio
-- sin receta cotiza, pero no dice nada sobre si dejó margen.
create or replace function app.mcp_agregar_costo_a_servicio(p_org uuid, p_args jsonb)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $fn$
declare
  v_srv    uuid := app.mcp_uuid(p_args, 'servicio');
  v_ins    uuid := app.mcp_uuid(p_args, 'insumo', false);
  v_etq    text := app.mcp_texto(p_args, 'etiqueta', false);
  v_unidad text := app.mcp_texto(p_args, 'unidad', false);
  v_costo  numeric := app.mcp_importe(p_args, 'costo_unitario', false);
  v_moneda text := app.mcp_texto(p_args, 'moneda', false);
  v_item   cost_items;
  v_fila   service_cost_lines;
begin
  perform app.mcp_de_la_org(p_org, 'services', v_srv);
  perform app.mcp_de_la_org(p_org, 'cost_items', v_ins);

  -- O sale de un insumo del catálogo, o se describe entera. A medias no:
  -- una línea sin etiqueta y sin insumo es una cifra que nadie sabe qué es.
  if v_ins is null and v_etq is null then
    raise exception
      'falta_argumento: hace falta «insumo» (uno del catálogo) o «etiqueta» con «unidad», «costo_unitario» y «moneda»';
  end if;

  if v_ins is not null then
    select * into v_item from cost_items where id = v_ins;
    v_unidad := coalesce(v_unidad, v_item.unit);
    v_costo  := coalesce(v_costo, v_item.unit_cost);
    v_moneda := coalesce(v_moneda, v_item.currency_code);
  end if;

  if v_unidad is null or v_costo is null or v_moneda is null then
    raise exception
      'falta_argumento: una línea suelta necesita «unidad», «costo_unitario» y «moneda»';
  end if;

  insert into service_cost_lines (
    organization_id, service_id, cost_item_id, label, quantity, unit_cost, unit, currency_code, sort)
  values (
    p_org, v_srv, v_ins, v_etq,
    app.mcp_importe(p_args, 'cantidad'),
    v_costo, v_unidad, upper(v_moneda),
    coalesce((select max(x.sort) + 1 from service_cost_lines x where x.service_id = v_srv), 0))
  returning * into v_fila;

  return jsonb_build_object(
    'linea_id', v_fila.id, 'servicio_id', v_fila.service_id,
    'concepto', coalesce(v_fila.label, v_item.name),
    'cantidad', v_fila.quantity::text, 'unidad', v_fila.unit,
    'costo_unitario', v_fila.unit_cost::text, 'moneda', v_fila.currency_code);
end $fn$;


-- ---------------------------------------------------------------------------
-- El ciclo comercial
-- ---------------------------------------------------------------------------
--
-- Una cotización nace en borrador y no vale nada hasta que se emite. El orden
-- es: crearla, ponerle líneas, emitirla (queda una versión congelada con su
-- sha256), aprobarla, ponerle el cronograma de cobro, y de cada cuota sale un
-- documento. Cada paso tiene su puerta y cada puerta ya valida lo suyo; aquí
-- solo se traducen los argumentos.

create or replace function app.mcp_crear_cotizacion(p_org uuid, p_args jsonb)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $fn$
declare
  v_ent  uuid := app.mcp_uuid(p_args, 'empresa');
  v_cli  uuid := app.mcp_uuid(p_args, 'cliente');
  v_mar  uuid := app.mcp_uuid(p_args, 'marca', false);
  v_e    legal_entities;
  v_imp  tax_rates;
  v_fila quotes;
begin
  perform app.mcp_de_la_org(p_org, 'legal_entities', v_ent);
  perform app.mcp_de_la_org(p_org, 'clients', v_cli);
  perform app.mcp_de_la_org(p_org, 'brands', v_mar);

  select * into v_e from legal_entities where id = v_ent;

  -- El número lo asigna la base con un lock, nunca el agente: dos
  -- cotizaciones a la vez con el mismo número es un problema que no se ve
  -- hasta que las dos están firmadas.
  select * into v_imp from tax_rates
   where legal_entity_id = v_ent and is_default limit 1;

  insert into quotes (
    organization_id, legal_entity_id, brand_id, client_id, number,
    currency_code, tax_rate_pct, tax_label, valid_until, notes)
  values (
    p_org, v_ent, v_mar, v_cli, next_quote_number(v_ent),
    v_e.default_currency_code,
    coalesce(v_imp.rate, 0), v_imp.name,
    app.mcp_fecha(p_args, 'validez'),
    app.mcp_texto(p_args, 'notas', false))
  returning * into v_fila;

  return jsonb_build_object(
    'cotizacion_id', v_fila.id, 'numero', v_fila.number,
    'estado', v_fila.status, 'moneda', v_fila.currency_code,
    'impuesto', v_fila.tax_label, 'impuesto_pct', v_fila.tax_rate_pct::text,
    'siguiente_paso', 'Añade líneas con «agregar_linea» y luego emítela con «emitir_cotizacion».');
end $fn$;

create or replace function app.mcp_agregar_linea(p_org uuid, p_args jsonb)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $fn$
declare
  v_cot  uuid := app.mcp_uuid(p_args, 'cotizacion');
  v_srv  uuid := app.mcp_uuid(p_args, 'servicio');
  v_id   uuid;
  v_fila quote_lines;
begin
  perform app.mcp_de_la_org(p_org, 'quotes', v_cot);
  perform app.mcp_de_la_org(p_org, 'services', v_srv);

  v_id := add_quote_line_from_service(
    p_quote    => v_cot,
    p_service  => v_srv,
    p_quantity => coalesce(app.mcp_importe(p_args, 'cantidad', false), 1));

  select * into v_fila from quote_lines where id = v_id;

  return jsonb_build_object(
    'linea_id', v_fila.id, 'cotizacion_id', v_fila.quote_id,
    'cantidad', v_fila.quantity::text);
end $fn$;

create or replace function app.mcp_poner_cronograma(p_org uuid, p_args jsonb)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $fn$
declare
  v_cot    uuid  := app.mcp_uuid(p_args, 'cotizacion');
  v_cuotas jsonb := p_args -> 'cuotas';
  v_cta    uuid;
  v_fila   jsonb;
begin
  perform app.mcp_de_la_org(p_org, 'quotes', v_cot);

  if v_cuotas is null or jsonb_typeof(v_cuotas) <> 'array' or jsonb_array_length(v_cuotas) = 0 then
    raise exception
      'falta_argumento: «cuotas» es una lista con «concepto», «importe», «vence» y «cuenta» en cada una';
  end if;

  -- Cada cuenta que venga dentro de la lista se comprueba igual que un
  -- argumento de primer nivel. Un identificador escondido en un array sigue
  -- siendo un identificador que puede ser de la otra empresa.
  for v_cta in
    select (x ->> 'cuenta')::uuid from jsonb_array_elements(v_cuotas) x
     where nullif(btrim(coalesce(x ->> 'cuenta', '')), '') is not null
  loop
    perform app.mcp_de_la_org(p_org, 'cash_accounts', v_cta);
  end loop;

  select jsonb_agg(jsonb_build_object(
           'cuota_id', s.id, 'concepto', s.label,
           'importe', s.amount::text, 'moneda', s.currency_code,
           'vence', s.due_date, 'estado', s.status) order by s.due_date)
    into v_fila
    from guardar_cronograma(v_cot, (
      select jsonb_agg(jsonb_build_object(
               'label',           x ->> 'concepto',
               'amount',          x ->> 'importe',
               'due_date',        x ->> 'vence',
               'cash_account_id', nullif(btrim(coalesce(x ->> 'cuenta', '')), ''))
             order by ord)
        from jsonb_array_elements(v_cuotas) with ordinality t(x, ord))) s;

  return jsonb_build_object('cuotas', coalesce(v_fila, '[]'::jsonb));
end $fn$;

create or replace function app.mcp_mover_cotizacion(p_org uuid, p_args jsonb)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $fn$
declare
  v_cot    uuid := app.mcp_uuid(p_args, 'cotizacion');
  v_estado text := app.mcp_texto(p_args, 'estado');
  v_nuevo  quote_status;
begin
  perform app.mcp_de_la_org(p_org, 'quotes', v_cot);

  -- `void` no está en la lista: anular es de una persona. Y las transiciones
  -- que no valen las rechaza `cambiar_estado_cotizacion`, no esto.
  if v_estado not in ('draft', 'sent', 'negotiation', 'approved', 'rejected', 'expired') then
    raise exception
      'estado_invalido: «estado» es draft, sent, negotiation, approved, rejected o expired. Anular es de una persona.';
  end if;

  v_nuevo := cambiar_estado_cotizacion(
    p_quote => v_cot,
    p_to    => v_estado::quote_status,
    p_note  => app.mcp_texto(p_args, 'nota', false));

  return jsonb_build_object('cotizacion_id', v_cot, 'estado', v_nuevo);
end $fn$;

create or replace function app.mcp_emitir_cotizacion(p_org uuid, p_args jsonb)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $fn$
declare
  v_cot uuid := app.mcp_uuid(p_args, 'cotizacion');
  v_ver record;
begin
  perform app.mcp_de_la_org(p_org, 'quotes', v_cot);

  select * into v_ver from emitir_cotizacion(
    p_quote => v_cot,
    p_note  => app.mcp_texto(p_args, 'nota', false));

  return jsonb_build_object(
    'cotizacion_id', v_cot,
    'version', v_ver.version_no,
    'huella', v_ver.snapshot_sha256,
    'nota', 'La versión queda congelada. Lo que se cotizó ya no cambia aunque cambien los precios.');
end $fn$;

create or replace function app.mcp_emitir_documento(p_org uuid, p_args jsonb)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $fn$
declare
  v_cuota uuid := app.mcp_uuid(p_args, 'cuota');
  v_tipo  text := coalesce(app.mcp_texto(p_args, 'tipo', false), 'invoice');
  v_doc   billing_documents;
begin
  perform app.mcp_de_la_org(p_org, 'payment_schedule_items', v_cuota);

  -- Una nota de crédito resta de algo ya emitido: eso no se emite «desde una
  -- cuota» y no se decide sin mirar el documento original.
  if v_tipo not in ('invoice', 'boleta', 'receipt', 'note', 'other') then
    raise exception
      'tipo_invalido: «tipo» es invoice, boleta, receipt, note u other. Una nota de crédito se emite a mano.';
  end if;

  select * into v_doc from emitir_documento(
    p_item       => v_cuota,
    p_doc_type   => v_tipo::document_type,
    p_series     => app.mcp_texto(p_args, 'serie', false),
    p_issue_date => app.mcp_fecha(p_args, 'fecha'),
    p_due_date   => app.mcp_fecha(p_args, 'vence'));

  return jsonb_build_object(
    'documento_id', v_doc.id, 'numero', v_doc.series_number, 'tipo', v_doc.doc_type,
    'importe', v_doc.amount_total::text, 'neto', v_doc.amount_net::text,
    'impuesto', v_doc.amount_tax::text, 'moneda', v_doc.currency_code,
    'emitido', v_doc.issue_date, 'vence', v_doc.due_date, 'estado', v_doc.status);
end $fn$;


-- ---------------------------------------------------------------------------
-- Trabajos
-- ---------------------------------------------------------------------------
--
-- Las horas son la mitad del margen real. Un trabajo que cotizó bien y se
-- comió el triple de horas dejó menos de lo que dice su precio, y eso solo se
-- sabe si alguien las anota. Un agente al que se le cuenta la jornada por
-- escrito las anota mejor que una persona al final de la semana.

create or replace function app.mcp_anotar_horas(p_org uuid, p_args jsonb)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $fn$
declare
  v_job     uuid := app.mcp_uuid(p_args, 'trabajo');
  v_minutos integer := app.mcp_entero(p_args, 'minutos');
  v_fila    job_time_entries;
begin
  perform app.mcp_de_la_org(p_org, 'jobs', v_job);

  if v_minutos <= 0 then
    raise exception 'minutos_invalidos: «minutos» va en positivo; para quitar horas se usa la pantalla';
  end if;

  select * into v_fila from anotar_horas(
    p_job     => v_job,
    p_who     => app.mcp_texto(p_args, 'quien'),
    p_minutes => v_minutos,
    p_on      => app.mcp_fecha(p_args, 'fecha'),
    p_note    => app.mcp_texto(p_args, 'nota', false));

  return jsonb_build_object(
    'apunte_id', v_fila.id, 'trabajo_id', v_fila.job_id,
    'quien', v_fila.who, 'minutos', v_fila.minutes, 'fecha', v_fila.spent_on);
end $fn$;

create or replace function app.mcp_actualizar_trabajo(p_org uuid, p_args jsonb)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $fn$
declare
  v_job  uuid := app.mcp_uuid(p_args, 'trabajo');
  v_fila jobs;
begin
  perform app.mcp_de_la_org(p_org, 'jobs', v_job);

  select * into v_fila from actualizar_trabajo(
    p_job    => v_job,
    p_name   => app.mcp_texto(p_args, 'nombre', false),
    p_status => app.mcp_texto(p_args, 'estado', false),
    p_notes  => app.mcp_texto(p_args, 'notas', false));

  return jsonb_build_object(
    'trabajo_id', v_fila.id, 'nombre', v_fila.name, 'estado', v_fila.status);
end $fn$;


-- ---------------------------------------------------------------------------
-- El ámbito de cada herramienta
-- ---------------------------------------------------------------------------
--
-- Esta tabla manda. El catálogo de TypeScript dice lo mismo y
-- `herramientas.test.ts` recorre este archivo para comprobarlo; si se
-- separan, falla el test antes de que se note en producción.

create or replace function app.mcp_ambito(p_herramienta text) returns api_scope
language sql immutable set search_path = public, pg_temp as $fn$
  select case p_herramienta
    when 'cuanto_tengo'              then 'leer'
    when 'cuanto_me_deben'           then 'leer'
    when 'cuanto_debo'               then 'leer'
    when 'me_alcanza'                then 'leer'
    when 'como_voy'                  then 'leer'
    when 'cuanto_deja_cada_trabajo'  then 'leer'
    when 'buscar_cliente'            then 'leer'
    when 'mi_catalogo'               then 'leer'
    when 'anotar_movimiento'         then 'escribir'
    when 'anotar_compra'             then 'escribir'
    when 'registrar_cobro'           then 'escribir'
    when 'crear_cliente'             then 'escribir'
    when 'crear_proveedor'           then 'escribir'
    when 'crear_insumo'              then 'escribir'
    when 'crear_servicio'            then 'escribir'
    when 'agregar_costo_a_servicio'  then 'escribir'
    when 'crear_cotizacion'          then 'escribir'
    when 'agregar_linea'             then 'escribir'
    when 'poner_cronograma'          then 'escribir'
    when 'mover_cotizacion'          then 'escribir'
    when 'emitir_cotizacion'         then 'escribir'
    when 'emitir_documento'          then 'escribir'
    when 'anotar_horas'              then 'escribir'
    when 'actualizar_trabajo'        then 'escribir'
    when 'escribirle_al_cliente'     then 'enviar_correo'
    when 'correo_resultado'          then 'enviar_correo'
  end::api_scope;
$fn$;

revoke all on function app.mcp_ambito(text) from public, anon, authenticated;


-- ---------------------------------------------------------------------------
-- El reparto, en su propia función
-- ---------------------------------------------------------------------------
--
-- Antes el `case` vivía dentro de `mcp_llamar`, así que añadir una
-- herramienta obligaba a reescribir las ciento sesenta líneas de la puerta
-- —con sus frenos— para cambiar una. Sacarlo aparte deja que la puerta no se
-- vuelva a tocar: lo que crece es esta lista.
--
-- `mcp_llamar` sigue siendo la única que se concede, y la que registra y
-- atrapa. Esta de aquí sí puede lanzar excepciones: su `exception` está en
-- la de arriba.

create or replace function app.mcp_ejecutar(
  p_org         uuid,
  p_token       uuid,
  p_herramienta text,
  p_args        jsonb
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $fn$
begin
  return case p_herramienta
    when 'cuanto_tengo'             then app.mcp_cuanto_tengo(p_org, p_args)
    when 'cuanto_me_deben'          then app.mcp_cuanto_me_deben(p_org, p_args)
    when 'cuanto_debo'              then app.mcp_cuanto_debo(p_org, p_args)
    when 'me_alcanza'               then app.mcp_me_alcanza(p_org, p_args)
    when 'como_voy'                 then app.mcp_como_voy(p_org, p_args)
    when 'cuanto_deja_cada_trabajo' then app.mcp_cuanto_deja_cada_trabajo(p_org, p_args)
    when 'buscar_cliente'           then app.mcp_buscar_cliente(p_org, p_args)
    when 'mi_catalogo'              then app.mcp_mi_catalogo(p_org, p_args)
    when 'anotar_movimiento'        then app.mcp_anotar_movimiento(p_org, p_args)
    when 'anotar_compra'            then app.mcp_anotar_compra(p_org, p_args)
    when 'registrar_cobro'          then app.mcp_registrar_cobro(p_org, p_args)
    when 'crear_cliente'            then app.mcp_crear_cliente(p_org, p_args)
    when 'crear_proveedor'          then app.mcp_crear_proveedor(p_org, p_args)
    when 'crear_insumo'             then app.mcp_crear_insumo(p_org, p_args)
    when 'crear_servicio'           then app.mcp_crear_servicio(p_org, p_args)
    when 'agregar_costo_a_servicio' then app.mcp_agregar_costo_a_servicio(p_org, p_args)
    when 'crear_cotizacion'         then app.mcp_crear_cotizacion(p_org, p_args)
    when 'agregar_linea'            then app.mcp_agregar_linea(p_org, p_args)
    when 'poner_cronograma'         then app.mcp_poner_cronograma(p_org, p_args)
    when 'mover_cotizacion'         then app.mcp_mover_cotizacion(p_org, p_args)
    when 'emitir_cotizacion'        then app.mcp_emitir_cotizacion(p_org, p_args)
    when 'emitir_documento'         then app.mcp_emitir_documento(p_org, p_args)
    when 'anotar_horas'             then app.mcp_anotar_horas(p_org, p_args)
    when 'actualizar_trabajo'       then app.mcp_actualizar_trabajo(p_org, p_args)
    when 'escribirle_al_cliente'    then app.mcp_escribirle_al_cliente(p_org, p_token, p_args)
    when 'correo_resultado'         then app.mcp_correo_resultado(p_org, p_args)
  end;
end $fn$;

revoke all on function app.mcp_ejecutar(uuid, uuid, text, jsonb) from public, anon, authenticated;


-- ---------------------------------------------------------------------------
-- La puerta, con el reparto fuera
-- ---------------------------------------------------------------------------
--
-- Palabra por palabra la de antes; lo único que cambia es que el `case` ahora
-- vive en `app.mcp_ejecutar`. Los frenos están en el mismo orden y por la
-- misma razón que estaban.

create or replace function mcp_llamar(
  p_hash        text,
  p_herramienta text,
  p_args        jsonb default '{}'::jsonb
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $fn$
declare
  v_tok    record;
  v_set    record;
  v_ambito api_scope;
  v_args   jsonb := coalesce(p_args, '{}'::jsonb);
  v_datos  jsonb;
  v_recientes int;
  v_code   text;
  v_msg    text;
begin
  if jsonb_typeof(v_args) <> 'object' then
    return jsonb_build_object('ok', false, 'error', 'argumentos_invalidos',
      'mensaje', 'Los argumentos van en un objeto.');
  end if;

  if coalesce(p_hash, '') ~ '^[0-9a-f]{64}$' then
    select t.* into v_tok from api_tokens t where t.token_sha256 = p_hash;
  else
    select t.* into v_tok from api_tokens t
     where t.token_sha256 = encode(sha256(convert_to(coalesce(p_hash, ''), 'UTF8')), 'hex');
  end if;

  if v_tok.id is null then
    return jsonb_build_object('ok', false, 'error', 'token_invalido',
      'mensaje', 'Esa llave no existe. Mira el prefijo en Ajustes → Agentes.');
  end if;

  perform set_config('request.jwt.claim.sub', v_tok.created_by::text, true);

  update api_tokens set last_used_at = now() where api_tokens.id = v_tok.id;

  v_ambito := app.mcp_ambito(p_herramienta);

  if v_ambito is null then
    perform app.mcp_apuntar(v_tok.organization_id, v_tok.id, p_herramienta, v_args, 'error', 'herramienta_desconocida');
    return jsonb_build_object('ok', false, 'error', 'herramienta_desconocida',
      'mensaje', 'Esa herramienta no existe. Pide la lista con tools/list.');
  end if;

  if v_tok.revoked_at is not null then
    perform app.mcp_apuntar(v_tok.organization_id, v_tok.id, p_herramienta, v_args, 'error', 'token_revocado');
    return jsonb_build_object('ok', false, 'error', 'token_revocado',
      'mensaje', 'Esa llave fue revocada el ' || to_char(v_tok.revoked_at, 'DD/MM/YYYY') || '.');
  end if;

  if v_tok.expires_at <= now() then
    perform app.mcp_apuntar(v_tok.organization_id, v_tok.id, p_herramienta, v_args, 'error', 'token_caducado');
    return jsonb_build_object('ok', false, 'error', 'token_caducado',
      'mensaje', 'Esa llave caducó el ' || to_char(v_tok.expires_at, 'DD/MM/YYYY') || '. Crea otra en Ajustes → Agentes.');
  end if;

  if v_tok.organization_id not in (select app.current_orgs()) then
    perform app.mcp_apuntar(v_tok.organization_id, v_tok.id, p_herramienta, v_args, 'error', 'token_sin_dueno');
    return jsonb_build_object('ok', false, 'error', 'token_sin_dueno',
      'mensaje', 'Quien creó esta llave ya no es miembro activo de la organización.');
  end if;

  if not (v_ambito = any (v_tok.scopes)) then
    perform app.mcp_apuntar(v_tok.organization_id, v_tok.id, p_herramienta, v_args, 'error', 'ambito_insuficiente');
    return jsonb_build_object('ok', false, 'error', 'ambito_insuficiente',
      'mensaje', 'Esta llave no tiene el ámbito «' || v_ambito::text || '», que es el que pide «' || p_herramienta || '».');
  end if;

  select s.* into v_set from mcp_settings s where s.organization_id = v_tok.organization_id;

  if v_ambito = 'escribir' and not coalesce(v_set.escritura_habilitada, false) then
    perform app.mcp_apuntar(v_tok.organization_id, v_tok.id, p_herramienta, v_args, 'error', 'escritura_apagada');
    return jsonb_build_object('ok', false, 'error', 'escritura_apagada',
      'mensaje', 'La escritura por MCP está apagada en esta organización. Se enciende en Ajustes → Agentes.');
  end if;

  if v_ambito = 'enviar_correo' and not coalesce(v_set.correo_habilitado, false) then
    perform app.mcp_apuntar(v_tok.organization_id, v_tok.id, p_herramienta, v_args, 'error', 'correo_apagado');
    return jsonb_build_object('ok', false, 'error', 'correo_apagado',
      'mensaje', 'El envío de correos está apagado en esta organización. Se enciende en Ajustes → Agentes.');
  end if;

  select count(*) into v_recientes
    from api_token_calls c
   where c.api_token_id = v_tok.id and c.created_at >= now() - interval '1 minute';

  if v_recientes >= 120 then
    perform app.mcp_apuntar(v_tok.organization_id, v_tok.id, p_herramienta, v_args, 'error', 'demasiadas_llamadas');
    return jsonb_build_object('ok', false, 'error', 'demasiadas_llamadas',
      'mensaje', 'Esta llave lleva ' || v_recientes || ' llamadas en el último minuto. Espera un poco.');
  end if;

  begin
    v_datos := app.mcp_ejecutar(v_tok.organization_id, v_tok.id, p_herramienta, v_args);
  exception when others then
    v_msg  := sqlerrm;
    v_code := case when v_msg ~ '^[a-z_]+:' then split_part(v_msg, ':', 1) else sqlstate end;

    perform app.mcp_apuntar(v_tok.organization_id, v_tok.id, p_herramienta, v_args, 'error', v_code);

    return jsonb_build_object('ok', false, 'error', v_code, 'mensaje', v_msg);
  end;

  perform app.mcp_apuntar(v_tok.organization_id, v_tok.id, p_herramienta, v_args, 'ok');

  return jsonb_build_object(
    'ok', true,
    'herramienta', p_herramienta,
    'organizacion', (select o.name from organizations o where o.id = v_tok.organization_id),
    'datos', coalesce(v_datos, '{}'::jsonb));
end $fn$;

comment on function mcp_llamar(text, text, jsonb) is
  'La única puerta del punto MCP. Resuelve la organización desde el token, nunca desde la petición; registra cada llamada; no lanza excepciones (F5-7). El reparto por herramienta vive en app.mcp_ejecutar (F5-8).';

revoke all on function mcp_llamar(text, text, jsonb) from public, anon, authenticated;
grant execute on function mcp_llamar(text, text, jsonb) to service_role;
