-- ===========================================================================
--  Una cotización que no se puede leer se reinventa
-- ===========================================================================
--
--  El agente armó una cotización entera por MCP —cliente, tres líneas,
--  emisión— y después, para decir cuánto sumaba, **rehízo la aritmética por su
--  cuenta**. Le salió bien: 22.429,44 y 44,4444 % de margen es exactamente lo
--  que guardó la base. Pero que coincida no es que esté bien hecho. El
--  impuesto se calcula línea a línea, sobre el neto de cada línea ya
--  redondeado, y recién entonces se suma; hacerlo al revés —sumar primero y
--  aplicar el impuesto al total— da otro céntimo. Un agente que suma por su
--  cuenta acierta hasta el día que no, y ese día el número que le dice al
--  cliente no está en ninguna pantalla. Es justo lo que este producto existe
--  para que no pase.
--
--  No sumaba por gusto: **no había cómo leer una cotización**. Veintiséis
--  herramientas y ninguna devolvía lo que ya estaba escrito. Se podía crear,
--  agregar líneas, emitir y mover de estado a ciegas.
--
--  Esta migración añade una sola herramienta, de lectura, que devuelve lo
--  guardado y **no calcula nada**: los totales salen de `quote_versions.totals`
--  y el margen de `quote_version_costs`, que son las filas que escribió
--  `emitir_cotizacion` cuando congeló la versión. Si no hay versión emitida,
--  lo dice y no inventa un total: en este CRM el total oficial de una
--  cotización nace al emitirla, igual que en la pantalla.
--
--  Los otros dos reclamos del agente se miraron y no se tocan:
--
--  * «Emitir la marca como enviada aunque no salga ningún correo». Es verdad,
--    y es lo que hace el CRM: `public.emitir_cotizacion` —la misma función que
--    dispara el botón de la pantalla— pone `status = 'sent'`. Si por MCP se
--    comportara distinto, la API y la pantalla contarían dos historias del
--    mismo documento, que es peor que el nombre del estado. Separar «emitida»
--    de «enviada» es una decisión de producto, con su enum, su tablero y su
--    pantalla; no se cuela por la puerta de atrás. Lo que sí se arregla aquí
--    es la descripción, para que un agente no lea «emitir» como «mandar».
--
--  * «Faltan las condiciones de pago». No faltan: la versión congelada ya
--    lleva `empresa.condiciones`, que sale de `legal_entities.quote_terms`. En
--    la empresa con la que probó, ese campo está vacío. No apareció porque no
--    hay nada escrito, no porque la API no lo pase. Ahora `ver_cotizacion` lo
--    devuelve, así que la próxima vez el agente puede ver que está vacío en
--    vez de deducir que no existe.
--
--  Sigue en pie lo de siempre: RLS forzada hace la comprobación de rol, todo
--  identificador pasa por `app.mcp_de_la_org`, y la versión vigente la elige
--  `app.version_vigente`, no un `max()` escrito aquí. Ni una comprobación de
--  rol a mano: el margen lo esconde su propia política, que es la misma que
--  decide si la pantalla de un rol comercial lo enseña.
--
--  F5-9.
-- ===========================================================================


-- ---------------------------------------------------------------------------
-- Leer una cotización
-- ---------------------------------------------------------------------------
--
-- Devuelve tres cosas que antes había que adivinar: lo que se cotizó, lo que
-- suma según la base, y en qué parte del ciclo está. Las líneas salen del
-- retrato congelado cuando hay versión emitida, y de la cotización viva
-- cuando todavía es borrador; `de_donde_salen_las_lineas` dice cuál de las dos
-- cosas estás leyendo, porque un borrador se puede haber movido después de la
-- última emisión y confundir las dos es cómo se promete un precio viejo.

create or replace function app.mcp_ver_cotizacion(p_org uuid, p_args jsonb)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $fn$
declare
  v_cot    uuid := app.mcp_uuid(p_args, 'cotizacion');
  v_q      record;
  v_vig    record;
  v_ver    quote_versions;
  v_cst    quote_version_costs;
  v_lineas jsonb;
  v_fuente text;
begin
  perform app.mcp_de_la_org(p_org, 'quotes', v_cot);

  select q.*, c.name as cliente, c.tax_id as cliente_ruc,
         nullif(btrim(coalesce(c.email, '')), '') is not null as cliente_con_correo,
         e.legal_name, e.tax_id as empresa_ruc,
         nullif(btrim(coalesce(e.quote_terms, '')), '') as condiciones,
         b.name as marca
    into v_q
    from quotes q
    join clients c on c.id = q.client_id
    join legal_entities e on e.id = q.legal_entity_id
    left join brands b on b.id = q.brand_id
   where q.id = v_cot;

  select * into v_vig from app.version_vigente(v_cot);

  if v_vig.id is not null then
    select * into v_ver from quote_versions qv where qv.id = v_vig.id;
    select * into v_cst from quote_version_costs c where c.quote_version_id = v_vig.id;

    -- Del retrato, tal cual se guardó. Ni un `round` de aquí.
    v_lineas := coalesce(v_ver.snapshot -> 'lineas', '[]'::jsonb);
    v_fuente := 'version_emitida';
  else
    v_lineas := coalesce((
      select jsonb_agg(jsonb_build_object(
               'descripcion',     ql.description,
               'cantidad',        ql.quantity::text,
               'precio_unitario', ql.unit_price::text)
             order by ql.sort)
        from quote_lines ql
       where ql.quote_id = v_cot and ql.is_active), '[]'::jsonb);
    v_fuente := 'borrador';
  end if;

  return jsonb_build_object(
    'cotizacion_id', v_cot,
    'numero',        v_q.number,
    'estado',        v_q.status,
    'cliente',       jsonb_build_object(
                       'nombre', v_q.cliente, 'ruc', v_q.cliente_ruc,
                       'tiene_correo', v_q.cliente_con_correo),
    'empresa',       jsonb_build_object(
                       'razon_social', v_q.legal_name, 'ruc', v_q.empresa_ruc,
                       'condiciones', v_q.condiciones),
    'marca',         v_q.marca,
    'moneda',        v_q.currency_code,
    'impuesto',      jsonb_build_object(
                       'etiqueta', v_q.tax_label,
                       'tasa_pct', v_q.tax_rate_pct::text,
                       'aplicado', v_q.tax_included),
    'valida_hasta',  v_q.valid_until,
    'notas',         v_q.notes,
    'creada_el',     v_q.created_at,

    'de_donde_salen_las_lineas', v_fuente,
    'lineas',                    v_lineas,

    -- Lo guardado, no lo calculado. Si viene en nulo es que esta cotización
    -- todavía no tiene un total oficial, no que el total sea cero.
    'totales', case when v_vig.id is null then null else jsonb_build_object(
                 'version',  v_ver.version_no,
                 'huella',   v_ver.snapshot_sha256,
                 'emitida',  v_ver.issued_at,
                 'neto',     v_ver.totals ->> 'neto',
                 'impuesto', v_ver.totals ->> 'impuesto',
                 'total',    v_ver.totals ->> 'total',
                 'moneda',   v_ver.totals ->> 'moneda') end,

    -- El margen no se filtra aquí: la política `quote_version_costs_select`
    -- es `app.can_see_costs(organization_id)`, así que a un rol comercial la
    -- fila no le llega y `v_cst` queda en nulo por sí solo. `mi_catalogo` sí
    -- llama a `can_see_costs` a mano, pero por otra razón: allí el costo es
    -- una columna de una fila que sí se ve, y RLS no esconde columnas. Aquí
    -- esconde la fila entera, y repetir la comprobación sería la segunda copia
    -- de una regla que ya existe.
    'costos', case when v_cst.quote_version_id is null then null
                   else jsonb_build_object(
                     'costo',      v_cst.cost::text,
                     'utilidad',   v_cst.profit::text,
                     'margen_pct', v_cst.margin_pct::text,
                     'markup_pct', v_cst.markup_pct::text) end,

    'versiones', coalesce((
      select jsonb_agg(jsonb_build_object(
               'version', qv.version_no, 'emitida', qv.issued_at,
               'total', qv.totals ->> 'total', 'huella', qv.snapshot_sha256)
             order by qv.version_no desc)
        from quote_versions qv where qv.quote_id = v_cot), '[]'::jsonb),

    'cronograma', coalesce((
      select jsonb_agg(jsonb_build_object(
               'cuota_id', psi.id, 'concepto', psi.label,
               'importe', psi.amount::text, 'moneda', psi.currency_code,
               'vence', psi.due_date, 'estado', psi.status,
               'documento_id', psi.billing_document_id,
               'documento', bd.series_number)
             order by psi.sort, psi.due_date)
        from payment_schedule_items psi
        left join billing_documents bd on bd.id = psi.billing_document_id
       where psi.quote_id = v_cot), '[]'::jsonb),

    'propuesta', '/ventas/cotizaciones/' || v_cot::text || '/propuesta'
                 || case when v_vig.id is null then ''
                         else '/v/' || v_ver.version_no::text end,

    'nota', case
      when v_vig.id is null then
        'Sin versión emitida: esta cotización todavía no tiene total oficial. No sumes las líneas tú; emítela con «emitir_cotizacion» y el total sale de «totales».'
      when v_fuente = 'version_emitida' and v_q.status = 'draft' then
        'Volvió a borrador después de emitirse: las líneas de aquí son las de la última versión congelada, no necesariamente las de ahora.'
      else
        'Los totales son los de la versión congelada. No los recalcules: el impuesto va línea a línea sobre el neto ya redondeado, y sumar primero cambia los céntimos.'
    end);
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
    when 'ver_cotizacion'            then 'leer'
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
-- El reparto
-- ---------------------------------------------------------------------------
--
-- Una línea más. `mcp_llamar` no se toca: para eso se sacó el `case` de
-- dentro.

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
    when 'ver_cotizacion'           then app.mcp_ver_cotizacion(p_org, p_args)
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
