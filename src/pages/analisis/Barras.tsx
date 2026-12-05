import { useState } from 'react';
import { format } from '../../lib/money';
import type { Money } from '../../lib/money';
import { alturaDeBarra, escalaDeEje, nombreMes, type SeriePorMes } from './resultado';

/**
 * Mes a mes: qué mes entró más y qué mes entró menos.
 *
 * Las decisiones que gobiernan este gráfico, que son casi todas de lectura y
 * no de dibujo:
 *
 *  1. **Tiene eje y rejilla.** Antes no: la única referencia de escala era una
 *     nota al pie que decía «tope S/11,756», así que una barra a media altura
 *     no se podía traducir a ninguna cifra sin pasar el ratón por encima. Un
 *     gráfico del que no se puede leer una magnitud es un adorno con forma de
 *     datos. El tope lo redondea `escalaDeEje`, que devuelve cifras que
 *     alguien diría en voz alta: 11.756 se convierte en 12.000 de tres en
 *     tres.
 *  2. **Los colores no son el verde y el rojo del resto de la app.** Verde
 *     contra rojo da ΔE 5,2 en deuteranopia: ocho de cada cien hombres verían
 *     dos barras del mismo color pegadas. Este azul contra este ocre dan 22,6.
 *     Para un número suelto el verde sigue bien —viene con su signo y su
 *     texto—, pero dos barras una al lado de otra no tienen signo. Y hay una
 *     segunda razón, propia de este producto: aquí el rojo ya significa
 *     «estás en problemas», la semana en que la caja cruza a cero. Una
 *     pantalla llena de barras rojas que solo son gastos normales alarma sin
 *     que pase nada.
 *  3. **Una sola escala.** Las entradas y las salidas se miden contra el mismo
 *     tope. Dos escalas en el mismo gráfico inventarían una relación que no
 *     está en los datos; es el error de gráfico más repetido que existe.
 *  4. **Ninguna cifra depende del color.** Hay leyenda, el mejor y el peor mes
 *     están etiquetados, cada columna es un botón que dice todo lo suyo al
 *     enfocarlo, debajo hay una frase de estado que lee un lector de pantalla
 *     y más abajo una tabla con los doce meses. El globo que sale al pasar el
 *     ratón es un extra para quien ve y apunta: no sustituye a nada.
 *  5. **No se etiqueta cada barra.** Un número encima de cada columna es ruido
 *     y nadie lo lee. Se marcan dos: el mes de más y el de menos.
 *  6. **Un mes sin nada ocupa su sitio.** Si se saltara, dos meses separados
 *     por un verano muerto aparecerían pegados y la serie mentiría sobre el
 *     ritmo del negocio.
 */

/** Alto de la caja del gráfico. En un teléfono cabe menos, pero no la mitad. */
const ALTO = 'h-48 sm:h-64';
/**
 * El ancho de una columna y el hueco entre columnas, en un solo sitio: la
 * fila de barras, la de «más/menos» y la de los meses son tres listas
 * distintas y tienen que alinearse al píxel. Son tres porque las líneas de
 * rejilla tienen que ser **continuas** de lado a lado: dibujadas columna a
 * columna se cortan en cada hueco y lo que se ve es una línea de puntos.
 */
const COLUMNA = 'w-16 shrink-0';
const HUECO = 'gap-2';
/**
 * Lo que ocupa la columna de cifras del eje. En un teléfono de 375 px cada
 * píxel que se lleva el eje es un píxel menos de gráfico, y los rótulos ya no
 * llevan céntimos: con 76 px cabe «S/ 999,999» y quedan veinte más para las
 * barras.
 */
const EJE = 'w-[4.75rem] sm:w-[5.5rem]';

function Llave({ color, children }: { color: string; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-sm text-muted">
      {/* El color va en el cuadro, nunca en el texto: un ocre claro sobre la
          superficie no se lee, y la identidad la da el cuadro de al lado. */}
      <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-sm ${color}`} />
      {children}
    </span>
  );
}

export default function Barras({
  serie,
  metas,
}: {
  serie: SeriePorMes;
  /**
   * La meta de cada mes, por clave (`2026-03`). Opcional: el gráfico existía
   * antes que las metas y tiene que seguir dibujándose sin ellas.
   */
  metas?: ReadonlyMap<string, Money> | undefined;
}) {
  const [encima, setEncima] = useState<string | null>(null);

  const mesesConAlgo = serie.meses.filter((m) => m.hechos > 0).length;

  // Un solo mes con datos no es una serie: es una cifra, y la cifra ya está
  // arriba. Dibujar una columna sola sería un gráfico de una barra.
  if (mesesConAlgo < 2) {
    return (
      <p className="text-sm text-muted">
        {mesesConAlgo === 0
          ? 'No hay ningún movimiento operativo en este periodo, así que no hay serie que dibujar.'
          : 'Solo hay un mes con movimiento en este periodo. Para ver el ritmo del negocio, elige «los últimos doce meses» arriba.'}
      </p>
    );
  }

  const detalle = serie.meses.find((m) => m.mes === encima);
  let techo = serie.techo;
  if (metas) {
    for (const m of serie.meses) {
      const meta = metas.get(m.mes);
      if (meta && meta.minor > techo.minor) techo = meta;
    }
  }
  const escala = escalaDeEje(techo);
  const ultima = escala.marcas.length - 1;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <Llave color="bg-serie-entra">Entró</Llave>
        <Llave color="bg-serie-sale">Salió</Llave>
        {metas && metas.size > 0 && (
          <span className="inline-flex items-center gap-1.5 text-sm text-muted">
            <span aria-hidden="true" className="w-4 border-t-2 border-dashed border-meta" />
            Tu meta
          </span>
        )}
        <span className="text-sm text-muted">Netos, sin impuesto</span>
      </div>

      <div className="flex gap-2">
        {/*
          Las cifras del eje van fuera de la caja que se desplaza: con doce
          meses las barras se van hacia la derecha, y una escala que se va con
          ellas deja de poder leerse justo cuando hace falta.
        */}
        <div className={`${EJE} shrink-0`}>
          <div className="h-4" />
          <div className={`relative ${ALTO}`}>
            {escala.marcas.map((m, i) => (
              <span
                key={String(m.minor)}
                style={{ top: `${(i / ultima) * 100}%` }}
                className="absolute right-0 -translate-y-1/2 whitespace-nowrap text-xs tabular-nums text-subtle"
              >
                {format(m, { sinDecimales: escala.enteras })}
              </span>
            ))}
          </div>
        </div>

        <div className="-mx-1 min-w-0 flex-1 overflow-x-auto px-1 pb-1">
          <div className="min-w-max">
            {/*
              La etiqueta directa, solo en los dos meses que importan, y con
              una palabra en vez del importe: «S/ 11,756.00» mide noventa
              píxeles y la columna sesenta y cuatro, así que el número se
              saldría de su columna y podría pisar al vecino. El importe está
              en la frase de abajo, en la tabla y al enfocar la columna.
            */}
            <ul aria-hidden="true" className={`flex ${HUECO} h-4`}>
              {serie.meses.map((m) => {
                const esMejor = serie.mejor?.mes === m.mes;
                const esPeor = serie.peor?.mes === m.mes;
                return (
                  <li
                    key={m.mes}
                    className={`${COLUMNA} text-center text-xs font-medium ${
                      esMejor || esPeor ? 'text-text' : 'text-transparent'
                    }`}
                  >
                    {esMejor ? 'más' : esPeor ? 'menos' : '·'}
                  </li>
                );
              })}
            </ul>

            <div className={`relative ${ALTO}`}>
              {/*
                La rejilla, por detrás de las barras y nunca por delante: una
                línea que cruza una barra la parte en dos y lo que se ve son
                dos barras cortas. La de abajo es la línea de base del eje.
              */}
              {escala.marcas.map((m, i) => (
                <div
                  key={String(m.minor)}
                  aria-hidden="true"
                  style={{ top: `${(i / ultima) * 100}%` }}
                  className={`pointer-events-none absolute inset-x-0 border-t ${
                    i === ultima ? 'border-border' : 'border-linea'
                  }`}
                />
              ))}

              <ul className={`relative flex ${HUECO} h-full items-end`} role="list">
                {serie.meses.map((m) => {
                  const activo = encima === m.mes;
                  const esMejor = serie.mejor?.mes === m.mes;
                  const esPeor = serie.peor?.mes === m.mes;
                  const metaDelMes = metas?.get(m.mes);
                  return (
                    <li key={m.mes} className={`relative ${COLUMNA} h-full`}>
                      <button
                        type="button"
                        onMouseEnter={() => setEncima(m.mes)}
                        onMouseLeave={() => setEncima(null)}
                        onFocus={() => setEncima(m.mes)}
                        onBlur={() => setEncima(null)}
                        // Todo lo de la columna, dicho con palabras. Es lo que
                        // lee un lector de pantalla y lo que hace que el
                        // gráfico no dependa del color ni del ratón.
                        aria-label={`${nombreMes(m.mes)}: entró ${format(
                          m.ingresos,
                        )}, salió ${format(m.gastos)}, queda ${format(m.resultado)}${
                          esMejor
                            ? '. Es el mes de más ingresos'
                            : esPeor
                              ? '. Es el mes de menos ingresos'
                              : ''
                        }${metaDelMes ? `. Tu meta eran ${format(metaDelMes)}` : ''}`}
                        className={`flex h-full w-full items-end justify-center rounded-control ${
                          activo ? 'bg-surface-2' : ''
                        }`}
                      >
                        {/*
                          La meta del mes: un trazo a su altura, no una línea
                          continua de lado a lado. Continua tendría que cruzar
                          los meses sin meta, y cruzarlos significaría afirmar
                          una meta que nadie puso. Cada mes enseña la suya o no
                          enseña nada.
                        */}
                        {metaDelMes && (
                          <span
                            aria-hidden="true"
                            style={{ bottom: `${alturaDeBarra(metaDelMes, escala.tope)}%` }}
                            className="pointer-events-none absolute inset-x-1 border-t-2 border-dashed border-meta"
                          />
                        )}
                        {/*
                          Las dos barras, separadas por 2px de superficie: el
                          hueco es lo que las distingue, no un borde dibujado.

                          Una barra de valor cero no se dibuja, ni siquiera con
                          alto cero: ocupando su ancho empujaba a la otra fuera
                          del centro de la columna, y una barra que no cae
                          debajo de su mes se lee como el mes de al lado.

                          Se miden contra el tope **del eje** y no contra el
                          máximo real: si se midieran contra el máximo, la
                          barra más alta tocaría el techo y no la línea de
                          rejilla que le corresponde, y el eje diría una cifra
                          mientras la barra dice otra.
                        */}
                        <span className="flex h-full w-full items-end justify-center gap-0.5">
                          {m.ingresos.minor > 0n && (
                            <span
                              aria-hidden="true"
                              style={{ height: `${alturaDeBarra(m.ingresos, escala.tope)}%` }}
                              className="w-7 max-w-[28px] rounded-t bg-serie-entra"
                            />
                          )}
                          {m.gastos.minor > 0n && (
                            <span
                              aria-hidden="true"
                              style={{ height: `${alturaDeBarra(m.gastos, escala.tope)}%` }}
                              className="w-7 max-w-[28px] rounded-t bg-serie-sale"
                            />
                          )}
                        </span>
                      </button>

                      {/*
                        El globo, arriba de la caja y nunca fuera de ella: la
                        zona del gráfico se desplaza en horizontal, así que
                        cualquier cosa que asome por arriba se corta. En la
                        primera y la última columna se pega al borde para que
                        no se salga de lado.
                      */}
                      {activo && (
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute left-1/2 top-1 z-10 -translate-x-1/2 whitespace-nowrap rounded-control border border-linea bg-surface px-2 py-1 text-xs shadow-sm [li:first-child>&]:left-0 [li:first-child>&]:translate-x-0 [li:last-child>&]:left-auto [li:last-child>&]:right-0 [li:last-child>&]:translate-x-0"
                        >
                          <span className="font-medium">{nombreMes(m.mes)}</span>
                          <span className="mt-0.5 block tabular-nums text-muted">
                            <span className="inline-block h-2 w-2 rounded-sm bg-serie-entra" />{' '}
                            {format(m.ingresos)}
                          </span>
                          <span className="block tabular-nums text-muted">
                            <span className="inline-block h-2 w-2 rounded-sm bg-serie-sale" />{' '}
                            {format(m.gastos)}
                          </span>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>

            {/*
              Los meses, fuera de la caja del gráfico y debajo de la línea de
              base. Es `aria-hidden` porque cada columna ya dice su mes en la
              etiqueta del botón: repetirlo aquí solo haría que un lector de
              pantalla leyera doce meses sueltos sin nada al lado.
            */}
            <ul aria-hidden="true" className={`flex ${HUECO} pt-1`}>
              {serie.meses.map((m) => (
                <li
                  key={m.mes}
                  className={`${COLUMNA} whitespace-nowrap text-center text-xs text-subtle`}
                >
                  {nombreMes(m.mes)}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/*
        Lo que el ratón o el teclado señalan. No es lo mismo que el globo: el
        globo solo existe mientras hay un puntero encima, y esto se queda y lo
        anuncia un lector de pantalla.
      */}
      <p role="status" className="min-h-5 text-sm">
        {detalle ? (
          <>
            <span className="font-medium">{nombreMes(detalle.mes)}</span>
            <span className="text-muted">
              {' · entró '}
              {format(detalle.ingresos)}
              {' · salió '}
              {format(detalle.gastos)}
              {' · queda '}
            </span>
            <span className={detalle.resultado.minor < 0n ? 'text-negative' : 'text-positive'}>
              {format(detalle.resultado)}
            </span>
          </>
        ) : (
          <span className="text-subtle">
            Pasa por encima de un mes, o recórrelos con el tabulador, para ver sus cifras.
          </span>
        )}
      </p>

      {serie.mejor && serie.peor && serie.mejor.mes !== serie.peor.mes && (
        <p className="max-w-prose text-muted">
          El mes de más ingresos fue <span className="text-text">{nombreMes(serie.mejor.mes)}</span>{' '}
          con {format(serie.mejor.ingresos)}, y el de menos,{' '}
          <span className="text-text">{nombreMes(serie.peor.mes)}</span> con{' '}
          {format(serie.peor.ingresos)}. Los meses sin una sola operación no cuentan como «el
          peor»: son meses sin datos, que no es lo mismo que un mes malo.
        </p>
      )}

      {/*
        La tabla no es un extra: es la versión que se puede leer sin ver el
        gráfico, copiar y comprobar. Cada gráfico de este producto tiene la
        suya.
      */}
      <details className="text-sm">
        <summary className="min-h-11 cursor-pointer py-2 text-muted">
          Ver la tabla de los {serie.meses.length} meses
        </summary>
        <div className="overflow-x-auto">
          <table className="mt-2 w-full min-w-max">
            <caption className="sr-only">
              Ingresos, gastos y resultado por mes en {serie.moneda}
            </caption>
            <thead>
              <tr className="text-left text-sm text-muted">
                <th scope="col" className="py-1 pr-4 font-normal">
                  Mes
                </th>
                <th scope="col" className="py-1 pr-4 text-right font-normal">
                  Entró
                </th>
                <th scope="col" className="py-1 pr-4 text-right font-normal">
                  Salió
                </th>
                <th scope="col" className="py-1 text-right font-normal">
                  Queda
                </th>
              </tr>
            </thead>
            <tbody>
              {serie.meses.map((m) => (
                <tr key={m.mes} className="border-t border-linea">
                  <th scope="row" className="py-1 pr-4 text-left font-normal">
                    {nombreMes(m.mes)}
                  </th>
                  <td className="py-1 pr-4 text-right tabular-nums">{format(m.ingresos)}</td>
                  <td className="py-1 pr-4 text-right tabular-nums">{format(m.gastos)}</td>
                  <td
                    className={`py-1 text-right tabular-nums ${
                      m.resultado.minor < 0n ? 'text-negative' : ''
                    }`}
                  >
                    {format(m.resultado)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
