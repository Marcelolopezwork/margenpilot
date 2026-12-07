-- F5-10 · Una propuesta que nadie puede abrir no se mandó
--
-- Hasta aquí el agente podía armar una cotización entera y emitirla, y ahí se
-- quedaba: la propuesta vivía dentro de la app, detrás del acceso, y el único
-- camino al cliente era que Marcelo la abriera y la imprimiera a mano. Un
-- ciclo que necesita una persona en el medio no es un ciclo cerrado.
--
-- Esta migración pone las tres piezas que faltaban.
--
--  1. **Un enlace que el cliente puede abrir sin tener cuenta.** Se guarda el
--     sha256 del token, nunca el token; caduca; se puede anular; y cuenta las
--     veces que se abrió. Eso último no es telemetría por gusto: «la propuesta
--     se mandó hace cuatro días y no la ha abierto» y «la abrió tres veces»
--     son dos conversaciones distintas, y hoy no había forma de distinguirlas.
--
--  2. **Un correo cuyo texto lo escribe quien estuvo en la reunión.** Hasta
--     ahora las tres plantillas de cobranza eran fijas y el cuerpo lo escribía
--     el servidor, a propósito: lo que se le manda a un cliente no lo redacta
--     un modelo que improvisa. Marcelo pidió explícitamente lo contrario para
--     el seguimiento comercial, y lleva razón en que un recordatorio de pago y
--     un «lo que conversamos el martes» no son el mismo género. Así que aquí el
--     agente sí redacta, y lo que no se mueve es todo lo demás:
--
--       · El destinatario sale de la ficha del cliente. Nunca es un argumento.
--       · El enlace lo pone el servidor. Un mensaje que traiga «http» se
--         rechaza: si el agente pudiera meter una dirección en la prosa, el
--         freno anterior no serviría de nada.
--       · La firma la pone el servidor.
--       · **Preparar y enviar son dos herramientas.** Preparar devuelve el
--         texto exacto que va a salir y no manda nada; enviar solo acepta el
--         identificador de ese borrador. Es lo que convierte el «sí, mándalo»
--         de Marcelo en una aprobación de algo que leyó, y no de algo que el
--         agente le resumió.
--
--  3. **Un radar del pipeline.** Qué cotización lleva días sin respuesta, qué
--     factura venció, qué cuota viene, qué cotización se aprobó y sigue sin
--     cronograma. Sin esto el agente no puede empezar la frase «al cliente X
--     se le mandó la propuesta hace cuatro días».
--
-- Lo que **no** se toca: `mcp_llamar`, con sus once frenos, y el conteo del
-- tope diario. Por eso los borradores viven en su propia tabla y no como un
-- estado nuevo de `email_sends`: un borrador que nadie aprueba no es un correo
-- y no debe gastar cupo del día.


-- ---------------------------------------------------------------------------
-- La dirección pública de la app
-- ---------------------------------------------------------------------------
--
-- El enlace que recibe el cliente necesita un dominio, y la base no tiene
-- forma de adivinarlo. Vive junto a los ajustes del agente porque es el agente
-- quien lo usa, y se edita en Ajustes → Agentes. Sin barra final y solo https:
-- un enlace a una propuesta no viaja en claro.

alter table mcp_settings
  add column if not exists url_publica text;

alter table mcp_settings
  drop constraint if exists url_publica_es_una_direccion;

alter table mcp_settings
  add constraint url_publica_es_una_direccion
  check (url_publica is null or url_publica ~ '^https://[^/[:space:]]+$');

comment on column mcp_settings.url_publica is
  'Dominio desde el que se sirve la app, para los enlaces de propuesta que recibe el cliente. Sin barra final.';

-- Las organizaciones que ya existen se sirven todas desde el mismo despliegue,
-- así que la dirección es la misma para las dos. Es un dato, no un valor por
-- omisión del esquema: una organización nueva nace sin él y la herramienta lo
-- dice en vez de inventarse un dominio.
update mcp_settings set url_publica = 'https://crm.thepublisherlab.com'
 where url_publica is null;


-- ---------------------------------------------------------------------------
-- El enlace de la propuesta
-- ---------------------------------------------------------------------------

create table if not exists quote_share_links (
  id                   uuid primary key default gen_random_uuid(),
  organization_id      uuid not null references organizations (id) on delete cascade,
  quote_id             uuid not null,
  quote_version_id     uuid not null,

  -- 64 hexadecimales, igual que las llaves de agente: lo guardado es el hash.
  -- Un enlace que se filtra no se puede reconstruir desde aquí; se anula.
  token_sha256         text not null unique check (token_sha256 ~ '^[0-9a-f]{64}$'),

  expires_at           timestamptz not null,
  revoked_at           timestamptz,

  vistas               int not null default 0,
  vista_por_ultima_vez timestamptz,

  api_token_id         uuid references api_tokens (id),
  created_at           timestamptz not null default now(),

  foreign key (quote_id, organization_id)         references quotes (id, organization_id),
  foreign key (quote_version_id, organization_id) references quote_versions (id, organization_id),

  constraint caduca_despues_de_nacer check (expires_at > created_at)
);

create index if not exists quote_share_links_quote_idx
  on quote_share_links (quote_id, created_at desc);

grant select on quote_share_links to authenticated;

alter table quote_share_links enable row level security;
alter table quote_share_links force  row level security;

drop policy if exists quote_share_links_select on quote_share_links;
create policy quote_share_links_select on quote_share_links for select
  using (organization_id in (select app.current_orgs()));


-- ---------------------------------------------------------------------------
-- Puerta pública · abrir una propuesta con el token
-- ---------------------------------------------------------------------------
--
-- La única función de todo el producto que `anon` puede llamar, y por eso es la
-- más estrecha: recibe un token, y si no cuadra no dice por qué de más. No
-- devuelve ni costos ni margen —el retrato congelado no los lleva, viven en
-- `quote_version_costs`, que esta función no mira— así que un enlace filtrado
-- enseña precios, que es lo que el cliente ya vio, y nada más.

create or replace function public.propuesta_publica(p_token text)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $fn$
declare
  v_hash text;
  v_link quote_share_links;
  v_ver  quote_versions;
  v_num  text;
begin
  if coalesce(btrim(p_token), '') = '' or btrim(p_token) !~ '^[0-9a-f]{64}$' then
    raise exception 'enlace_invalido: este enlace no es válido';
  end if;

  v_hash := encode(sha256(convert_to(btrim(p_token), 'UTF8')), 'hex');

  select * into v_link from quote_share_links l where l.token_sha256 = v_hash;
  if v_link.id is null then
    raise exception 'enlace_invalido: este enlace no es válido';
  end if;

  if v_link.revoked_at is not null then
    raise exception 'enlace_anulado: este enlace se anuló. Pide uno nuevo a quien te lo mandó.';
  end if;

  if v_link.expires_at <= now() then
    raise exception 'enlace_caducado: este enlace venció. Pide uno nuevo a quien te lo mandó.';
  end if;

  -- Se cuenta la visita antes de devolver nada: si la cuenta fuera después de
  -- armar la respuesta, un error a mitad dejaría una propuesta vista que
  -- figura como no vista, y ese es justo el dato por el que se mira esto.
  update quote_share_links
     set vistas = vistas + 1, vista_por_ultima_vez = now()
   where id = v_link.id;

  select * into v_ver from quote_versions qv where qv.id = v_link.quote_version_id;
  select q.number into v_num from quotes q where q.id = v_link.quote_id;

  return jsonb_build_object(
    'numero',         v_num,
    'version_no',     v_ver.version_no,
    'issued_at',      v_ver.issued_at,
    'snapshot',       v_ver.snapshot,
    'totals',         v_ver.totals,
    'snapshot_sha256',v_ver.snapshot_sha256,
    'caduca',         v_link.expires_at);
end $fn$;

revoke all on function public.propuesta_publica(text) from public;
grant execute on function public.propuesta_publica(text) to anon, authenticated;


-- ---------------------------------------------------------------------------
-- Acuñar un enlace
-- ---------------------------------------------------------------------------
--
-- Compartida por la herramienta que da el enlace suelto y por la que prepara
-- el correo, para que no haya dos formas de nacer un enlace. Devuelve el token
-- en claro UNA vez, como las llaves de agente: lo que queda guardado es su
-- hash, así que el enlace no se puede volver a leer desde la base. Si hace
-- falta otro, se acuña otro; los anteriores siguen vivos hasta que caduquen,
-- porque matarlos rompería el correo que el cliente ya tiene en su bandeja.

create or replace function app.nuevo_enlace_de_propuesta(
  p_org     uuid,
  p_quote   uuid,
  p_version uuid,
  p_dias    int,
  p_token   uuid
) returns table (url text, caduca timestamptz)
language plpgsql security definer set search_path = public, pg_temp as $fn$
declare
  v_base    text;
  v_secreto text;
  v_caduca  timestamptz;
begin
  select s.url_publica into v_base from mcp_settings s where s.organization_id = p_org;

  if coalesce(btrim(v_base), '') = '' then
    raise exception
      'falta_la_direccion: esta organización no tiene puesta la dirección pública de la app. Se pone en Ajustes → Agentes, en «Dirección de la app».';
  end if;

  v_secreto := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  v_caduca  := now() + make_interval(days => p_dias);

  insert into quote_share_links (
    organization_id, quote_id, quote_version_id, token_sha256, expires_at, api_token_id)
  values (
    p_org, p_quote, p_version,
    encode(sha256(convert_to(v_secreto, 'UTF8')), 'hex'),
    v_caduca, p_token);

  return query select v_base || '/p/' || v_secreto, v_caduca;
end $fn$;

revoke all on function app.nuevo_enlace_de_propuesta(uuid, uuid, uuid, int, uuid)
  from public, anon, authenticated;


-- ---------------------------------------------------------------------------
-- Herramienta · el enlace suelto
-- ---------------------------------------------------------------------------

create or replace function app.mcp_enlace_de_propuesta(p_org uuid, p_token uuid, p_args jsonb)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $fn$
declare
  v_cot   uuid := app.mcp_uuid(p_args, 'cotizacion');
  v_dias  int  := coalesce(app.mcp_entero(p_args, 'dias', false), 30);
  v_vig   record;
  v_num   text;
  v_enl   record;
begin
  if v_dias < 1 or v_dias > 180 then
    raise exception 'dias_fuera_de_rango: el enlace puede durar entre 1 y 180 días';
  end if;

  perform app.mcp_de_la_org(p_org, 'quotes', v_cot);
  select q.number into v_num from quotes q where q.id = v_cot;

  select * into v_vig from app.version_vigente(v_cot);
  if v_vig.id is null then
    raise exception
      'sin_version_emitida: esa cotización no está emitida, así que no hay nada congelado que enseñar. Emítela con «emitir_cotizacion» y vuelve.';
  end if;

  select * into v_enl from app.nuevo_enlace_de_propuesta(p_org, v_cot, v_vig.id, v_dias, p_token);

  return jsonb_build_object(
    'cotizacion_id', v_cot,
    'numero',        v_num,
    'version',       v_vig.version_no,
    'url',           v_enl.url,
    'caduca',        v_enl.caduca,
    'nota',          'Este enlace se muestra una sola vez: la base guarda su huella, no el enlace. Si se pierde, se acuña otro. Quien lo tenga ve la propuesta con sus precios, sin costos ni margen.');
end $fn$;

revoke all on function app.mcp_enlace_de_propuesta(uuid, uuid, jsonb)
  from public, anon, authenticated;


-- ---------------------------------------------------------------------------
-- `email_sends` admite un correo de propuesta
-- ---------------------------------------------------------------------------
--
-- Hasta ahora toda fila era un aviso de cobranza: plantilla fija y un
-- documento detrás. Un correo de propuesta no tiene documento y su cuerpo no
-- lo escribe ninguna plantilla, así que las dos columnas se vuelven opcionales
-- y una restricción exige que cada fila sea exactamente una de las dos cosas.
-- Sin esa restricción quedaría sitio para una fila a medias: un correo sin
-- plantilla y sin cuerpo, que es un correo vacío que figura como enviado.

alter table email_sends alter column plantilla           drop not null;
alter table email_sends alter column billing_document_id drop not null;
alter table email_sends add  column if not exists cuerpo   text;
alter table email_sends add  column if not exists quote_id uuid;

alter table email_sends drop constraint if exists email_sends_quote_fk;
alter table email_sends add  constraint email_sends_quote_fk
  foreign key (quote_id, organization_id) references quotes (id, organization_id);

alter table email_sends drop constraint if exists o_cobranza_o_propuesta;
alter table email_sends add  constraint o_cobranza_o_propuesta check (
     (plantilla is not null and cuerpo is null
      and billing_document_id is not null and quote_id is null)
  or (plantilla is null and cuerpo is not null and asunto is not null
      and quote_id is not null and billing_document_id is null));

comment on column email_sends.cuerpo is
  'El texto exacto que salió, solo en los correos de propuesta. En los avisos de cobranza es nulo: ahí el cuerpo lo escribe la plantilla.';


-- ---------------------------------------------------------------------------
-- Los borradores
-- ---------------------------------------------------------------------------
--
-- Viven aquí y no como un estado de `email_sends` por una razón concreta: el
-- tope diario cuenta filas de `email_sends` que no fallaron, y un borrador que
-- nadie aprueba no es un correo. Si compartieran tabla, tres borradores
-- descartados le comerían a Marcelo tres correos del día sin que saliera
-- ninguno.
--
-- Caducan a las 24 horas. Un texto preparado el martes y aprobado el viernes
-- diría «lo que conversamos ayer» sobre una conversación de hace cuatro días.

create table if not exists email_drafts (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations (id) on delete cascade,
  api_token_id    uuid references api_tokens (id),

  quote_id        uuid not null,
  client_id       uuid not null,
  destinatario    text not null,

  asunto          text not null check (btrim(asunto) <> ''),

  -- El cuerpo COMPLETO, ya con el enlace y la firma puestos por el servidor.
  -- Lo que Marcelo aprueba es este texto, y es byte por byte el que sale: si
  -- el cuerpo se armara al enviar, aprobaría una cosa y saldría otra.
  cuerpo          text not null check (btrim(cuerpo) <> ''),

  share_link_id   uuid references quote_share_links (id),
  enviado_como    uuid references email_sends (id),
  descartado_at   timestamptz,

  created_at      timestamptz not null default now(),
  caduca_at       timestamptz not null default now() + interval '24 hours',

  foreign key (quote_id, organization_id)  references quotes  (id, organization_id),
  foreign key (client_id, organization_id) references clients (id, organization_id)
);

create index if not exists email_drafts_vivos_idx
  on email_drafts (organization_id, created_at desc);

grant select on email_drafts to authenticated;

alter table email_drafts enable row level security;
alter table email_drafts force  row level security;

drop policy if exists email_drafts_select on email_drafts;
create policy email_drafts_select on email_drafts for select
  using (organization_id in (select app.current_orgs())
         and app.can_write_money(organization_id));


-- ---------------------------------------------------------------------------
-- Herramienta · preparar el correo (no manda nada)
-- ---------------------------------------------------------------------------

create or replace function app.mcp_preparar_correo(p_org uuid, p_token uuid, p_args jsonb)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $fn$
declare
  v_cot     uuid := app.mcp_uuid(p_args, 'cotizacion');
  v_asunto  text := btrim(coalesce(app.mcp_texto(p_args, 'asunto'), ''));
  v_mensaje text := btrim(coalesce(app.mcp_texto(p_args, 'mensaje'), ''));
  v_dias    int  := coalesce(app.mcp_entero(p_args, 'dias', false), 30);
  v_set     record;
  v_q       record;
  v_cli     record;
  v_ent     record;
  v_vig     record;
  v_enl     record;
  v_firma   text;
  v_cuerpo  text;
  v_id      uuid;
begin
  if v_asunto = '' then
    raise exception 'sin_asunto: un correo sin asunto se lee como correo basura';
  end if;
  if length(v_asunto) > 150 then
    raise exception 'asunto_muy_largo: el asunto tiene % caracteres y el tope son 150', length(v_asunto);
  end if;
  if v_mensaje = '' then
    raise exception 'sin_mensaje: escribe el cuerpo; el enlace y la firma los pone el servidor';
  end if;
  if length(v_mensaje) > 4000 then
    raise exception 'mensaje_muy_largo: el mensaje tiene % caracteres y el tope son 4000', length(v_mensaje);
  end if;

  -- El único enlace del correo lo pone el servidor. Si la prosa pudiera traer
  -- direcciones, el resto de este archivo sobraría: bastaría un «haz clic
  -- aquí» apuntando a cualquier sitio para que el freno del destinatario no
  -- sirviera de nada.
  if v_mensaje ~* '(https?://|www\.)' then
    raise exception
      'el_mensaje_trae_un_enlace: en el cuerpo no van direcciones. El enlace a la propuesta lo pone el servidor, al final del correo.';
  end if;

  select * into v_set from mcp_settings s where s.organization_id = p_org;

  perform app.mcp_de_la_org(p_org, 'quotes', v_cot);

  select q.*, c.name as cliente, c.email as correo, c.id as cliente_id,
         e.legal_name, e.id as entidad_id
    into v_q
    from quotes q
    join clients c        on c.id = q.client_id
    join legal_entities e on e.id = q.legal_entity_id
   where q.id = v_cot;

  if coalesce(btrim(v_q.correo), '') = '' then
    raise exception
      'cliente_sin_correo: «%» no tiene correo en su ficha, y por aquí no se puede inventar uno', v_q.cliente;
  end if;

  select * into v_vig from app.version_vigente(v_cot);
  if v_vig.id is null then
    raise exception
      'sin_version_emitida: esa cotización no está emitida. Un correo con una propuesta que todavía se puede cambiar promete algo que no está congelado: emítela primero con «emitir_cotizacion».';
  end if;

  select * into v_enl from app.nuevo_enlace_de_propuesta(p_org, v_cot, v_vig.id, v_dias, p_token);

  v_firma := coalesce(nullif(btrim(coalesce(v_set.remitente_nombre, '')), ''), v_q.legal_name);

  -- La fecha se escribe en hora de Lima a propósito y no en la del servidor:
  -- un «vence el 8» que en realidad vence el 7 a las siete de la tarde es
  -- peor que no poner fecha.
  v_cuerpo :=
    v_mensaje
    || E'\n\nPuedes ver la propuesta ' || coalesce(v_q.number, 'adjunta') || E' aquí:\n'
    || v_enl.url
    || E'\n\nEl enlace vence el '
    || to_char(v_enl.caduca at time zone 'America/Lima', 'DD/MM/YYYY') || '.'
    || E'\n\nSaludos,\n' || v_firma;

  -- Un borrador anterior de la misma cotización deja de poder enviarse. Dos
  -- borradores vivos del mismo documento es la receta para aprobar uno y
  -- mandar el otro.
  update email_drafts d
     set descartado_at = now()
   where d.organization_id = p_org
     and d.quote_id = v_cot
     and d.enviado_como is null
     and d.descartado_at is null;

  insert into email_drafts (
    organization_id, api_token_id, quote_id, client_id, destinatario,
    asunto, cuerpo, share_link_id)
  values (
    p_org, p_token, v_cot, v_q.cliente_id, btrim(v_q.correo),
    v_asunto, v_cuerpo,
    (select l.id from quote_share_links l
      where l.quote_id = v_cot order by l.created_at desc limit 1))
  returning id into v_id;

  return jsonb_build_object(
    'borrador_id',  v_id,
    'destinatario', btrim(v_q.correo),
    'cliente',      v_q.cliente,
    'asunto',       v_asunto,
    'cuerpo',       v_cuerpo,
    'caduca',       now() + interval '24 hours',
    'nota',         'Esto NO se ha mandado. Enséñale a quien manda el asunto y el cuerpo tal como están aquí, palabra por palabra, y solo si dice que sí llama a «enviar_correo_preparado» con este borrador_id. El texto que salga será exactamente éste.');
end $fn$;

revoke all on function app.mcp_preparar_correo(uuid, uuid, jsonb)
  from public, anon, authenticated;


-- ---------------------------------------------------------------------------
-- Herramienta · enviar lo que ya se aprobó
-- ---------------------------------------------------------------------------
--
-- No recibe texto. Recibe un identificador. Es lo que hace que el «sí» sea un
-- sí a algo que alguien leyó.

create or replace function app.mcp_enviar_correo_preparado(p_org uuid, p_token uuid, p_args jsonb)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $fn$
declare
  v_id      uuid := app.mcp_uuid(p_args, 'borrador');
  v_b       email_drafts;
  v_set     record;
  v_ent     record;
  v_cuantos int;
  v_envio   uuid;
begin
  select * into v_b from email_drafts d where d.id = v_id and d.organization_id = p_org;

  if v_b.id is null then
    raise exception 'borrador_desconocido: ese borrador no existe en tu organización';
  end if;
  if v_b.enviado_como is not null then
    raise exception 'ya_se_mando: ese borrador ya salió; prepara otro si hace falta';
  end if;
  if v_b.descartado_at is not null then
    raise exception
      'borrador_descartado: ese borrador se descartó, casi siempre porque se preparó otro de la misma cotización. Prepara uno nuevo.';
  end if;
  if v_b.caduca_at <= now() then
    raise exception
      'borrador_caducado: ese borrador se preparó hace más de un día. Prepáralo otra vez para que el texto hable del presente.';
  end if;

  select * into v_set from mcp_settings s where s.organization_id = p_org;

  select count(*) into v_cuantos
    from email_sends e
   where e.organization_id = p_org
     and e.estado <> 'fallo'
     and e.created_at >= now() - interval '24 hours';

  if v_cuantos >= coalesce(v_set.correos_por_dia, 20) then
    raise exception
      'tope_de_correos: ya salieron % correos en las últimas 24 horas, que es el tope de tu organización',
      v_cuantos;
  end if;

  select * into v_ent
    from legal_entities le
   where le.id = (select q.legal_entity_id from quotes q where q.id = v_b.quote_id);

  insert into email_sends (
    organization_id, api_token_id, quote_id, client_id, destinatario, asunto, cuerpo)
  values (
    p_org, p_token, v_b.quote_id, v_b.client_id, v_b.destinatario, v_b.asunto, v_b.cuerpo)
  returning id into v_envio;

  update email_drafts set enviado_como = v_envio where id = v_b.id;

  return jsonb_build_object(
    'envio_id',         v_envio,
    'tipo',             'libre',
    'destinatario',     v_b.destinatario,
    'remitente',        v_set.remitente,
    'remitente_nombre', coalesce(v_set.remitente_nombre, v_ent.legal_name),
    'asunto',           v_b.asunto,
    'cuerpo',           v_b.cuerpo);
end $fn$;

revoke all on function app.mcp_enviar_correo_preparado(uuid, uuid, jsonb)
  from public, anon, authenticated;


-- ---------------------------------------------------------------------------
-- Herramienta · el radar del pipeline
-- ---------------------------------------------------------------------------
--
-- Cuatro listas, y ninguna es un número que haya que interpretar: son filas
-- con nombre y fecha, de las que sale una frase. Lo que convierte «tengo tres
-- cotizaciones enviadas» en «a Nova Café se le mandó la propuesta hace cuatro
-- días y no la ha abierto» es la columna de vistas del enlace.

create or replace function app.mcp_seguimiento(p_org uuid, p_args jsonb)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $fn$
declare
  v_dias int := coalesce(app.mcp_entero(p_args, 'dias', false), 3);
begin
  if v_dias < 0 or v_dias > 365 then
    raise exception 'dias_fuera_de_rango: el corte va de 0 a 365 días';
  end if;

  return jsonb_build_object(
    'desde_cuantos_dias', v_dias,

    'cotizaciones_sin_respuesta', coalesce((
      select jsonb_agg(jsonb_build_object(
               'cotizacion_id',      q.id,
               'numero',             q.number,
               'cliente',            c.name,
               'tiene_correo',       nullif(btrim(coalesce(c.email, '')), '') is not null,
               'estado',             q.status,
               'moneda',             q.currency_code,
               'total',              v.total::text,
               'version',            v.version_no,
               'emitida_el',         qv.issued_at,
               'dias_sin_respuesta', current_date - qv.issued_at::date,
               'enlace',             jsonb_build_object(
                                       'acunados',     l.cuantos,
                                       'vistas',       l.vistas,
                                       'ultima_vista', l.ultima))
             order by qv.issued_at)
        from quotes q
        join clients c on c.id = q.client_id
        cross join lateral app.version_vigente(q.id) v
        join quote_versions qv on qv.id = v.id
        left join lateral (
          select count(*)                           as cuantos,
                 coalesce(sum(sl.vistas), 0)        as vistas,
                 max(sl.vista_por_ultima_vez)       as ultima
            from quote_share_links sl where sl.quote_id = q.id) l on true
       where q.organization_id = p_org
         and q.status in ('sent', 'negotiation')
         and qv.issued_at <= now() - make_interval(days => v_dias)), '[]'::jsonb),

    'facturas_vencidas', coalesce((
      select jsonb_agg(jsonb_build_object(
               'documento_id', b.id,
               'numero',       coalesce(b.series_number, 'sin número'),
               'cliente',      coalesce(c.name, '— sin cliente en la ficha'),
               'tiene_correo', nullif(btrim(coalesce(c.email, '')), '') is not null,
               'moneda',       b.currency_code,
               'total',        b.amount_total::text,
               'pendiente',    (b.amount_total - coalesce(pa.cobrado, 0))::text,
               'vencio_el',    b.due_date,
               'dias_vencida', current_date - b.due_date)
             order by b.due_date)
        from billing_documents b
        left join clients c on c.id = b.client_id
        left join lateral (
          select sum(a.amount) as cobrado
            from payment_allocations a where a.billing_document_id = b.id) pa on true
       where b.organization_id = p_org
         and b.direction = 'sale'
         and b.status <> 'void'
         and b.due_date is not null
         and b.due_date < current_date
         and (b.amount_total - coalesce(pa.cobrado, 0)) > 0), '[]'::jsonb),

    'cuotas_por_facturar', coalesce((
      select jsonb_agg(jsonb_build_object(
               'cuota_id',   p.id,
               'concepto',   p.label,
               'importe',    p.amount::text,
               'moneda',     p.currency_code,
               'vence',      p.due_date,
               'en_dias',    p.due_date - current_date,
               'cotizacion', q.number,
               'cliente',    coalesce(c.name, '— sin cliente en la ficha'))
             order by p.due_date)
        from payment_schedule_items p
        join quotes q on q.id = p.quote_id
        left join clients c on c.id = q.client_id
       where p.organization_id = p_org
         and p.billing_document_id is null
         and p.due_date is not null
         and p.due_date <= current_date + 15), '[]'::jsonb),

    'aprobadas_sin_cronograma', coalesce((
      select jsonb_agg(jsonb_build_object(
               'cotizacion_id', q.id,
               'numero',        q.number,
               'cliente',       c.name,
               'moneda',        q.currency_code,
               'total',         v.total::text)
             order by q.number)
        from quotes q
        join clients c on c.id = q.client_id
        cross join lateral app.version_vigente(q.id) v
       where q.organization_id = p_org
         and q.status = 'approved'
         and not exists (
           select 1 from payment_schedule_items p where p.quote_id = q.id)), '[]'::jsonb),

    'nota', 'Las vistas del enlace solo existen si la propuesta se mandó con un enlace de aquí: una propuesta impresa a mano y mandada por otro lado figura con cero vistas y eso no significa que no la hayan visto.');
end $fn$;

revoke all on function app.mcp_seguimiento(uuid, jsonb) from public, anon, authenticated;


-- ---------------------------------------------------------------------------
-- El mapa de ámbitos
-- ---------------------------------------------------------------------------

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
    when 'seguimiento'               then 'leer'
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
    when 'enlace_de_propuesta'       then 'escribir'
    when 'escribirle_al_cliente'     then 'enviar_correo'
    when 'preparar_correo'           then 'enviar_correo'
    when 'enviar_correo_preparado'   then 'enviar_correo'
    when 'correo_resultado'          then 'enviar_correo'
  end::api_scope;
$fn$;

revoke all on function app.mcp_ambito(text) from public, anon, authenticated;


-- ---------------------------------------------------------------------------
-- El reparto
-- ---------------------------------------------------------------------------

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
    when 'seguimiento'              then app.mcp_seguimiento(p_org, p_args)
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
    when 'enlace_de_propuesta'      then app.mcp_enlace_de_propuesta(p_org, p_token, p_args)
    when 'escribirle_al_cliente'    then app.mcp_escribirle_al_cliente(p_org, p_token, p_args)
    when 'preparar_correo'          then app.mcp_preparar_correo(p_org, p_token, p_args)
    when 'enviar_correo_preparado'  then app.mcp_enviar_correo_preparado(p_org, p_token, p_args)
    when 'correo_resultado'         then app.mcp_correo_resultado(p_org, p_args)
  end;
end $fn$;

revoke all on function app.mcp_ejecutar(uuid, uuid, text, jsonb) from public, anon, authenticated;
