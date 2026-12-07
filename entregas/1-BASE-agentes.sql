-- ---------------------------------------------------------------------------
-- Margen Pilot · F5-6 y F5-7 · Los agentes entran por una puerta
-- ---------------------------------------------------------------------------
--
-- Marcelo quiere conectar sus agentes —ChatGPT, Claude, lo que use— a Margen
-- Pilot: que lean sus cifras, que anoten lo que él les dicte y que le hagan
-- seguimiento por correo a sus clientes.
--
-- Lo que esto es de verdad: **una credencial que escribe en la contabilidad y
-- manda correos a terceros, en manos de un programa que improvisa.** Un
-- apunte mal anotado se anula y queda en la bitácora; un correo enviado no se
-- recoge. El backlog (F5-7, criterio §8.16) decía «solo lectura» por este
-- motivo, y abrir la escritura es una decisión del dueño, no una mejora.
--
-- De ahí la forma de este archivo. Cada freno está puesto donde no se pueda
-- quitar sin darse cuenta:
--
--  1. **El token no se guarda.** Se guarda su sha256. Si alguien se lleva la
--     base, se lleva hashes, no llaves. Se enseña una vez al crearlo y nunca
--     más, porque un secreto que se puede volver a leer deja de ser uno.
--  2. **El token es de UNA organización, y ese dato no viaja en la
--     petición.** La organización se resuelve desde el hash. Un agente no
--     puede pedir «lo mismo pero de la otra empresa» porque no hay parámetro
--     donde decirlo, y cada id que manda se comprueba contra esa organización
--     antes de tocarlo.
--  3. **El token caduca siempre, y como máximo en un año.** Sin caducidad, el
--     olvido es la configuración por defecto.
--  4. **Los ámbitos son tres y se piden por separado:** `leer`, `escribir`,
--     `enviar_correo`. Un token de lectura no puede escribir aunque el agente
--     lo intente, y lo que no se concedió no hace falta revocarlo.
--  5. **Dos interruptores de organización, los dos apagados al nacer.** El
--     ámbito dice lo que el agente trae; el interruptor es la mano del dueño
--     en la llave de paso, y se cierra sin revocar ningún token.
--  6. **El agente escribe por las mismas puertas que la pantalla.** Nada de
--     SQL suelto: `registrar_movimiento`, `registrar_compra`, `registrar_cobro`
--     y `registrar_pago_de_compra`, con sus `security definer` y sus
--     validaciones dentro. Si una regla de negocio le dice no a Marcelo, le
--     dice no al agente.
--  7. **El token actúa como la persona que lo creó.** Antes de llamar a una
--     puerta se fija `request.jwt.claim.sub` al `created_by` del token, así
--     que `auth.uid()`, `app.can_write_money()` y la bitácora ven a un
--     usuario de carne y hueso. Un token no tiene permisos propios: tiene
--     los de su dueño, y el día que su dueño deja la organización el token
--     deja de funcionar sin que nadie se acuerde de revocarlo.
--  8. **Todo deja rastro**, lea o escriba: qué token, qué herramienta, qué
--     argumentos y qué pasó. Sin eso no hay forma de saber qué hizo un agente,
--     y revocar no borra la fila del token precisamente para poder leer ese
--     rastro después.
--  9. **El correo no admite destinatario.** El agente elige plantilla y
--     documento; la dirección sale de `clients.email`. Es la diferencia entre
--     una herramienta de seguimiento y una de spam, y es estructural: no hay
--     parámetro que rellenar con una dirección inventada.
--
-- Por qué `sha256()` y no `digest()` de pgcrypto: `sha256(bytea)` es una
-- función del propio Postgres desde la 11, ya se usa en este proyecto para la
-- huella de un extracto, y no depende de en qué esquema haya quedado
-- instalada la extensión. `digest()` vive en `extensions` en un proyecto de
-- Supabase y en `public` en el Postgres pelado de la CI, así que una función
-- con `search_path = public, pg_temp` la encuentra en un sitio y no en el
-- otro: es la trampa #1 del handoff esperando su turno.
-- ---------------------------------------------------------------------------

create type api_scope as enum ('leer', 'escribir', 'enviar_correo');

create type email_template as enum ('factura_vencida', 'cuota_proxima', 'gracias_por_el_pago');

create type email_estado as enum ('preparado', 'enviado', 'fallo');

-- Para poder apuntar a un documento con su organización dentro de la clave,
-- que es como este esquema impide cruzar libros. La que ya había incluye
-- empresa y moneda, y aquí solo hacen falta las dos primeras columnas.
alter table billing_documents
  add constraint billing_documents_id_org_key unique (id, organization_id);

-- ---------------------------------------------------------------------------
-- Los tokens
-- ---------------------------------------------------------------------------

create table api_tokens (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations (id) on delete cascade,

  -- El nombre que le puso el dueño: «ChatGPT de escritorio», «el agente de
  -- cobranzas». Es lo único que permite decidir cuál revocar.
  name            text not null check (btrim(name) <> ''),

  -- 64 caracteres hexadecimales: el sha256 del token completo. El token no
  -- está en ninguna columna de esta tabla ni de ninguna otra.
  token_sha256    text not null unique check (token_sha256 ~ '^[0-9a-f]{64}$'),

  -- Los primeros ocho caracteres del secreto, con su prefijo. Sirve para
  -- reconocerlo en una lista y en el registro de llamadas sin revelarlo:
  -- quedan cincuenta y seis por adivinar.
  prefix          text not null check (prefix ~ '^mp_live_[0-9a-f]{8}$'),

  scopes          api_scope[] not null check (cardinality(scopes) > 0),

  -- Obligatoria y de un año como máximo. Se comprueba contra `created_at` y
  -- no contra `now()` para que la fila siga siendo válida cuando se revoque
  -- dentro de un año.
  expires_at      timestamptz not null,

  last_used_at    timestamptz,
  created_by      uuid not null default auth.uid(),
  created_at      timestamptz not null default now(),

  -- Revocar marca; no borra. Hay que poder auditar qué hizo un token después
  -- de haberlo apagado, y una fila borrada se lleva por delante el registro
  -- de llamadas que apunta a ella.
  revoked_at      timestamptz,
  revoked_by      uuid,
  revoke_reason   text,
  is_revoked      boolean generated always as (revoked_at is not null) stored,

  constraint caduca_y_pronto
    check (expires_at > created_at and expires_at <= created_at + interval '1 year'),
  constraint revocado_con_quien
    check ((revoked_at is null) = (revoked_by is null))
);

-- Dos tokens vivos con el mismo nombre hacen imposible saber cuál revocar.
-- Los revocados quedan fuera a propósito: el nombre se puede reutilizar.
create unique index api_tokens_nombre_vivo_idx
  on api_tokens (organization_id, lower(btrim(name)))
  where revoked_at is null;

create index api_tokens_de_la_org_idx on api_tokens (organization_id, created_at desc);

-- ---------------------------------------------------------------------------
-- La bitácora de un token no puede llevar su hash dentro
-- ---------------------------------------------------------------------------
--
-- `app.audit_changes()` guarda `to_jsonb(new)` entero, y `audit_log` lo puede
-- leer cualquier miembro de la organización —incluido un `viewer`—. Con el
-- disparador genérico, el hash de todos los tokens vivos acabaría en una
-- tabla de lectura general. Esta copia hace lo mismo quitando esa columna.

create or replace function app.audit_api_token() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $fn$
declare
  v_before jsonb := case when tg_op = 'INSERT' then null else to_jsonb(old) - 'token_sha256' end;
  v_after  jsonb := case when tg_op = 'DELETE' then null else to_jsonb(new) - 'token_sha256' end;
  v_row    jsonb := coalesce(v_after, v_before);
begin
  insert into audit_log (organization_id, actor_id, entity_table, entity_id, action, before, after)
  values (
    nullif(v_row ->> 'organization_id', '')::uuid,
    auth.uid(),
    tg_table_name,
    nullif(v_row ->> 'id', '')::uuid,
    tg_op,
    v_before,
    v_after);
  return coalesce(new, old);
end $fn$;

create trigger api_tokens_audit
  after insert or update or delete on api_tokens
  for each row execute function app.audit_api_token();

-- ---------------------------------------------------------------------------
-- Permisos · se lee el prefijo, nunca el hash
-- ---------------------------------------------------------------------------
--
-- El `grant` es por columnas y no por tabla: así `token_sha256` no se puede
-- leer ni con una consulta a medida. La garantía es estructural y no un
-- `select` bien escrito que alguien cambie mañana. El precio es que un
-- `select *` sobre esta tabla falla desde el cliente, y es el precio correcto:
-- falla en voz alta en vez de devolver el secreto.
--
-- Y la ve `owner` o `admin`, no quien lleva el dinero: una lista de
-- credenciales no es información financiera, es la cerradura.

grant select (id, organization_id, name, prefix, scopes, expires_at, last_used_at,
              created_by, created_at, revoked_at, revoked_by, revoke_reason, is_revoked)
  on api_tokens to authenticated;

alter table api_tokens enable row level security;
alter table api_tokens force  row level security;

create policy api_tokens_select on api_tokens for select
  using (organization_id in (select app.current_orgs())
         and app.has_role(organization_id, array['owner', 'admin']::membership_role[]));

-- ---------------------------------------------------------------------------
-- El rastro de cada llamada
-- ---------------------------------------------------------------------------
--
-- Una fila por llamada, también por la que falló: un token revocado que
-- sigue intentándolo es justo lo que hay que poder ver. Lo que no se registra
-- aquí es la llamada con un token que no existe: no hay organización a la que
-- atribuirla, y escribir una fila por cada petición anónima sería dejar
-- abierto un grifo para llenar la tabla desde fuera. Esas quedan en el log de
-- la Edge Function.

create table api_token_calls (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations (id) on delete cascade,
  api_token_id    uuid not null references api_tokens (id),
  herramienta     text not null,
  argumentos      jsonb not null default '{}'::jsonb,
  resultado       text not null check (resultado in ('ok', 'error')),
  error_code      text,
  created_at      timestamptz not null default now(),

  constraint el_error_tiene_codigo check (resultado = 'ok' or error_code is not null)
);

create index api_token_calls_recientes_idx
  on api_token_calls (organization_id, created_at desc);
create index api_token_calls_del_token_idx
  on api_token_calls (api_token_id, created_at desc);

grant select on api_token_calls to authenticated;

alter table api_token_calls enable row level security;
alter table api_token_calls force  row level security;

create policy api_token_calls_select on api_token_calls for select
  using (organization_id in (select app.current_orgs())
         and app.has_role(organization_id, array['owner', 'admin']::membership_role[]));

-- ---------------------------------------------------------------------------
-- Los interruptores, apagados al nacer
-- ---------------------------------------------------------------------------
--
-- La fila puede no existir, y su ausencia significa «todo apagado». Así una
-- organización que nunca ha abierto esta pantalla no tiene nada encendido por
-- omisión.

create table mcp_settings (
  organization_id      uuid primary key references organizations (id) on delete cascade,
  escritura_habilitada boolean not null default false,
  correo_habilitado    boolean not null default false,

  -- El tope de correos. Es por organización y por ventana de veinticuatro
  -- horas, no por día de calendario: un «hoy» necesita una zona horaria y
  -- aquí no hay ninguna fiable, así que la ventana rodante evita inventársela.
  correos_por_dia      int not null default 20 check (correos_por_dia between 0 and 500),

  -- El remitente. Tiene que ser una dirección del dominio que Marcelo haya
  -- verificado en Resend; si está vacío manda la variable de la Edge Function.
  remitente            text,
  remitente_nombre     text,

  updated_at           timestamptz not null default now(),
  updated_by           uuid not null default auth.uid(),

  constraint remitente_parece_un_correo
    check (remitente is null
           or remitente ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$')
);

create trigger mcp_settings_touch before update on mcp_settings
  for each row execute function app.touch_updated_at();
create trigger mcp_settings_audit
  after insert or update or delete on mcp_settings
  for each row execute function app.audit_changes();

grant select on mcp_settings to authenticated;

alter table mcp_settings enable row level security;
alter table mcp_settings force  row level security;

create policy mcp_settings_select on mcp_settings for select
  using (organization_id in (select app.current_orgs())
         and app.has_role(organization_id, array['owner', 'admin']::membership_role[]));

-- ---------------------------------------------------------------------------
-- Los correos enviados
-- ---------------------------------------------------------------------------
--
-- La fila nace ANTES de llamar a Resend, en estado `preparado`. Es lo que
-- permite que el tope del día se cuente sin carreras y, sobre todo, que un
-- envío que se cayó entre la llamada y la respuesta deje rastro: un registro
-- que se escribe solo cuando todo fue bien es un registro que no sirve para
-- averiguar qué pasó.

create table email_sends (
  id                  uuid primary key default gen_random_uuid(),
  organization_id     uuid not null references organizations (id) on delete cascade,
  api_token_id        uuid references api_tokens (id),
  plantilla           email_template not null,
  billing_document_id uuid not null,
  client_id           uuid not null,
  destinatario        text not null,

  -- Nulo mientras está reservado: el asunto lo redacta la plantilla, que vive
  -- en la Edge Function y es la única que lo sabe escribir. Reservar primero y
  -- rellenarlo al cerrar evita que el asunto se escriba dos veces, una aquí y
  -- otra allí, y que un día discrepen.
  asunto              text,
  estado              email_estado not null default 'preparado',
  resend_id           text,
  error               text,
  created_at          timestamptz not null default now(),
  sent_at             timestamptz,

  foreign key (billing_document_id, organization_id)
    references billing_documents (id, organization_id),
  foreign key (client_id, organization_id)
    references clients (id, organization_id),

  constraint enviado_con_id
    check (estado <> 'enviado' or (resend_id is not null and asunto is not null))
);

-- El mismo recordatorio del mismo documento no sale dos veces el mismo día.
-- Es la red: la puerta lo comprueba antes y lo explica, pero dos peticiones a
-- la vez pasarían las dos comprobaciones y solo una pasa el índice. Lo que
-- falló no cuenta, para poder reintentarlo.
create unique index email_sends_uno_por_dia_idx
  on email_sends (organization_id, billing_document_id, plantilla,
                  ((created_at at time zone 'UTC')::date))
  where estado <> 'fallo';

create index email_sends_recientes_idx on email_sends (organization_id, created_at desc);

grant select on email_sends to authenticated;

alter table email_sends enable row level security;
alter table email_sends force  row level security;

-- Éste sí lo ve quien lleva el dinero: a quién se le reclamó una factura es
-- información de cobranza, no una cerradura.
create policy email_sends_select on email_sends for select
  using (organization_id in (select app.current_orgs())
         and app.can_write_money(organization_id));

-- ---------------------------------------------------------------------------
-- Puerta · crear un token
-- ---------------------------------------------------------------------------
--
-- Devuelve el token en claro UNA vez. No hay forma de volver a pedirlo: lo
-- que queda guardado es su hash.
--
-- El secreto son dos uuid aleatorios pegados y sin guiones: 64 caracteres
-- hexadecimales y del orden de 244 bits de azar, de la misma fuente que los
-- identificadores de todo el esquema. `gen_random_bytes()` de pgcrypto habría
-- dado 256, y habría traído el problema de esquema que explica la cabecera
-- para ganar doce bits que nadie va a adivinar.

create or replace function crear_api_token(
  p_org    uuid,
  p_nombre text,
  p_scopes api_scope[],
  p_dias   int default 90
) returns table (id uuid, token text, prefijo text, caduca timestamptz)
language plpgsql security definer set search_path = public, pg_temp as $fn$
declare
  v_secreto text;
  v_token   text;
  v_vivos   int;
  v_dias    int;
  v_id      uuid;
  v_caduca  timestamptz;
begin
  if not app.has_role(p_org, array['owner', 'admin']::membership_role[]) then
    raise exception
      'sin_permiso_para_tokens: crear una llave de acceso es cosa del dueño o de un administrador';
  end if;

  if btrim(coalesce(p_nombre, '')) = '' then
    raise exception
      'nombre_obligatorio: ponle un nombre que diga de quién es; es lo único que te dirá cuál revocar';
  end if;

  if p_scopes is null or cardinality(p_scopes) = 0 then
    raise exception 'ambitos_obligatorios: un token sin ámbitos no puede hacer nada; elige al menos «leer»';
  end if;

  v_dias := coalesce(p_dias, 90);
  if v_dias < 1 or v_dias > 365 then
    raise exception 'caducidad_invalida: la caducidad va entre 1 y 365 días, y es obligatoria';
  end if;

  select count(*) into v_vivos
    from api_tokens t
   where t.organization_id = p_org and t.revoked_at is null and t.expires_at > now();

  if v_vivos >= 10 then
    raise exception
      'demasiados_tokens: ya tienes 10 llaves vivas; revoca alguna antes de crear otra';
  end if;

  v_secreto := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  v_token   := 'mp_live_' || v_secreto;
  v_caduca  := now() + make_interval(days => v_dias);

  insert into api_tokens (organization_id, name, token_sha256, prefix, scopes, expires_at)
  values (
    p_org,
    btrim(p_nombre),
    encode(sha256(convert_to(v_token, 'UTF8')), 'hex'),
    'mp_live_' || left(v_secreto, 8),
    p_scopes,
    v_caduca)
  returning api_tokens.id into v_id;

  return query select v_id, v_token, 'mp_live_' || left(v_secreto, 8), v_caduca;
end $fn$;

comment on function crear_api_token(uuid, text, api_scope[], int) is
  'Crea una llave de acceso para un agente. Devuelve el token en claro una sola vez: lo guardado es su sha256 (F5-6).';

revoke all on function crear_api_token(uuid, text, api_scope[], int) from public, anon;
grant execute on function crear_api_token(uuid, text, api_scope[], int) to authenticated;

-- ---------------------------------------------------------------------------
-- Puerta · revocar
-- ---------------------------------------------------------------------------
--
-- Surte efecto en la llamada siguiente, porque el token se comprueba contra
-- esta fila en cada petición y no hay nada cacheado en medio.

create or replace function revocar_api_token(p_id uuid, p_motivo text default null)
returns setof api_tokens
language plpgsql security definer set search_path = public, pg_temp as $fn$
declare v_tok record;
begin
  select t.* into v_tok from api_tokens t where t.id = p_id for update;

  if v_tok.id is null
     or not app.has_role(v_tok.organization_id, array['owner', 'admin']::membership_role[]) then
    raise exception 'token_no_encontrado: esa llave no existe o no es de tu organización';
  end if;

  if v_tok.revoked_at is not null then
    return query select * from api_tokens where api_tokens.id = p_id;
    return;
  end if;

  update api_tokens
     set revoked_at = now(),
         revoked_by = auth.uid(),
         revoke_reason = nullif(btrim(coalesce(p_motivo, '')), '')
   where api_tokens.id = p_id;

  return query select * from api_tokens where api_tokens.id = p_id;
end $fn$;

comment on function revocar_api_token(uuid, text) is
  'Apaga una llave de acceso. Marca la fila, no la borra: el rastro de lo que hizo tiene que seguir ahí (F5-6).';

revoke all on function revocar_api_token(uuid, text) from public, anon;
grant execute on function revocar_api_token(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Puerta · los interruptores
-- ---------------------------------------------------------------------------

create or replace function guardar_ajustes_mcp(
  p_org              uuid,
  p_escritura        boolean default false,
  p_correo           boolean default false,
  p_correos_por_dia  int default 20,
  p_remitente        text default null,
  p_remitente_nombre text default null
) returns setof mcp_settings
language plpgsql security definer set search_path = public, pg_temp as $fn$
begin
  if not app.has_role(p_org, array['owner', 'admin']::membership_role[]) then
    raise exception
      'sin_permiso_para_tokens: encender el acceso de los agentes es cosa del dueño o de un administrador';
  end if;

  -- Encender el correo sin remitente deja un envío que fallará en Resend con
  -- un mensaje que no dice nada. Se avisa aquí, donde se puede arreglar.
  if p_correo and btrim(coalesce(p_remitente, '')) = ''
     and not exists (select 1 from mcp_settings s
                      where s.organization_id = p_org
                        and btrim(coalesce(s.remitente, '')) <> '') then
    raise exception
      'falta_remitente: para mandar correos hace falta una dirección de un dominio verificado en Resend';
  end if;

  insert into mcp_settings (
    organization_id, escritura_habilitada, correo_habilitado, correos_por_dia,
    remitente, remitente_nombre)
  values (
    p_org, coalesce(p_escritura, false), coalesce(p_correo, false),
    coalesce(p_correos_por_dia, 20),
    nullif(btrim(coalesce(p_remitente, '')), ''),
    nullif(btrim(coalesce(p_remitente_nombre, '')), ''))
  on conflict (organization_id) do update
     set escritura_habilitada = coalesce(excluded.escritura_habilitada, false),
         correo_habilitado    = coalesce(excluded.correo_habilitado, false),
         correos_por_dia      = excluded.correos_por_dia,
         remitente            = coalesce(excluded.remitente, mcp_settings.remitente),
         remitente_nombre     = coalesce(excluded.remitente_nombre, mcp_settings.remitente_nombre),
         updated_by           = auth.uid();

  return query select * from mcp_settings where mcp_settings.organization_id = p_org;
end $fn$;

comment on function guardar_ajustes_mcp(uuid, boolean, boolean, int, text, text) is
  'Los interruptores del acceso por MCP: escritura, correo, tope diario y remitente. Nacen apagados (F5-7).';

revoke all on function guardar_ajustes_mcp(uuid, boolean, boolean, int, text, text) from public, anon;
grant execute on function guardar_ajustes_mcp(uuid, boolean, boolean, int, text, text) to authenticated;

-- ===========================================================================
-- El punto MCP
-- ===========================================================================
--
-- Todo entra por `mcp_llamar`, y esa función **no está concedida a
-- `authenticated`**: solo a `service_role`, que es con lo que se conecta la
-- Edge Function. El motivo es el freno 7: dentro se fija
-- `request.jwt.claim.sub` al dueño del token, y si un usuario con sesión
-- pudiera llamarla podría hacerse pasar por el dueño de cualquier token del
-- que conociera el hash. Vive en `public` y no en `app` porque PostgREST solo
-- expone `public`, y lo que la protege es el privilegio, no el esquema.
--
-- `mcp_llamar` **no lanza excepciones**: devuelve `{ok:false, error, mensaje}`.
-- Si lanzara, la transacción se iría atrás y se llevaría consigo la fila del
-- registro de llamadas, que es precisamente la que hay que conservar cuando
-- algo sale mal. La escritura que falló sí se deshace, porque ocurre dentro de
-- un bloque con `exception`, que es una subtransacción propia.

-- ---------------------------------------------------------------------------
-- Argumentos: leerlos es parte de la frontera
-- ---------------------------------------------------------------------------
--
-- Un agente manda lo que le parece. Cada argumento se lee por su nombre, se
-- valida de forma y —si es un identificador— se comprueba que la fila sea de
-- la organización del token antes de que llegue a ninguna puerta. Sin esa
-- comprobación, el dueño de dos organizaciones tendría un token de la primera
-- capaz de escribir en la segunda: las puertas preguntan «¿puede este usuario
-- escribir dinero en la organización de esta cuenta?», y la respuesta sería sí.

create or replace function app.mcp_uuid(p_args jsonb, p_nombre text, p_obligatorio boolean default true)
returns uuid
language plpgsql immutable set search_path = public, pg_temp as $fn$
declare v_txt text := nullif(btrim(coalesce(p_args ->> p_nombre, '')), '');
begin
  if v_txt is null then
    if p_obligatorio then
      raise exception 'falta_argumento: hace falta «%»', p_nombre;
    end if;
    return null;
  end if;

  if v_txt !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    raise exception 'argumento_invalido: «%» tiene que ser un identificador', p_nombre;
  end if;

  return v_txt::uuid;
end $fn$;

create or replace function app.mcp_texto(p_args jsonb, p_nombre text, p_obligatorio boolean default true)
returns text
language plpgsql immutable set search_path = public, pg_temp as $fn$
declare v_txt text := nullif(btrim(coalesce(p_args ->> p_nombre, '')), '');
begin
  if v_txt is null and p_obligatorio then
    raise exception 'falta_argumento: hace falta «%»', p_nombre;
  end if;
  return v_txt;
end $fn$;

create or replace function app.mcp_importe(p_args jsonb, p_nombre text, p_obligatorio boolean default true)
returns numeric
language plpgsql immutable set search_path = public, pg_temp as $fn$
declare v_txt text := nullif(btrim(coalesce(p_args ->> p_nombre, '')), '');
begin
  if v_txt is null then
    if p_obligatorio then
      raise exception 'falta_argumento: hace falta «%»', p_nombre;
    end if;
    return null;
  end if;

  -- Un importe llega como texto o como número, y en los dos casos tiene que
  -- parecer un importe: ni notación científica, ni comas de miles, ni un
  -- idioma distinto. Lo que no encaje se rechaza aquí y no se redondea solo.
  if v_txt !~ '^-?[0-9]+(\.[0-9]+)?$' then
    raise exception
      'importe_invalido: «%» tiene que ser un número con punto decimal, sin separador de miles', p_nombre;
  end if;

  return v_txt::numeric;
end $fn$;

create or replace function app.mcp_fecha(p_args jsonb, p_nombre text)
returns date
language plpgsql immutable set search_path = public, pg_temp as $fn$
declare v_txt text := nullif(btrim(coalesce(p_args ->> p_nombre, '')), '');
begin
  if v_txt is null then return null; end if;
  if v_txt !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
    raise exception 'fecha_invalida: «%» va en formato AAAA-MM-DD', p_nombre;
  end if;
  return v_txt::date;
end $fn$;

-- La comprobación que sostiene el freno 2. El nombre de la tabla sale de este
-- archivo y nunca de la petición, así que el `format` no es una puerta a SQL
-- ajeno; lo que viene de fuera viaja como parámetro.
create or replace function app.mcp_de_la_org(p_org uuid, p_tabla text, p_id uuid)
returns void
language plpgsql security definer set search_path = public, pg_temp as $fn$
declare v_hay boolean;
begin
  if p_id is null then return; end if;

  execute format('select exists (select 1 from %I x where x.id = $1 and x.organization_id = $2)', p_tabla)
    into v_hay using p_id, p_org;

  if not v_hay then
    raise exception
      'no_es_de_tu_organizacion: ese identificador de % no existe en la organización de este token', p_tabla;
  end if;
end $fn$;

-- La empresa, cuando la herramienta admite filtrar por una de las dos
-- contabilidades. Nula significa las dos, que es un estado legítimo.
create or replace function app.mcp_empresa(p_org uuid, p_args jsonb)
returns uuid
language plpgsql security definer set search_path = public, pg_temp as $fn$
declare v_id uuid := app.mcp_uuid(p_args, 'empresa', false);
begin
  perform app.mcp_de_la_org(p_org, 'legal_entities', v_id);
  return v_id;
end $fn$;

-- ---------------------------------------------------------------------------
-- Herramientas de lectura
-- ---------------------------------------------------------------------------
--
-- Reparto de trabajo entre la base y el TypeScript, y conviene no moverlo: la
-- base **trae filas y sumas exactas en `numeric`**; los porcentajes, el
-- reparto en semanas y los agregados por moneda los hace el mismo TypeScript
-- que dibuja la pantalla. Así el agente y Marcelo no pueden ver dos cifras
-- distintas de lo mismo.
--
-- Y todo importe sale como **texto**. Un `numeric` dentro de un jsonb llega
-- al JavaScript del otro lado como coma flotante en cuanto alguien hace
-- `JSON.parse`, y un importe en coma flotante es exactamente lo que este
-- producto no hace (INV-11).

create or replace function app.mcp_cuanto_tengo(p_org uuid, p_args jsonb)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $fn$
declare v_ent uuid := app.mcp_empresa(p_org, p_args);
begin
  return jsonb_build_object(
    'cuentas',
    coalesce((
      select jsonb_agg(jsonb_build_object(
               'cuenta_id', a.id,
               'cuenta', a.name,
               'banco', a.bank_name,
               'empresa', le.legal_name,
               'moneda', a.currency_code,
               'saldo', coalesce(b.balance, 0)::text,
               'movimientos', coalesce(b.movimientos, 0),
               'ultimo_movimiento', b.ultimo_movimiento)
             order by a.currency_code, a.name)
        from cash_accounts a
        join legal_entities le on le.id = a.legal_entity_id
        left join account_balances b on b.cash_account_id = a.id
       where a.organization_id = p_org
         and a.is_active
         and (v_ent is null or a.legal_entity_id = v_ent)
    ), '[]'::jsonb));
end $fn$;

create or replace function app.mcp_cuanto_me_deben(p_org uuid, p_args jsonb)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $fn$
declare v_ent uuid := app.mcp_empresa(p_org, p_args);
begin
  return jsonb_build_object(
    'hoy', current_date,
    'documentos',
    coalesce((
      select jsonb_agg(jsonb_build_object(
               'documento_id', d.id,
               'numero', d.series_number,
               'tipo', d.doc_type,
               'cliente', c.name,
               'cliente_id', c.id,
               'empresa', le.legal_name,
               'emitido', d.issue_date,
               'vence', d.due_date,
               'moneda', d.currency_code,
               'total', d.amount_total::text,
               'cobrado', coalesce(x.cobrado, 0)::text,
               'pendiente', (d.amount_total - coalesce(x.cobrado, 0))::text,
               'estado', d.status)
             order by coalesce(d.due_date, d.issue_date))
        from billing_documents d
        join clients c on c.id = d.client_id
        join legal_entities le on le.id = d.legal_entity_id
        left join lateral (
               select sum(a.amount) as cobrado
                 from payment_allocations a
                where a.billing_document_id = d.id) x on true
       where d.organization_id = p_org
         and d.direction = 'sale'
         and d.status not in ('void', 'paid', 'draft')
         and not d.is_opening
         and (v_ent is null or d.legal_entity_id = v_ent)
    ), '[]'::jsonb));
end $fn$;

create or replace function app.mcp_cuanto_debo(p_org uuid, p_args jsonb)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $fn$
declare v_ent uuid := app.mcp_empresa(p_org, p_args);
begin
  return jsonb_build_object(
    'hoy', current_date,
    'documentos',
    coalesce((
      select jsonb_agg(jsonb_build_object(
               'documento_id', d.id,
               'numero', d.series_number,
               'proveedor', s.name,
               'proveedor_id', s.id,
               'empresa', le.legal_name,
               'emitido', d.issue_date,
               'vence', d.due_date,
               'moneda', d.currency_code,
               'total', d.amount_total::text,
               -- El neto y el impuesto por separado: el IGV de una compra es
               -- crédito fiscal y no gasto (INV-12.2). Un agente que sume
               -- totales para decir «cuánto gasté» se equivoca por el IGV.
               'neto', d.amount_net::text,
               'impuesto', d.amount_tax::text,
               'pagado', coalesce(x.pagado, 0)::text,
               'pendiente', (d.amount_total - coalesce(x.pagado, 0))::text,
               'estado', d.status)
             order by coalesce(d.due_date, d.issue_date))
        from billing_documents d
        join suppliers s on s.id = d.supplier_id
        join legal_entities le on le.id = d.legal_entity_id
        left join lateral (
               select sum(a.amount) as pagado
                 from payment_allocations a
                where a.billing_document_id = d.id) x on true
       where d.organization_id = p_org
         and d.direction = 'purchase'
         and d.status not in ('void', 'paid', 'draft')
         and not d.is_opening
         and (v_ent is null or d.legal_entity_id = v_ent)
    ), '[]'::jsonb));
end $fn$;

-- Los insumos de la proyección, no la proyección. Las trece semanas las
-- reparte `proyeccion()`, que es el TypeScript que ya dibuja la curva de
-- Inicio y que lleva siete reglas con sus pruebas detrás. Calcularlas aquí
-- otra vez sería tener dos respuestas a «¿me alcanza?».
create or replace function app.mcp_me_alcanza(p_org uuid, p_args jsonb)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $fn$
declare v_ent uuid := app.mcp_empresa(p_org, p_args);
begin
  return jsonb_build_object(
    'hoy', current_date,

    -- El `group by` va en una subconsulta: `jsonb_agg(... sum(...) ...)` es un
    -- agregado dentro de otro y Postgres no lo admite.
    'saldos', coalesce((
      select jsonb_agg(jsonb_build_object('moneda', x.moneda, 'saldo', x.saldo::text))
        from (select a.currency_code as moneda, coalesce(sum(b.balance), 0) as saldo
                from cash_accounts a
                left join account_balances b on b.cash_account_id = a.id
               where a.organization_id = p_org
                 and a.is_active
                 and (v_ent is null or a.legal_entity_id = v_ent)
               group by a.currency_code) x
    ), '[]'::jsonb),

    -- Las cuotas previstas y documentadas, con lo que ya entró de cada una:
    -- lo cobrado de su documento más lo asignado a la cuota. Es la decisión 6
    -- de la proyección —lo cobrado no se proyecta dos veces— y se calcula
    -- igual que en Inicio.
    'cuotas', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', i.id,
               'label', i.label,
               'direction', i.direction,
               'due_date', i.due_date,
               'amount', i.amount::text,
               'currency_code', i.currency_code,
               'status', i.status,
               'cobrado', (coalesce(d.cobrado, 0) + coalesce(q.asignado, 0))::text)
             order by i.due_date)
        from payment_schedule_items i
        left join lateral (
               select sum(a.amount) as cobrado
                 from payment_allocations a
                where a.billing_document_id = i.billing_document_id) d on true
        left join lateral (
               select sum(a.amount) as asignado
                 from payment_allocations a
                where a.payment_schedule_item_id = i.id) q on true
       where i.organization_id = p_org
         and i.status in ('planned', 'documented')
         and (v_ent is null or i.legal_entity_id = v_ent)
    ), '[]'::jsonb),

    'gastos', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', g.id,
               'label', g.label,
               'amount', g.amount::text,
               'currency_code', g.currency_code,
               'cadence', g.cadence,
               'day_of_month', g.day_of_month,
               'starts_on', g.starts_on,
               'ends_on', g.ends_on,
               'is_active', g.is_active,
               -- Cuándo se anotó. No se inventa deuda de antes de esa fecha.
               'recorded_on', g.created_at::date)
             order by g.label)
        from recurring_expenses g
       where g.organization_id = p_org
         and g.is_active
         and (v_ent is null or g.legal_entity_id = v_ent)
    ), '[]'::jsonb),

    'pagos_de_gastos', coalesce((
      select jsonb_agg(jsonb_build_object(
               'recurring_expense_id', m.recurring_expense_id,
               'value_date', m.value_date,
               'is_void', m.is_void))
        from cash_movements m
       where m.organization_id = p_org
         and m.recurring_expense_id is not null
         and (v_ent is null or m.legal_entity_id = v_ent)
    ), '[]'::jsonb),

    'compras', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', d.id,
               'concepto', coalesce(nullif(btrim(d.description), ''),
                                    nullif(btrim(d.series_number), ''),
                                    'Compra sin número'),
               'issue_date', d.issue_date,
               'due_date', d.due_date,
               'currency_code', d.currency_code,
               'pendiente', (d.amount_total - coalesce(x.pagado, 0))::text)
             order by coalesce(d.due_date, d.issue_date))
        from billing_documents d
        left join lateral (
               select sum(a.amount) as pagado
                 from payment_allocations a
                where a.billing_document_id = d.id) x on true
       where d.organization_id = p_org
         and d.direction = 'purchase'
         and d.status not in ('void', 'paid', 'draft')
         and not d.is_opening
         and (v_ent is null or d.legal_entity_id = v_ent)
    ), '[]'::jsonb));
end $fn$;

-- El resultado de un periodo. Devuelve los hechos de `economic_facts`, que es
-- donde está escrito UNA vez qué cuenta y qué no (INV-6), y los nombres para
-- poder leerlos. El reparto en ingresos, gastos, IGV y no operativo lo hace
-- `resultadoPorMoneda`, el mismo del lente «El mes».
create or replace function app.mcp_como_voy(p_org uuid, p_args jsonb)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $fn$
declare
  v_ent   uuid := app.mcp_empresa(p_org, p_args);
  v_desde date := coalesce(app.mcp_fecha(p_args, 'desde'), date_trunc('month', current_date)::date);
  v_hasta date := coalesce(app.mcp_fecha(p_args, 'hasta'), current_date);
begin
  if v_hasta < v_desde then
    raise exception 'periodo_invalido: «hasta» no puede ser anterior a «desde»';
  end if;

  if v_hasta - v_desde > 1100 then
    raise exception 'periodo_demasiado_largo: pide como mucho tres años de una vez';
  end if;

  return jsonb_build_object(
    'desde', v_desde,
    'hasta', v_hasta,
    'hechos', coalesce((
      select jsonb_agg(jsonb_build_object(
               'origen', f.origen,
               'fecha', f.fecha,
               'direction', f.direction,
               'flow_class', f.flow_class,
               'kind', f.kind,
               'currency_code', f.currency_code,
               'amount_total', f.amount_total::text,
               'amount_net', f.amount_net::text,
               'amount_tax', f.amount_tax::text,
               'category_id', f.category_id,
               'client_id', f.client_id,
               'supplier_id', f.supplier_id,
               'concepto', f.concepto)
             order by f.fecha desc)
        from economic_facts f
       where f.organization_id = p_org
         and f.fecha between v_desde and v_hasta
         and (v_ent is null or f.legal_entity_id = v_ent)
    ), '[]'::jsonb),
    'clientes', coalesce((select jsonb_object_agg(c.id, c.name) from clients c
                           where c.organization_id = p_org), '{}'::jsonb),
    'categorias', coalesce((select jsonb_object_agg(k.id, k.name) from financial_categories k
                             where k.organization_id = p_org), '{}'::jsonb),
    'proveedores', coalesce((select jsonb_object_agg(s.id, s.name) from suppliers s
                              where s.organization_id = p_org), '{}'::jsonb));
end $fn$;

-- Cuánto deja cada trabajo. Los dos márgenes —el cotizado y el real— los
-- calcula `conMargen` sobre el mismo denominador (INV-14.4); aquí solo salen
-- las filas de `jobs`, `job_margins` y `job_time`.
create or replace function app.mcp_cuanto_deja_cada_trabajo(p_org uuid, p_args jsonb)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $fn$
declare v_ent uuid := app.mcp_empresa(p_org, p_args);
begin
  return jsonb_build_object(
    'trabajos', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', j.id,
               'name', j.name,
               'client_id', j.client_id,
               'service_id', j.service_id,
               'quote_id', j.quote_id,
               'currency_code', j.currency_code,
               'price_net', j.price_net::text,
               'quote_net', j.quote_net::text,
               'expected_cost', j.expected_cost::text,
               'status', j.status,
               'notes', j.notes,
               'created_at', j.created_at)
             order by j.created_at desc)
        from jobs j
       where j.organization_id = p_org
         and (v_ent is null or j.legal_entity_id = v_ent)
    ), '[]'::jsonb),
    'margenes', coalesce((
      select jsonb_agg(jsonb_build_object(
               'job_id', m.job_id,
               'currency_code', m.currency_code,
               'ingreso_neto', m.ingreso_neto::text,
               'costo_neto', m.costo_neto::text,
               'documentos', m.documentos,
               'costos', m.costos))
        from job_margins m
       where m.organization_id = p_org
         and (v_ent is null or m.legal_entity_id = v_ent)
    ), '[]'::jsonb),
    'tiempos', coalesce((
      select jsonb_agg(jsonb_build_object(
               'job_id', t.job_id,
               'minutos', t.minutos,
               'apuntes', t.apuntes,
               'personas', t.personas))
        from job_time t
        join jobs j on j.id = t.job_id
       where j.organization_id = p_org
         and (v_ent is null or j.legal_entity_id = v_ent)
    ), '[]'::jsonb),
    'clientes', coalesce((select jsonb_object_agg(c.id, c.name) from clients c
                           where c.organization_id = p_org), '{}'::jsonb),
    'servicios', coalesce((select jsonb_object_agg(s.id, s.name) from services s
                            where s.organization_id = p_org), '{}'::jsonb));
end $fn$;

-- Buscar un cliente. Devuelve si tiene correo, no cuál: el agente no elige
-- destinatarios (freno 9), así que la dirección no le hace falta para nada y
-- lo que no se entrega no se puede filtrar por accidente.
create or replace function app.mcp_buscar_cliente(p_org uuid, p_args jsonb)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $fn$
declare v_q text := app.mcp_texto(p_args, 'texto', false);
begin
  return jsonb_build_object(
    'clientes', coalesce((
      select jsonb_agg(jsonb_build_object(
               'cliente_id', c.id,
               'nombre', c.name,
               'ruc', c.tax_id,
               'tiene_correo', c.email is not null and btrim(c.email) <> '',
               'activo', c.is_active)
             order by c.name)
        from clients c
       where c.organization_id = p_org
         and (v_q is null
              or c.name ilike '%' || v_q || '%'
              or coalesce(c.tax_id, '') ilike '%' || v_q || '%')
       limit 50
    ), '[]'::jsonb));
end $fn$;

-- ---------------------------------------------------------------------------
-- Herramientas de escritura
-- ---------------------------------------------------------------------------
--
-- Ninguna escribe una fila por su cuenta: las tres llaman a la puerta que ya
-- usa la pantalla. Lo único que añaden es comprobar que cada identificador
-- que mandó el agente sea de la organización del token.

create or replace function app.mcp_anotar_movimiento(p_org uuid, p_args jsonb)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $fn$
declare
  v_cuenta uuid := app.mcp_uuid(p_args, 'cuenta');
  v_dir    text := app.mcp_texto(p_args, 'direccion');
  v_tipo   text := coalesce(app.mcp_texto(p_args, 'tipo', false), 'operating');
  v_cat    uuid := app.mcp_uuid(p_args, 'categoria', false);
  v_cli    uuid := app.mcp_uuid(p_args, 'cliente', false);
  v_gasto  uuid := app.mcp_uuid(p_args, 'gasto_fijo', false);
  v_trab   uuid := app.mcp_uuid(p_args, 'trabajo', false);
  v_mov    record;
begin
  if v_dir not in ('in', 'out') then
    raise exception 'direccion_invalida: «direccion» es «in» si entra dinero y «out» si sale';
  end if;

  -- Un agente anota hechos operativos. Los demás tipos —una apertura, un
  -- retiro del dueño, una pata de transferencia— cambian lo que significa el
  -- resultado del mes o exigen una cabecera que esto no crea, y esa decisión
  -- es de una persona.
  if v_tipo not in ('operating', 'bank_fee') then
    raise exception
      'tipo_no_permitido: por aquí solo se anota «operating» o «bank_fee»; lo demás se anota a mano en Dinero';
  end if;

  perform app.mcp_de_la_org(p_org, 'cash_accounts', v_cuenta);
  perform app.mcp_de_la_org(p_org, 'financial_categories', v_cat);
  perform app.mcp_de_la_org(p_org, 'clients', v_cli);
  perform app.mcp_de_la_org(p_org, 'recurring_expenses', v_gasto);
  perform app.mcp_de_la_org(p_org, 'jobs', v_trab);

  select * into v_mov from registrar_movimiento(
    p_account      => v_cuenta,
    p_direction    => v_dir::cash_direction,
    p_amount       => app.mcp_importe(p_args, 'importe'),
    p_description  => app.mcp_texto(p_args, 'concepto'),
    p_value_date   => app.mcp_fecha(p_args, 'fecha'),
    p_kind         => v_tipo::cash_kind,
    p_category     => v_cat,
    p_client       => v_cli,
    p_external_ref => app.mcp_texto(p_args, 'referencia', false),
    p_amount_net   => app.mcp_importe(p_args, 'neto', false),
    p_amount_tax   => app.mcp_importe(p_args, 'impuesto', false),
    p_recurring    => v_gasto,
    p_job          => v_trab);

  return jsonb_build_object(
    'movimiento_id', v_mov.id,
    'cuenta_id', v_mov.cash_account_id,
    'direccion', v_mov.direction,
    'importe', v_mov.amount::text,
    'moneda', v_mov.currency_code,
    'fecha', v_mov.value_date,
    'concepto', v_mov.description);
end $fn$;

create or replace function app.mcp_anotar_compra(p_org uuid, p_args jsonb)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $fn$
declare
  v_ent  uuid := app.mcp_uuid(p_args, 'empresa');
  v_cat  uuid := app.mcp_uuid(p_args, 'categoria', false);
  v_trab uuid := app.mcp_uuid(p_args, 'trabajo', false);
  v_tipo text := coalesce(app.mcp_texto(p_args, 'tipo', false), 'invoice');
  v_doc  record;
begin
  perform app.mcp_de_la_org(p_org, 'legal_entities', v_ent);
  perform app.mcp_de_la_org(p_org, 'financial_categories', v_cat);
  perform app.mcp_de_la_org(p_org, 'jobs', v_trab);

  if v_tipo not in ('invoice', 'boleta', 'receipt', 'note', 'other') then
    raise exception 'tipo_no_permitido: «tipo» es invoice, boleta, receipt, note u other';
  end if;

  select * into v_doc from registrar_compra(
    p_entity      => v_ent,
    p_supplier    => app.mcp_texto(p_args, 'proveedor'),
    p_amount      => app.mcp_importe(p_args, 'importe'),
    p_currency    => app.mcp_texto(p_args, 'moneda'),
    p_doc_type    => v_tipo::document_type,
    p_series      => app.mcp_texto(p_args, 'numero', false),
    p_issue_date  => app.mcp_fecha(p_args, 'fecha'),
    p_due_date    => app.mcp_fecha(p_args, 'vence'),
    p_tax_rate    => app.mcp_importe(p_args, 'tasa_impuesto', false),
    p_category    => v_cat,
    p_description => app.mcp_texto(p_args, 'concepto', false),
    p_job         => v_trab);

  return jsonb_build_object(
    'documento_id', v_doc.id,
    'numero', v_doc.series_number,
    'proveedor_id', v_doc.supplier_id,
    'moneda', v_doc.currency_code,
    'total', v_doc.amount_total::text,
    'neto', v_doc.amount_net::text,
    'impuesto', v_doc.amount_tax::text,
    'emitido', v_doc.issue_date,
    'vence', v_doc.due_date);
end $fn$;

create or replace function app.mcp_registrar_cobro(p_org uuid, p_args jsonb)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $fn$
declare
  v_doc    uuid := app.mcp_uuid(p_args, 'documento');
  v_cuenta uuid := app.mcp_uuid(p_args, 'cuenta');
  v_mov    record;
begin
  perform app.mcp_de_la_org(p_org, 'billing_documents', v_doc);
  perform app.mcp_de_la_org(p_org, 'cash_accounts', v_cuenta);

  select * into v_mov from registrar_cobro(
    p_document     => v_doc,
    p_account      => v_cuenta,
    p_amount       => app.mcp_importe(p_args, 'importe'),
    p_value_date   => app.mcp_fecha(p_args, 'fecha'),
    p_external_ref => app.mcp_texto(p_args, 'referencia', false),
    p_description  => app.mcp_texto(p_args, 'concepto', false));

  return jsonb_build_object(
    'movimiento_id', v_mov.id,
    'documento_id', v_doc,
    'importe', v_mov.amount::text,
    'moneda', v_mov.currency_code,
    'fecha', v_mov.value_date);
end $fn$;

-- ---------------------------------------------------------------------------
-- El correo · reservar
-- ---------------------------------------------------------------------------
--
-- Aquí están los frenos del punto 3 del encargo, y cada uno tapa una forma
-- distinta de hacer daño con un correo:
--
--  · **El destinatario no es un argumento.** Sale de `clients.email`. Un
--    agente no puede escribirle a una dirección que no esté ya en la ficha
--    del cliente de esta organización, y no porque se compruebe: porque no
--    hay dónde decirla.
--  · **La plantilla tiene que cuadrar con la realidad.** No se manda
--    «tu factura está vencida» de una factura que no venció ni de una que ya
--    está cobrada, ni «gracias por tu pago» de una factura en la que no entró
--    un céntimo. Un agente que se equivoca de documento manda un reclamo a
--    quien ya pagó, y eso cuesta un cliente.
--  · **Un tope por organización y ventana de 24 horas.**
--  · **El mismo aviso del mismo documento no sale dos veces el mismo día**,
--    que es lo que haría un agente que reintenta porque no entendió la
--    respuesta.
--  · **La fila se escribe antes de llamar a Resend**, para que el envío que
--    se cae por la mitad deje rastro igual.

create or replace function app.mcp_escribirle_al_cliente(p_org uuid, p_token uuid, p_args jsonb)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $fn$
declare
  v_plantilla text := app.mcp_texto(p_args, 'plantilla');
  v_docid     uuid := app.mcp_uuid(p_args, 'documento');
  v_doc       record;
  v_cli       record;
  v_ent       record;
  v_set       record;
  v_cobrado   numeric;
  v_pendiente numeric;
  v_cuantos   int;
  v_envio     uuid;
begin
  if v_plantilla not in ('factura_vencida', 'cuota_proxima', 'gracias_por_el_pago') then
    raise exception
      'plantilla_desconocida: las plantillas son factura_vencida, cuota_proxima y gracias_por_el_pago';
  end if;

  select * into v_set from mcp_settings s where s.organization_id = p_org;

  perform app.mcp_de_la_org(p_org, 'billing_documents', v_docid);
  select * into v_doc from billing_documents d where d.id = v_docid;

  if v_doc.direction <> 'sale' then
    raise exception
      'no_es_una_venta: ese documento es una factura de proveedor; a un proveedor no se le reclama su propia factura';
  end if;

  if v_doc.status = 'void' then
    raise exception 'documento_anulado: ese documento está anulado y no se le reclama a nadie';
  end if;

  select coalesce(sum(a.amount), 0) into v_cobrado
    from payment_allocations a where a.billing_document_id = v_docid;
  v_pendiente := v_doc.amount_total - v_cobrado;

  select * into v_cli from clients c where c.id = v_doc.client_id;
  if coalesce(btrim(v_cli.email), '') = '' then
    raise exception
      'cliente_sin_correo: «%» no tiene correo en su ficha, y por aquí no se puede inventar uno', v_cli.name;
  end if;

  select * into v_ent from legal_entities le where le.id = v_doc.legal_entity_id;

  if v_plantilla = 'factura_vencida'
     and (v_pendiente <= 0 or v_doc.due_date is null or v_doc.due_date >= current_date) then
    raise exception
      'la_plantilla_no_cuadra: «factura vencida» solo vale para un documento con plazo pasado y saldo pendiente; éste tiene % pendiente y vence el %',
      to_char(v_pendiente, 'FM999999999990.00'), coalesce(v_doc.due_date::text, 'sin fecha');
  end if;

  if v_plantilla = 'cuota_proxima'
     and (v_pendiente <= 0 or v_doc.due_date is null or v_doc.due_date < current_date) then
    raise exception
      'la_plantilla_no_cuadra: «cuota próxima» solo vale para un documento con plazo por llegar y saldo pendiente';
  end if;

  if v_plantilla = 'gracias_por_el_pago' and v_cobrado <= 0 then
    raise exception
      'la_plantilla_no_cuadra: de ese documento no ha entrado nada todavía; no se agradece un pago que no llegó';
  end if;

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

  if exists (select 1 from email_sends e
              where e.organization_id = p_org
                and e.billing_document_id = v_docid
                and e.plantilla = v_plantilla::email_template
                and e.estado <> 'fallo'
                and e.created_at >= now() - interval '24 hours') then
    raise exception
      'ya_se_mando: ese mismo aviso de ese mismo documento ya salió en las últimas 24 horas';
  end if;

  insert into email_sends (
    organization_id, api_token_id, plantilla, billing_document_id, client_id, destinatario)
  values (
    p_org, p_token, v_plantilla::email_template, v_docid, v_cli.id, btrim(v_cli.email))
  returning id into v_envio;

  return jsonb_build_object(
    'envio_id', v_envio,
    'plantilla', v_plantilla,
    'destinatario', btrim(v_cli.email),
    'remitente', v_set.remitente,
    'remitente_nombre', coalesce(v_set.remitente_nombre, v_ent.legal_name),
    'datos', jsonb_build_object(
      'cliente', v_cli.name,
      'empresa', v_ent.legal_name,
      'numero', coalesce(v_doc.series_number, 'sin número'),
      'moneda', v_doc.currency_code,
      'total', v_doc.amount_total::text,
      'cobrado', v_cobrado::text,
      'pendiente', v_pendiente::text,
      'emitido', v_doc.issue_date,
      'vence', v_doc.due_date,
      'dias', case when v_doc.due_date is null then null else current_date - v_doc.due_date end));
end $fn$;

-- Cerrar el envío. Lo llama la Edge Function cuando Resend ya contestó, y es
-- la única que lo llama: no está en el catálogo que ve el agente.
create or replace function app.mcp_correo_resultado(p_org uuid, p_args jsonb)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $fn$
declare
  v_envio uuid := app.mcp_uuid(p_args, 'envio');
  v_resend text := app.mcp_texto(p_args, 'resend_id', false);
  v_error  text := app.mcp_texto(p_args, 'error', false);
  v_asunto text := app.mcp_texto(p_args, 'asunto', false);
  v_fila   record;
begin
  select * into v_fila from email_sends e where e.id = v_envio and e.organization_id = p_org;

  if v_fila.id is null then
    raise exception 'envio_no_encontrado: ese envío no existe en esta organización';
  end if;

  if v_fila.estado <> 'preparado' then
    raise exception 'envio_ya_cerrado: ese envío ya está en «%»', v_fila.estado;
  end if;

  if v_resend is not null then
    update email_sends
       set estado = 'enviado', resend_id = v_resend, asunto = v_asunto, sent_at = now()
     where email_sends.id = v_envio;
  else
    update email_sends
       set estado = 'fallo', error = coalesce(v_error, 'sin detalle')
     where email_sends.id = v_envio;
  end if;

  return jsonb_build_object('envio_id', v_envio,
                            'estado', case when v_resend is not null then 'enviado' else 'fallo' end);
end $fn$;

-- ---------------------------------------------------------------------------
-- Qué ámbito pide cada herramienta
-- ---------------------------------------------------------------------------
--
-- Escrito una vez, aquí. El catálogo que anuncia la Edge Function lo repite en
-- TypeScript para poder describir los argumentos, y el que manda es éste: si
-- se separan, la base dice no y el agente recibe el motivo.

create or replace function app.mcp_ambito(p_herramienta text) returns api_scope
language plpgsql immutable set search_path = public, pg_temp as $fn$
begin
  return case p_herramienta
    when 'cuanto_tengo'              then 'leer'
    when 'cuanto_me_deben'           then 'leer'
    when 'cuanto_debo'               then 'leer'
    when 'me_alcanza'                then 'leer'
    when 'como_voy'                  then 'leer'
    when 'cuanto_deja_cada_trabajo'  then 'leer'
    when 'buscar_cliente'            then 'leer'
    when 'anotar_movimiento'         then 'escribir'
    when 'anotar_compra'             then 'escribir'
    when 'registrar_cobro'           then 'escribir'
    when 'escribirle_al_cliente'     then 'enviar_correo'
    when 'correo_resultado'          then 'enviar_correo'
    else null
  end::api_scope;
end $fn$;

-- ---------------------------------------------------------------------------
-- La puerta única
-- ---------------------------------------------------------------------------

-- Una fila de rastro. Existe para que el `insert` esté escrito una vez: ocho
-- copias del mismo insert son ocho sitios donde olvidarse de una columna.
create or replace function app.mcp_apuntar(
  p_org         uuid,
  p_token       uuid,
  p_herramienta text,
  p_args        jsonb,
  p_resultado   text,
  p_error       text default null
) returns void
language plpgsql security definer set search_path = public, pg_temp as $fn$
begin
  insert into api_token_calls (
    organization_id, api_token_id, herramienta, argumentos, resultado, error_code)
  values (
    p_org, p_token, coalesce(nullif(btrim(coalesce(p_herramienta, '')), ''), '(ninguna)'),
    coalesce(p_args, '{}'::jsonb), p_resultado, p_error);
end $fn$;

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

  -- La Edge Function manda el sha256 ya calculado, para que el token en claro
  -- no llegue hasta aquí: un error de Postgres puede acabar escribiendo los
  -- argumentos de la llamada en un log, y entonces el secreto estaría en un
  -- archivo. Se admite también el token entero —que nunca son 64 hexadecimales
  -- a secas, porque lleva su prefijo delante— para poder probar desde psql.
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

  -- Desde aquí el token está identificado, así que todo lo que pase se
  -- registra. Y actúa como su dueño: `auth.uid()`, `app.can_write_money()` y
  -- la bitácora ven a una persona y no a un programa.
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

  -- El token vale lo que valga su dueño. Si dejó la organización o le
  -- suspendieron la membresía, la llave deja de abrir sin que nadie se haya
  -- acordado de revocarla.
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

  -- Un agente en bucle puede pedir lo mismo mil veces por minuto sin querer.
  -- El tope es alto para no estorbar al uso normal y bajo para que una
  -- repetición desbocada se note y se corte.
  select count(*) into v_recientes
    from api_token_calls c
   where c.api_token_id = v_tok.id and c.created_at >= now() - interval '1 minute';

  if v_recientes >= 120 then
    perform app.mcp_apuntar(v_tok.organization_id, v_tok.id, p_herramienta, v_args, 'error', 'demasiadas_llamadas');
    return jsonb_build_object('ok', false, 'error', 'demasiadas_llamadas',
      'mensaje', 'Esta llave lleva ' || v_recientes || ' llamadas en el último minuto. Espera un poco.');
  end if;

  -- El trabajo, dentro de un bloque con `exception`: lo que escriba y falle
  -- se va atrás solo, y la fila del registro se escribe después, ya fuera.
  begin
    v_datos := case p_herramienta
      when 'cuanto_tengo'             then app.mcp_cuanto_tengo(v_tok.organization_id, v_args)
      when 'cuanto_me_deben'          then app.mcp_cuanto_me_deben(v_tok.organization_id, v_args)
      when 'cuanto_debo'              then app.mcp_cuanto_debo(v_tok.organization_id, v_args)
      when 'me_alcanza'               then app.mcp_me_alcanza(v_tok.organization_id, v_args)
      when 'como_voy'                 then app.mcp_como_voy(v_tok.organization_id, v_args)
      when 'cuanto_deja_cada_trabajo' then app.mcp_cuanto_deja_cada_trabajo(v_tok.organization_id, v_args)
      when 'buscar_cliente'           then app.mcp_buscar_cliente(v_tok.organization_id, v_args)
      when 'anotar_movimiento'        then app.mcp_anotar_movimiento(v_tok.organization_id, v_args)
      when 'anotar_compra'            then app.mcp_anotar_compra(v_tok.organization_id, v_args)
      when 'registrar_cobro'          then app.mcp_registrar_cobro(v_tok.organization_id, v_args)
      when 'escribirle_al_cliente'    then app.mcp_escribirle_al_cliente(v_tok.organization_id, v_tok.id, v_args)
      when 'correo_resultado'         then app.mcp_correo_resultado(v_tok.organization_id, v_args)
    end;
  exception when others then
    -- El código de los errores de este proyecto es la primera palabra del
    -- mensaje. Cuando el que falla es Postgres y no una de nuestras puertas,
    -- se guarda el SQLSTATE, que es lo único que hay.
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
  'La única puerta del punto MCP. Resuelve la organización desde el token, nunca desde la petición; registra cada llamada; no lanza excepciones (F5-7).';

-- Lo que de verdad protege esta función: solo `service_role`. Dentro se hace
-- pasar por el dueño del token, así que concederla a `authenticated` sería
-- regalar suplantación a quien conociera un hash.
revoke all on function mcp_llamar(text, text, jsonb) from public, anon, authenticated;
grant execute on function mcp_llamar(text, text, jsonb) to service_role;

-- ---------------------------------------------------------------------------
-- El saludo
-- ---------------------------------------------------------------------------
--
-- Lo que necesita la Edge Function para contestar `initialize` y `tools/list`:
-- de qué organización es el token y qué ámbitos tiene **que de verdad sirvan**.
-- Un ámbito concedido con su interruptor apagado no sirve para nada, y
-- anunciar la herramienta haría que el agente la intente y choque. Aquí se
-- cruzan las dos cosas una vez.
--
-- No toca `last_used_at`: conectarse no es usar. Así «último uso» sigue
-- significando «llamó a una herramienta», que es lo que se quiere saber.

create or replace function mcp_ambitos(p_hash text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $fn$
declare
  v_tok record;
  v_set record;
begin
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

  if v_tok.revoked_at is not null then
    return jsonb_build_object('ok', false, 'error', 'token_revocado',
      'mensaje', 'Esa llave fue revocada el ' || to_char(v_tok.revoked_at, 'DD/MM/YYYY') || '.');
  end if;

  if v_tok.expires_at <= now() then
    return jsonb_build_object('ok', false, 'error', 'token_caducado',
      'mensaje', 'Esa llave caducó el ' || to_char(v_tok.expires_at, 'DD/MM/YYYY') || '.');
  end if;

  perform set_config('request.jwt.claim.sub', v_tok.created_by::text, true);

  if v_tok.organization_id not in (select app.current_orgs()) then
    return jsonb_build_object('ok', false, 'error', 'token_sin_dueno',
      'mensaje', 'Quien creó esta llave ya no es miembro activo de la organización.');
  end if;

  select s.* into v_set from mcp_settings s where s.organization_id = v_tok.organization_id;

  return jsonb_build_object(
    'ok', true,
    'organizacion', (select o.name from organizations o where o.id = v_tok.organization_id),
    'nombre', v_tok.name,
    'prefijo', v_tok.prefix,
    'caduca', v_tok.expires_at,
    'ambitos', (
      select coalesce(jsonb_agg(a::text order by a::text), '[]'::jsonb)
        from unnest(v_tok.scopes) as a
       where case a
               when 'escribir'::api_scope      then coalesce(v_set.escritura_habilitada, false)
               when 'enviar_correo'::api_scope then coalesce(v_set.correo_habilitado, false)
               else true
             end));
end $fn$;

comment on function mcp_ambitos(text) is
  'Para el saludo del punto MCP: la organización del token y los ámbitos que de verdad sirven, cruzados con los interruptores (F5-7).';

revoke all on function mcp_ambitos(text) from public, anon, authenticated;
grant execute on function mcp_ambitos(text) to service_role;

revoke all on function app.mcp_ambito(text) from public, anon, authenticated;
revoke all on function app.mcp_apuntar(uuid, uuid, text, jsonb, text, text) from public, anon, authenticated;
revoke all on function app.mcp_uuid(jsonb, text, boolean) from public, anon, authenticated;
revoke all on function app.mcp_texto(jsonb, text, boolean) from public, anon, authenticated;
revoke all on function app.mcp_importe(jsonb, text, boolean) from public, anon, authenticated;
revoke all on function app.mcp_fecha(jsonb, text) from public, anon, authenticated;
revoke all on function app.mcp_de_la_org(uuid, text, uuid) from public, anon, authenticated;
revoke all on function app.mcp_empresa(uuid, jsonb) from public, anon, authenticated;
revoke all on function app.mcp_cuanto_tengo(uuid, jsonb) from public, anon, authenticated;
revoke all on function app.mcp_cuanto_me_deben(uuid, jsonb) from public, anon, authenticated;
revoke all on function app.mcp_cuanto_debo(uuid, jsonb) from public, anon, authenticated;
revoke all on function app.mcp_me_alcanza(uuid, jsonb) from public, anon, authenticated;
revoke all on function app.mcp_como_voy(uuid, jsonb) from public, anon, authenticated;
revoke all on function app.mcp_cuanto_deja_cada_trabajo(uuid, jsonb) from public, anon, authenticated;
revoke all on function app.mcp_buscar_cliente(uuid, jsonb) from public, anon, authenticated;
revoke all on function app.mcp_anotar_movimiento(uuid, jsonb) from public, anon, authenticated;
revoke all on function app.mcp_anotar_compra(uuid, jsonb) from public, anon, authenticated;
revoke all on function app.mcp_registrar_cobro(uuid, jsonb) from public, anon, authenticated;
revoke all on function app.mcp_escribirle_al_cliente(uuid, uuid, jsonb) from public, anon, authenticated;
revoke all on function app.mcp_correo_resultado(uuid, jsonb) from public, anon, authenticated;
revoke all on function app.audit_api_token() from public, anon, authenticated;
