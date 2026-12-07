-- F5-10b · La dirección de la app se edita donde se lee
--
-- La migración anterior puso `url_publica` en `mcp_settings` y la sembró con
-- el dominio del despliegue, y hasta aquí todo funciona. Lo que no funcionaba
-- es el mensaje de error: cuando una organización no la tiene puesta, la
-- herramienta dice «se pone en Ajustes → Agentes», y en Ajustes → Agentes no
-- había dónde ponerla. Un mensaje de error que manda a un sitio que no existe
-- es peor que no decir nada, porque gasta el tiempo de quien lo lee buscando.
--
-- `guardar_ajustes_mcp` crece en un parámetro. Hay que tirar la versión vieja
-- y no solo reemplazarla: añadir un parámetro crea otra firma, las dos
-- quedarían vivas y PostgREST tendría dos funciones candidatas para la misma
-- llamada. Eso no falla al desplegar: falla la primera vez que alguien guarda.

drop function if exists guardar_ajustes_mcp(uuid, boolean, boolean, int, text, text);

create or replace function guardar_ajustes_mcp(
  p_org              uuid,
  p_escritura        boolean default false,
  p_correo           boolean default false,
  p_correos_por_dia  int default 20,
  p_remitente        text default null,
  p_remitente_nombre text default null,
  p_url_publica      text default null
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

  -- La barra final se quita aquí y no se le pide a nadie: el enlace se arma
  -- pegando «/p/…» detrás, y un dominio con barra daría una dirección con dos.
  if btrim(coalesce(p_url_publica, '')) <> ''
     and regexp_replace(btrim(p_url_publica), '/+$', '') !~ '^https://[^/[:space:]]+$' then
    raise exception
      'direccion_invalida: la dirección de la app tiene que empezar por https:// y ser solo el dominio, sin ruta. Por ejemplo https://crm.tudominio.com';
  end if;

  insert into mcp_settings (
    organization_id, escritura_habilitada, correo_habilitado, correos_por_dia,
    remitente, remitente_nombre, url_publica)
  values (
    p_org, coalesce(p_escritura, false), coalesce(p_correo, false),
    coalesce(p_correos_por_dia, 20),
    nullif(btrim(coalesce(p_remitente, '')), ''),
    nullif(btrim(coalesce(p_remitente_nombre, '')), ''),
    nullif(regexp_replace(btrim(coalesce(p_url_publica, '')), '/+$', ''), ''))
  on conflict (organization_id) do update
     set escritura_habilitada = coalesce(excluded.escritura_habilitada, false),
         correo_habilitado    = coalesce(excluded.correo_habilitado, false),
         correos_por_dia      = excluded.correos_por_dia,
         remitente            = coalesce(excluded.remitente, mcp_settings.remitente),
         remitente_nombre     = coalesce(excluded.remitente_nombre, mcp_settings.remitente_nombre),
         url_publica          = coalesce(excluded.url_publica, mcp_settings.url_publica),
         updated_by           = auth.uid();

  return query select * from mcp_settings where mcp_settings.organization_id = p_org;
end $fn$;

comment on function guardar_ajustes_mcp(uuid, boolean, boolean, int, text, text, text) is
  'Los interruptores del acceso por MCP: escritura, correo, tope diario, remitente y la dirección pública de la app (F5-7, F5-10).';

revoke all on function guardar_ajustes_mcp(uuid, boolean, boolean, int, text, text, text) from public, anon;
grant execute on function guardar_ajustes_mcp(uuid, boolean, boolean, int, text, text, text) to authenticated;
