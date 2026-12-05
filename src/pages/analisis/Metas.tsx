import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { puedeEscribirDinero, useOrg, useOrgElegida } from '../../app/org-context';
import { useHechosDelPeriodo } from '../../app/consultas';
import { mensajeDeError } from '../../lib/errors';
import { currencyOf, format, fromRow } from '../../lib/money';
import type { CurrencyCode, Money } from '../../lib/money';
import { requireSupabase } from '../../lib/supabase';
import { Aviso, Boton, Cargando, Selector, Tarjeta, Vacio } from '../../components/ui';
import { Seccion } from '../../components/piezas';
import { useRecargar } from '../../components/recargar';
import { seriePorMes } from './resultado';
import { avanceDelAnio, nombreDelMes } from './meta';
import type { MetaDelMes } from './meta';

/**
 * Las metas de facturación: qué me propuse cada mes, y cómo voy.
 *
 * Es la pantalla que le faltaba a «Cómo voy». Sabía decir cuánto entró y
 * cuánto salió, pero no contra qué: un mes de S/ 9,600 no es bueno ni malo,
 * es bueno si te propusiste 8,000 y malo si te propusiste 12,000, y esa cifra
 * solo la tenía el dueño en la cabeza.
 *
 * Dos cosas que la pantalla dice en voz alta porque si no se malinterpretan:
 *
 *  · **La meta anual no se escribe, se suma.** Doce casillas y un total
 *    debajo. Si se pudiera escribir aparte, el día que corrijas la de marzo
 *    tendrías dos cifras distintas y ninguna mandando.
 *  · **Se compara contra lo que ENTRÓ, no contra lo que emitiste.** Casi
 *    todo el mundo entiende «meta de facturación» como lo facturado, así que
 *    callarlo sería dejar que cada uno lea el número como quiera.
 *
 * La meta es de una empresa, no del grupo: cada una lleva su moneda y su
 * contabilidad aparte (ADR-16), y una meta en dólares sobre un gráfico en
 * soles sería una línea flotando sobre otra escala.
 */

const AHORA = new Date();

export default function Metas() {
  const { organizacion, entidad } = useOrgElegida();
  const { entidades, elegirEntidad } = useOrg();
  const recargar = useRecargar(['metas']);
  const conDinero = puedeEscribirDinero(organizacion.rol);

  const [anio, setAnio] = useState(AHORA.getFullYear());
  const [borrador, setBorrador] = useState<Record<number, string>>({});
  const [tocado, setTocado] = useState(false);
  const [exito, setExito] = useState<string | null>(null);

  const guardadas = useQuery({
    queryKey: ['metas', organizacion.id, entidad?.id ?? null, anio],
    enabled: conDinero && Boolean(entidad),
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('revenue_targets')
        .select('mes, amount, currency_code')
        .eq('legal_entity_id', entidad!.id)
        .eq('anio', anio)
        .order('mes');
      if (error) throw error;
      return data;
    },
  });

  // Lo que de verdad entró, del 1 de enero al 31 de diciembre de ese año. Son
  // los mismos hechos económicos que dibujan la gráfica de «El mes», así que
  // la cifra que se compara es exactamente la que ya se ve ahí.
  const hechos = useHechosDelPeriodo({
    orgId: organizacion.id,
    entidadId: entidad?.id ?? null,
    desde: `${anio}-01-01`,
    hasta: `${anio}-12-31`,
    habilitada: conDinero && Boolean(entidad),
  });

  // Al cambiar de año o de empresa, el borrador se rellena con lo guardado.
  // Si no, quedarían en pantalla las cifras del año anterior y un botón de
  // guardar que las escribiría encima del nuevo.
  useEffect(() => {
    if (!guardadas.data) return;
    const siguiente: Record<number, string> = {};
    for (const m of guardadas.data) siguiente[m.mes] = String(m.amount);
    setBorrador(siguiente);
    setTocado(false);
  }, [guardadas.data]);

  const moneda: CurrencyCode | null = (() => {
    if (!entidad) return null;
    try {
      return currencyOf(entidad.default_currency_code);
    } catch {
      return null;
    }
  })();

  const metasDelBorrador: MetaDelMes[] = useMemo(() => {
    if (!moneda) return [];
    const salida: MetaDelMes[] = [];
    for (let n = 1; n <= 12; n += 1) {
      const texto = (borrador[n] ?? '').trim().replace(',', '.');
      if (!texto) continue;
      const valor = Number(texto);
      if (!Number.isFinite(valor) || valor <= 0) continue;
      salida.push({ mes: n, importe: fromRow(valor, moneda) });
    }
    return salida;
  }, [borrador, moneda]);

  const guardar = useMutation({
    mutationFn: async () => {
      const { error } = await requireSupabase().rpc('guardar_metas', {
        p_entity: entidad!.id,
        p_anio: anio,
        p_metas: metasDelBorrador.map((m) => ({
          mes: m.mes,
          importe: (Number(m.importe.minor) / 100).toFixed(2),
        })),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setExito(`Metas de ${anio} guardadas.`);
      setTocado(false);
      recargar();
    },
  });

  if (!conDinero) {
    return (
      <Seccion
        titulo="Mis metas"
        regla="Lo que te propusiste facturar cada mes, y cuánto llevas contra eso."
      >
        <Vacio
          titulo="Esto lo ve quien lleva el dinero"
          explicacion="Tu rol en esta organización es comercial. La meta de facturación de la empresa no te la enseña la base de datos."
          siguiente="El margen de cada cotización sí es tuyo: está en Ventas, al abrirla."
        />
      </Seccion>
    );
  }

  // Sin empresa elegida no hay meta posible: la meta vive en una empresa y se
  // escribe en su moneda. «Todas las empresas» no es una respuesta aquí.
  if (!entidad || !moneda) {
    return (
      <Seccion
        titulo="Mis metas"
        regla="Lo que te propusiste facturar cada mes, y cuánto llevas contra eso."
      >
        <Tarjeta className="p-5 sm:p-6">
          <h2 className="font-medium">¿De qué empresa?</h2>
          <p className="mt-2 max-w-prose text-muted">
            Cada empresa lleva su contabilidad y su moneda aparte, así que la meta es de una
            empresa concreta y no del grupo.
          </p>
          <div className="mt-4 max-w-sm">
            <Selector
              etiqueta="Empresa"
              value=""
              onChange={(e) => elegirEntidad(e.target.value || null)}
            >
              <option value="">Elige una empresa</option>
              {entidades.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.legal_name}
                </option>
              ))}
            </Selector>
          </div>
        </Tarjeta>
      </Seccion>
    );
  }

  const serie = seriePorMes(hechos.data?.hechos ?? [], `${anio}-01-01`, `${anio}-12-31`).find(
    (s) => s.moneda === moneda,
  );
  const avance = avanceDelAnio(moneda, anio, metasDelBorrador, serie?.meses ?? []);

  const anios = [AHORA.getFullYear() - 1, AHORA.getFullYear(), AHORA.getFullYear() + 1];

  return (
    <Seccion
      titulo="Mis metas"
      regla="Lo que te propusiste facturar cada mes, y cuánto llevas contra eso. La meta del año no se escribe: es la suma de las doce de abajo."
    >
      {exito && <Aviso tipo="exito">{exito}</Aviso>}
      {guardar.error && <Aviso tipo="error">{mensajeDeError(guardar.error)}</Aviso>}

      <div className="max-w-xs">
        <Selector etiqueta="Año" value={String(anio)} onChange={(e) => setAnio(Number(e.target.value))}>
          {anios.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </Selector>
      </div>

      {(guardadas.isPending || hechos.isPending) && <Cargando que="tus metas" />}

      {/* ------------------------------------------------------- cómo vamos */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Resumen titulo="Meta del año" cifra={avance.meta} pie={pieDeMeta(avance.mesesConMeta)} />
        <Resumen
          titulo="Lo que ha entrado"
          cifra={avance.real}
          pie={
            avance.porcentaje === null
              ? 'Pon al menos una meta para poder compararlo.'
              : `${avance.porcentaje} % de la meta`
          }
        />
        <Resumen
          titulo={avance.falta.minor > 0n ? 'Te falta' : 'Te has pasado'}
          cifra={avance.falta.minor > 0n ? avance.falta : avance.sobra}
          pie={
            avance.mesesConMeta === 0
              ? '—'
              : avance.falta.minor > 0n
                ? 'Para llegar a la meta de los meses que te pusiste.'
                : 'Por encima de lo que te propusiste.'
          }
        />
        <Resumen
          titulo="Meses cumplidos"
          texto={`${avance.mesesCumplidos} de ${avance.mesesConMeta}`}
          pie="Meses en que lo que entró llegó a la meta."
        />
      </section>

      {/* ----------------------------------------------- las doce casillas */}
      <Tarjeta className="p-5 sm:p-6">
        <h2 className="font-medium">Las doce metas de {anio}</h2>
        <p className="mt-1 max-w-prose text-muted">
          Deja en blanco el mes al que no quieras ponerle meta. Un mes en blanco no es un mes con
          meta cero: no cuenta ni en la suma ni en el porcentaje, para que el avance no salga
          inflado.
        </p>

        <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {avance.meses.map((m) => (
            <li key={m.mes}>
              <label htmlFor={`meta-${m.mes}`} className="mb-1 block capitalize text-muted">
                {nombreDelMes(m.mes)}
              </label>
              <input
                id={`meta-${m.mes}`}
                inputMode="decimal"
                value={borrador[m.mes] ?? ''}
                placeholder="—"
                onChange={(e) => {
                  setBorrador((b) => ({ ...b, [m.mes]: e.target.value }));
                  setTocado(true);
                  setExito(null);
                }}
                className="num min-h-11 w-full rounded-control border border-border bg-surface px-3 text-right text-text"
              />
              <p className="mt-1 text-sm text-muted">
                Entró <span className="num">{format(m.real)}</span>
                {m.porcentaje !== null && (
                  <span className={m.porcentaje >= 100 ? 'text-positive' : 'text-muted'}>
                    {' · '}
                    {m.porcentaje} %
                  </span>
                )}
              </p>
            </li>
          ))}
        </ul>

        <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-linea pt-4">
          <Boton
            variante="primario"
            onClick={() => guardar.mutate()}
            disabled={!tocado || guardar.isPending}
          >
            {guardar.isPending ? 'Guardando…' : 'Guardar las metas'}
          </Boton>
          <p className="text-muted">
            Suman <span className="num font-medium text-text">{format(avance.meta)}</span> en el año
            {tocado && <span className="text-warning"> · sin guardar</span>}
          </p>
        </div>
      </Tarjeta>

      <p className="max-w-prose text-muted">
        La comparación es contra <strong>lo que entró de verdad</strong> a tus cuentas, no contra lo
        que emitiste. Es la misma cifra que dibuja la gráfica de «El mes», y por eso las dos se
        pueden mirar juntas. Una factura emitida y todavía no cobrada está en «lo que te deben», no
        aquí.
      </p>
    </Seccion>
  );
}

function pieDeMeta(mesesConMeta: number): string {
  if (mesesConMeta === 0) return 'Todavía no te has puesto ninguna.';
  if (mesesConMeta === 12) return 'Suma de los doce meses.';
  return `Suma de los ${mesesConMeta} meses a los que les pusiste meta.`;
}

function Resumen({
  titulo,
  cifra,
  texto,
  pie,
}: {
  titulo: string;
  cifra?: Money | undefined;
  texto?: string | undefined;
  pie: string;
}) {
  return (
    <Tarjeta className="p-5">
      <h2 className="text-sm uppercase tracking-widest text-muted">{titulo}</h2>
      <p className="cifra mt-1 text-3xl font-semibold">{cifra ? format(cifra) : texto}</p>
      <p className="mt-1 text-sm text-muted">{pie}</p>
    </Tarjeta>
  );
}
