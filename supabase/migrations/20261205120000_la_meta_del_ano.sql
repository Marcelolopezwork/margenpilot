-- ---------------------------------------------------------------------------
-- Margen Pilot · F5-6 · La meta del año sale de las metas de cada mes
-- ---------------------------------------------------------------------------
--
-- «Cómo voy» sabía decir cuánto entró y cuánto salió, pero no contra qué.
-- Un mes de S/ 9,600 no es bueno ni malo: es bueno si te propusiste 8,000 y
-- malo si te propusiste 12,000, y esa cifra solo la tiene el dueño en la
-- cabeza. Esto la saca de ahí y la pone al lado de la real.
--
-- La meta anual NO se guarda. Se calcula sumando las mensuales, que es como
-- la describió Marcelo y además es lo correcto: una meta anual escrita aparte
-- se desincroniza de sus doce partes el primer mes que alguien corrige una, y
-- entonces hay dos cifras que dicen cosas distintas y ninguna manda.
--
-- Un mes sin meta no es un mes con meta cero. No existe fila, y la suma anual
-- es la suma de lo que de verdad te propusiste. Si rellenáramos con ceros, un
-- año donde solo pusiste metas de enero a marzo diría que tu meta anual es la
-- de esos tres meses «de doce», y el porcentaje de avance saldría inflado.

create table revenue_targets (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations (id) on delete cascade,
  legal_entity_id uuid not null,

  anio            smallint not null check (anio between 2000 and 2100),
  mes             smallint not null check (mes between 1 and 12),

  -- Siempre positiva: una meta de cero es no tener meta, y eso se dice
  -- borrando la fila, no escribiendo un cero que luego hay que interpretar.
  amount          numeric(18, 2) not null check (amount > 0),

  -- La moneda NO la elige quien escribe: sale de la empresa. Si se pudiera
  -- elegir, alguien pondría una meta en dólares a una empresa que factura en
  -- soles y la línea de meta quedaría flotando sobre un gráfico de otra
  -- escala —el error de gráfico más caro que hay, porque no se ve—.
  currency_code   char(3) not null references currencies (code),

  created_by      uuid not null default auth.uid(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),

  -- Una sola meta por empresa y mes. Dos serían dos respuestas a la misma
  -- pregunta.
  unique (legal_entity_id, anio, mes),

  foreign key (legal_entity_id, organization_id)
    references legal_entities (id, organization_id) on delete cascade
);

create index revenue_targets_del_anio_idx
  on revenue_targets (organization_id, legal_entity_id, anio);

create trigger revenue_targets_touch before update on revenue_targets
  for each row execute function app.touch_updated_at();
create trigger revenue_targets_audit
  after insert or update or delete on revenue_targets
  for each row execute function app.audit_changes();

-- ---------------------------------------------------------------------------
-- Quién la ve
-- ---------------------------------------------------------------------------
--
-- La misma puerta que el resto del dinero. Un rol comercial ve sus
-- cotizaciones y su pipeline; la meta de facturación de la empresa, no.

grant select on revenue_targets to authenticated;

alter table revenue_targets enable row level security;
alter table revenue_targets force  row level security;

create policy revenue_targets_select on revenue_targets for select
  using (organization_id in (select app.current_orgs())
         and app.can_write_money(organization_id));

-- ---------------------------------------------------------------------------
-- La puerta · guardar el año entero de una vez
-- ---------------------------------------------------------------------------
--
-- Una sola llamada y no doce. La pantalla enseña los doce meses juntos y se
-- guarda con un botón: si fueran doce llamadas, un fallo en la séptima
-- dejaría medio año guardado y medio no, y nadie sabría cuál.
--
-- Reemplaza el año completo. Lo que no venga en `p_metas` se borra, que es lo
-- que significa haber dejado un mes en blanco en la pantalla.

create or replace function guardar_metas(
  p_entity uuid,
  p_anio   int,
  p_metas  jsonb
) returns setof revenue_targets
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_org      uuid;
  v_moneda   char(3);
  v_dec      int;
  v_meses    int[];
begin
  select e.organization_id, e.default_currency_code
    into v_org, v_moneda
    from legal_entities e
   where e.id = p_entity;

  if v_org is null then
    raise exception 'entidad_no_encontrada: esa empresa no existe';
  end if;

  if not app.can_write_money(v_org) then
    raise exception 'sin_permiso: tu rol no escribe dinero en esta organización';
  end if;

  if p_anio is null or p_anio < 2000 or p_anio > 2100 then
    raise exception 'anio_invalido: el año tiene que estar entre 2000 y 2100';
  end if;

  if jsonb_typeof(coalesce(p_metas, '[]'::jsonb)) <> 'array' then
    raise exception 'metas_invalidas: se esperaba una lista de meses';
  end if;

  -- Los decimales salen de la moneda y nunca de una constante (R-4.4).
  select c.minor_units into v_dec from currencies c where c.code = v_moneda;

  -- Que no venga el mismo mes dos veces: la restricción única lo pararía, pero
  -- con un error de base de datos que no dice nada. Mejor decirlo aquí.
  select array_agg((m ->> 'mes')::int)
    into v_meses
    from jsonb_array_elements(coalesce(p_metas, '[]'::jsonb)) as m;

  if v_meses is not null
     and array_length(v_meses, 1) <> (select count(distinct x) from unnest(v_meses) as x) then
    raise exception 'mes_repetido: un mes no puede tener dos metas';
  end if;

  -- Fuera lo que ya no está. Primero el borrado y luego el alta, para que
  -- cambiar la meta de un mes por la de otro no choque con la clave única.
  delete from revenue_targets t
   where t.legal_entity_id = p_entity
     and t.anio = p_anio
     and (v_meses is null or not (t.mes = any (v_meses)));

  insert into revenue_targets (organization_id, legal_entity_id, anio, mes, amount, currency_code)
  select v_org,
         p_entity,
         p_anio,
         (m ->> 'mes')::int,
         round((m ->> 'importe')::numeric, v_dec),
         v_moneda
    from jsonb_array_elements(coalesce(p_metas, '[]'::jsonb)) as m
   where coalesce((m ->> 'importe')::numeric, 0) > 0
  on conflict (legal_entity_id, anio, mes) do update
    set amount        = excluded.amount,
        currency_code = excluded.currency_code;

  return query
    select * from revenue_targets t
     where t.legal_entity_id = p_entity and t.anio = p_anio
     order by t.mes;
end;
$$;

revoke all on function guardar_metas(uuid, int, jsonb) from public;
grant execute on function guardar_metas(uuid, int, jsonb) to authenticated;

comment on table revenue_targets is
  'La meta de facturación de cada mes, por empresa. La meta anual es su suma y no se guarda aparte.';
