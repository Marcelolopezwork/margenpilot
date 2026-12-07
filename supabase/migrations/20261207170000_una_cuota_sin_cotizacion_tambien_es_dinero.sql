-- F5-10c · Una cuota sin cotización también es dinero
--
-- El radar de la migración de hace una hora traía las cuotas por facturar con
-- un `join quotes`, porque un cronograma nace al aprobar una cotización. Y es
-- verdad que nace así casi siempre; pero no siempre. En «Lo que viene» se
-- pueden anotar cuotas a mano, sin cotización detrás —«adelanto que nos pasa
-- Nova», «cámara pactada para enero»—, y esas tienen `quote_id` nulo.
--
-- Con un `join` interno esas filas no salían. No daba error: daba una lista
-- más corta. El radar decía «ninguna cuota por facturar» mientras había una a
-- diez días, y nadie lo habría notado hasta que pasara la fecha.
--
-- Salió en la prueba contra los datos de verdad, y solo porque los números no
-- cuadraban con los que se veían en la pantalla. De ahí el cambio: `left
-- join`, y lo que no tiene cotización se enseña igual, dicho con esas
-- palabras. Una lista a la que le falta algo es peor que una lista que avisa
-- de que ese algo no tiene cotización.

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

    -- `left join` y no `join`: una cuota anotada a mano en «Lo que viene» no
    -- tiene cotización, y con un join interno desaparecía de esta lista.
    'cuotas_por_facturar', coalesce((
      select jsonb_agg(jsonb_build_object(
               'cuota_id',   p.id,
               'concepto',   p.label,
               'importe',    p.amount::text,
               'moneda',     p.currency_code,
               'vence',      p.due_date,
               'en_dias',    p.due_date - current_date,
               'cotizacion', coalesce(q.number, '— anotada a mano, sin cotización'),
               'cliente',    coalesce(c.name, '— sin cliente'))
             order by p.due_date)
        from payment_schedule_items p
        left join quotes q  on q.id = p.quote_id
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
