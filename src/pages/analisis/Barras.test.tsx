// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fromDb, type Money } from '../../lib/money';
import Barras from './Barras';
import type { MesDeResultado, SeriePorMes } from './resultado';

/**
 * Lo que este gráfico tiene que cumplir, y que ninguna prueba de aritmética
 * puede ver:
 *
 *  · ninguna cifra depende del color ni del ratón: hay leyenda, etiqueta
 *    hablada en cada columna y una tabla con los doce meses;
 *  · se etiquetan dos meses, no doce;
 *  · un mes sin datos no es «el peor»;
 *  · y un solo mes no se dibuja como gráfico, porque un gráfico de una barra
 *    es una cifra con adornos.
 */

const pen = (valor: string): Money => fromDb(valor, 'PEN');

const mes = (clave: string, ingresos: string, gastos: string): MesDeResultado => ({
  mes: clave,
  moneda: 'PEN',
  ingresos: pen(ingresos),
  gastos: pen(gastos),
  resultado: { minor: pen(ingresos).minor - pen(gastos).minor, currency: 'PEN' },
  hechos: Number(ingresos) + Number(gastos) > 0 ? 2 : 0,
});

const serie = (meses: MesDeResultado[]): SeriePorMes => {
  const conAlgo = meses.filter((m) => m.hechos > 0);
  let techo = pen('0.00');
  for (const m of meses) {
    if (m.ingresos.minor > techo.minor) techo = m.ingresos;
    if (m.gastos.minor > techo.minor) techo = m.gastos;
  }
  return {
    moneda: 'PEN',
    meses,
    mejor:
      conAlgo.reduce<MesDeResultado | null>(
        (a, b) => (!a || b.ingresos.minor > a.ingresos.minor ? b : a),
        null,
      ) ?? null,
    peor:
      conAlgo.reduce<MesDeResultado | null>(
        (a, b) => (!a || b.ingresos.minor < a.ingresos.minor ? b : a),
        null,
      ) ?? null,
    techo,
  };
};

const tres = serie([
  mes('2026-09', '800.00', '500.00'),
  mes('2026-10', '0.00', '0.00'),
  mes('2026-11', '4000.00', '1000.00'),
]);

afterEach(cleanup);

describe('el gráfico mes a mes', () => {
  it('tiene leyenda: la identidad no se deja al color', () => {
    render(<Barras serie={tres} />);
    // Dos veces cada una: en la leyenda y como cabecera de la tabla, que es
    // la versión que se puede leer sin ver el gráfico.
    expect(screen.getAllByText('Entró')).toHaveLength(2);
    expect(screen.getAllByText('Salió')).toHaveLength(2);
  });

  it('cada columna dice todas sus cifras con palabras', () => {
    render(<Barras serie={tres} />);
    expect(
      screen.getByRole('button', {
        name: 'nov 2026: entró S/ 4,000.00, salió S/ 1,000.00, queda S/ 3,000.00. Es el mes de más ingresos',
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', {
        name: 'oct 2026: entró S/ 0.00, salió S/ 0.00, queda S/ 0.00',
      }),
    ).toBeTruthy();
  });

  it('se etiquetan dos meses y no todos', () => {
    render(<Barras serie={tres} />);
    expect(screen.getByText('más')).toBeTruthy();
    expect(screen.getByText('menos')).toBeTruthy();
  });

  it('un mes sin un solo movimiento no es «el peor»: es un mes sin datos', () => {
    render(<Barras serie={tres} />);
    // El peor es septiembre con 800, no octubre con cero.
    expect(screen.getByText(/y el de menos,/)).toBeTruthy();
    expect(screen.getAllByText('set 2026').length).toBeGreaterThan(0);
    expect(
      screen.getByRole('button', { name: /set 2026.*Es el mes de menos ingresos/ }),
    ).toBeTruthy();
  });

  it('al enfocar una columna aparecen sus cifras, sin tener que apuntar con el ratón', async () => {
    const usuario = userEvent.setup();
    render(<Barras serie={tres} />);

    await usuario.tab();
    const estado = screen.getByRole('status');
    expect(estado.textContent).toContain('entró S/ 800.00');
    expect(estado.textContent).toContain('queda S/ 300.00');
  });

  it('la tabla está siempre, para leerlo sin ver el gráfico', () => {
    render(<Barras serie={tres} />);
    expect(screen.getByText('Ver la tabla de los 3 meses')).toBeTruthy();
    const tabla = screen.getByRole('table');
    expect(tabla.textContent).toContain('S/ 4,000.00');
    expect(tabla.textContent).toContain('S/ 1,000.00');
  });

  it('con un solo mes no dibuja un gráfico de una barra', () => {
    render(<Barras serie={serie([mes('2026-11', '4000.00', '1000.00')])} />);
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.getByText(/Solo hay un mes con movimiento/)).toBeTruthy();
  });

  it('sin nada operativo lo dice en vez de dibujar una caja vacía', () => {
    render(<Barras serie={serie([mes('2026-11', '0.00', '0.00')])} />);
    expect(screen.getByText(/No hay ningún movimiento operativo/)).toBeTruthy();
  });

  /**
   * El eje sustituye a la nota al pie que decía «tope S/ 4,000.00». Una cifra
   * suelta debajo del gráfico obliga a calcular a ojo qué vale una barra a
   * media altura; cinco marcas escalonadas lo dicen sin calcular nada.
   */
  it('dibuja el eje con sus marcas, no una nota con el tope', () => {
    render(<Barras serie={tres} />);
    for (const marca of ['S/ 4,000', 'S/ 3,000', 'S/ 2,000', 'S/ 1,000', 'S/ 0']) {
      expect(screen.getAllByText(marca).length).toBeGreaterThan(0);
    }
    expect(screen.queryByText(/tope S\//)).toBeNull();
  });

  /**
   * El globo es un extra para quien ve y apunta, y por eso va `aria-hidden`:
   * lo que lee un lector de pantalla es la frase de estado de abajo, que
   * sigue ahí y se actualiza igual con el tabulador. Si el globo no estuviera
   * oculto, cada columna diría sus cifras dos veces.
   */
  it('el globo del ratón no le habla dos veces a un lector de pantalla', async () => {
    const usuario = userEvent.setup();
    render(<Barras serie={tres} />);
    await usuario.hover(screen.getByRole('button', { name: /^nov 2026:/ }));

    const estado = screen.getByRole('status');
    expect(estado.textContent).toContain('nov 2026');

    const globo = document.querySelector('[aria-hidden="true"].absolute.z-10');
    expect(globo).not.toBeNull();
    expect(globo!.textContent).toContain('nov 2026');
  });

  /**
   * El rótulo del eje va sin decimales. «S/ 4,000.00» cinco veces son quince
   * caracteres de ceros que no dicen nada, y el eje es lo que hay que leer de
   * un vistazo. Las cifras de verdad —la tabla, la frase de estado, el
   * globo— siguen llevando sus dos decimales.
   */
  it('el eje va sin céntimos, pero la tabla no', () => {
    render(<Barras serie={tres} />);
    // El eje escribe la cifra sin decimales…
    expect(screen.getAllByText('S/ 4,000').length).toBeGreaterThan(0);
    // …y la tabla, la misma cifra con los suyos.
    expect(screen.getByRole('table').textContent).toContain('S/ 4,000.00');
  });
});
