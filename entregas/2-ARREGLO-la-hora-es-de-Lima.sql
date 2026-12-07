-- =====================================================================
--  La base vive en UTC y por eso fecha mal
-- =====================================================================
--
--  Síntoma: un movimiento anotado a las 7:44 p.m. del 6 de diciembre
--  quedó con fecha 7 de diciembre.
--
--  Causa: la zona horaria de la base es UTC. A las 7 p.m. de Lima en
--  Londres ya es medianoche del día siguiente, así que `current_date`
--  —que es lo que usa la base cuando nadie le pasa una fecha— devuelve
--  mañana. Cinco horas cada día en que todo lo que no trae fecha
--  explícita se fecha mal.
--
--  Esto NO es solo del MCP. `current_date` aparece 37 veces en la base:
--  8 en la entrada de los agentes y 29 en el resto. Decide, entre otras
--  cosas, en qué tramo de antigüedad cae una deuda, si una factura está
--  vencida, y qué mes abarca «el mes» cuando no se le dan fechas.
--
--  El más delicado de todos: si una factura está vencida es lo que
--  autoriza a mandar el aviso `factura_vencida`. Un día de error ahí es
--  un reclamo a quien todavía está en plazo.
--
--  Arreglo: una línea. La base pasa a vivir en la hora de Lima y las 37
--  quedan bien de una vez, sin tocar una sola función.
--
--  Lo que NO cambia: las marcas de tiempo ya guardadas. Un `timestamptz`
--  guarda un instante absoluto, no un texto; lo único que cambia es en
--  qué hora se lee y qué día contesta `current_date`. Nada que esté
--  guardado se mueve.
--
--  Si algún día vendes esto fuera de Perú, la zona tendrá que salir de
--  cada organización, no de la base. Hoy las dos son peruanas.
--
--  Pégalo entero en Supabase → SQL Editor → Run.
-- =====================================================================


-- 1. Cómo está ahora -----------------------------------------------------

select 'ANTES' as cuando,
       current_setting('TimeZone')                  as zona,
       current_date                                 as la_base_cree_que_hoy_es,
       (now() at time zone 'America/Lima')::date    as en_lima_hoy_es;


-- 2. El arreglo ----------------------------------------------------------

alter database postgres set timezone to 'America/Lima';


-- 3. Que de verdad quedó puesto ------------------------------------------
--    Ojo: esto se aplica a las conexiones NUEVAS. La que está corriendo
--    ahora mismo sigue en UTC hasta que se recicle, así que lo de abajo
--    puede seguir diciendo UTC. Es normal: se lee del ajuste guardado,
--    que es lo que importa.

select 'DESPUES' as cuando,
       (select setconfig from pg_db_role_setting s
         join pg_database d on d.oid = s.setdatabase
        where d.datname = 'postgres' and s.setrole = 0) as ajuste_guardado;


-- =====================================================================
--  Y el movimiento que quedó con fecha de mañana
-- =====================================================================
--
--  Ese no se arregla desde aquí, y no hace falta. Está en la aplicación:
--
--    Dinero → Caja → busca «PRUEBA Mateo permisos API» → Anular
--
--  Anular te pide un motivo y deja el movimiento en el libro marcado
--  como anulado. No lo borra, y no debe borrarlo: en finanzas lo que
--  pasó queda, con el aviso de que se deshizo. Esa es la razón de que
--  nadie —ni tú, ni un agente, ni el soporte— tenga permiso de borrado
--  sobre esta tabla.
--
--  Si prefieres solo corregirle la fecha en vez de anularlo, el botón
--  Editar de esa misma fila lo hace.
-- =====================================================================
