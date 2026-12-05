import { useState } from 'react';
import { formatoFecha } from '../../lib/format';
import { format, type Money } from '../../lib/money';
import type { SemanaDeCaja } from '../finanzas/proyeccion';
import { escalaConCero } from './resultado';

/**
 * El saldo que queda cada semana, trece semanas hacia delante.
 *
 * Lo que se dibuja no es lo que entra ni lo que sale: es **el saldo con el
 * que cierras cada semana**, que es la única cifra que contesta la pregunta
 * de verdad —«¿llego?»—. Entrada y salida están en la tabla de abajo.
 *
 * Cuatro decisiones:
 *
 *  1. **Tiene eje y rejilla.** Sin ellos, la altura de una barra no se podía
 *     traducir a una cifra: había que pasar el ratón por encima, una por una,
 *     para saber con cuánto cerrabas. El tope y el piso los redondea
 *     `escalaConCero` a cifras que alguien diría en voz alta.
 *  2. **Hay una línea de cero y se cruza.** Un saldo negativo no es una barra
 *     corta: es estar en rojo, y se dibuja al otro lado de la línea. Lo que
 *     cambia de color es el signo, no la serie. La línea del cero va más
 *     marcada que las demás, porque es la única que significa algo.
 *  3. **Una sola escala para los dos lados.** El mismo paso arriba y abajo. Si
 *     cada mitad eligiera el suyo, un bache de cien soles se dibujaría tan
 *     hondo como un pico de diez mil y las líneas de rejilla no se
 *     encontrarían en el cero.
 *  4. **Solo se etiqueta la semana en que cruzas a rojo.** Es la que hay que
 *     leer; las demás se consultan pasando por encima o en la tabla.
 *
 * No lleva tabla propia: va justo encima de la tabla de semanas de Inicio, y
 * dos tablas iguales seguidas son ruido.
 */

const ALTO = 'h-48 sm:h-56';
const COLUMNA = 'w-12 shrink-0';
const HUECO = 'gap-1.5';
const EJE = 'w-[4.75rem] sm:w-[5.5rem]';

export default function Semanas({
  semanas,
  saldos,
}: {
  semanas: readonly SemanaDeCaja[];
  /** El saldo al cierre de cada semana, en el mismo orden. */
  saldos: readonly Money[];
}) {
  const [encima, setEncima] = useState<number | null>(null);

  const cuantas = Math.min(semanas.length, saldos.length);
  if (cuantas < 2) return null;

  const moneda = semanas[0]!.entra.currency;
  const valores = saldos.slice(0, cuantas).map((s) => s.minor);
  const techo = valores.reduce((a, b) => (b > a ? b : a), 0n);
  const suelo = valores.reduce((a, b) => (b < a ? b : a), 0n);
  if (techo - suelo <= 0n) return null;

  const escala = escalaConCero({ minor: techo, currency: moneda }, { minor: suelo, currency: moneda });
  const arriba = escala.porcentajeArriba;
  const abajo = 100 - arriba;
  const ultima = escala.marcas.length - 1;

  /** Qué parte de su mitad ocupa un saldo. Píxeles, no dinero. */
  const parte = (v: bigint, tope: bigint): number => {
    const t = tope < 0n ? -tope : tope;
    if (t === 0n) return 0;
    const abs = v < 0n ? -v : v;
    return Math.max(1, Math.min(100, (Number(abs) / Number(t)) * 100));
  };

  const primeraEnRojo = valores.findIndex((v) => v < 0n);
  const detalle = encima === null ? null : semanas[encima];
  const saldoDetalle = encima === null ? null : saldos[encima];

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted">Saldo al cierre de cada semana · {moneda}</p>

      <div className="flex gap-2">
        {/*
          Las cifras del eje van fuera de la caja que se desplaza: con trece
          semanas las barras se van hacia la derecha, y una escala que se va
          con ellas deja de poder leerse justo cuando hace falta.
        */}
        <div className={`${EJE} shrink-0`}>
          <div className={`relative ${ALTO}`}>
            {escala.marcas.map((m, i) => (
              <span
                key={String(m.minor)}
                style={{ top: `${(i / ultima) * 100}%` }}
                className={`absolute right-0 -translate-y-1/2 whitespace-nowrap text-xs tabular-nums ${
                  m.minor === 0n ? 'text-muted' : 'text-subtle'
                }`}
              >
                {format(m, { sinDecimales: escala.enteras })}
              </span>
            ))}
          </div>
        </div>

        <div className="-mx-1 min-w-0 flex-1 overflow-x-auto px-1">
          <div className="min-w-max">
            <div className={`relative ${ALTO}`}>
              {/*
                La rejilla, por detrás de las barras. La del cero va con el
                color de un borde de control y no con el de una línea
                decorativa: es la única que cambia el significado de lo que
                tiene encima y debajo.
              */}
              {escala.marcas.map((m, i) => (
                <div
                  key={String(m.minor)}
                  aria-hidden="true"
                  style={{ top: `${(i / ultima) * 100}%` }}
                  className={`pointer-events-none absolute inset-x-0 border-t ${
                    m.minor === 0n ? 'border-border' : 'border-linea'
                  }`}
                />
              ))}

              <ul className={`relative flex ${HUECO} h-full`} role="list">
                {semanas.slice(0, cuantas).map((s, i) => {
                  const saldo = saldos[i]!;
                  const rojo = saldo.minor < 0n;
                  const activo = encima === i;
                  return (
                    <li key={s.desde} className={`relative ${COLUMNA} h-full`}>
                      <button
                        type="button"
                        onMouseEnter={() => setEncima(i)}
                        onMouseLeave={() => setEncima(null)}
                        onFocus={() => setEncima(i)}
                        onBlur={() => setEncima(null)}
                        aria-label={`Semana del ${formatoFecha(s.desde)}: entra ${format(
                          s.entra,
                        )}, sale ${format(s.sale)}, cierras con ${format(saldo)}${
                          i === primeraEnRojo ? '. Es la primera semana en rojo' : ''
                        }`}
                        className={`flex h-full w-full flex-col rounded-control ${
                          activo ? 'bg-surface-2' : ''
                        }`}
                      >
                        {/* Arriba del cero: la barra crece hacia arriba. */}
                        <span
                          style={{ height: `${arriba}%` }}
                          className="flex w-full items-end justify-center"
                        >
                          {!rojo && (
                            <span
                              aria-hidden="true"
                              style={{ height: `${parte(saldo.minor, escala.tope.minor)}%` }}
                              className="w-7 max-w-[28px] rounded-t bg-serie-entra"
                            />
                          )}
                        </span>
                        {/* Debajo: crece hacia abajo desde la misma línea. */}
                        <span
                          style={{ height: `${abajo}%` }}
                          className="flex w-full items-start justify-center"
                        >
                          {rojo && (
                            <span
                              aria-hidden="true"
                              style={{ height: `${parte(saldo.minor, escala.piso.minor)}%` }}
                              className="w-7 max-w-[28px] rounded-b bg-serie-sale"
                            />
                          )}
                        </span>
                      </button>

                      {activo && (
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute left-1/2 top-1 z-10 -translate-x-1/2 whitespace-nowrap rounded-control border border-linea bg-surface px-2 py-1 text-xs shadow-sm [li:first-child>&]:left-0 [li:first-child>&]:translate-x-0 [li:last-child>&]:left-auto [li:last-child>&]:right-0 [li:last-child>&]:translate-x-0"
                        >
                          <span className="font-medium">{formatoFecha(s.desde)}</span>
                          <span
                            className={`mt-0.5 block tabular-nums ${
                              rojo ? 'text-negative' : 'text-muted'
                            }`}
                          >
                            {format(saldo)}
                          </span>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Los lunes, fuera de la caja del gráfico, con el mismo ancho y el
                mismo hueco para que caigan bajo su columna. */}
            <ul aria-hidden="true" className={`flex ${HUECO} pt-1`}>
              {semanas.slice(0, cuantas).map((s) => (
                <li
                  key={s.desde}
                  className={`${COLUMNA} whitespace-nowrap text-center text-xs text-subtle`}
                >
                  {s.desde.slice(8, 10)}/{s.desde.slice(5, 7)}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <p role="status" className="min-h-5 text-sm">
        {detalle && saldoDetalle ? (
          <>
            <span className="font-medium">Semana del {formatoFecha(detalle.desde)}</span>
            <span className="text-muted">
              {' · entra '}
              {format(detalle.entra)}
              {' · sale '}
              {format(detalle.sale)}
              {' · cierras con '}
            </span>
            <span className={saldoDetalle.minor < 0n ? 'text-negative' : 'text-positive'}>
              {format(saldoDetalle)}
            </span>
          </>
        ) : (
          <span className="text-subtle">
            Pasa por encima de una semana, o recórrelas con el tabulador, para ver sus cifras.
          </span>
        )}
      </p>
    </div>
  );
}
