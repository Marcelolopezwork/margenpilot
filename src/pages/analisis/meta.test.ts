import { describe, expect, it } from 'vitest';
import { fromDb, zero } from '../../lib/money';
import type { Money } from '../../lib/money';
import { anioDeLaClave, avanceDelAnio, mesDeLaClave, porcentajeDe } from './meta';
import type { MetaDelMes } from './meta';
import type { MesDeResultado } from './resultado';

/**
 * Lo que de verdad hay que vigilar aquí no es la suma —sumar doce números lo
 * hace cualquiera— sino **qué entra en el numerador**. Un panel de objetivos
 * que mete en el avance meses a los que nadie puso meta enseña un porcentaje
 * que sube solo, y el dueño toma decisiones con él.
 */

const S = (v: string): Money => fromDb(v, 'PEN');

function mes(clave: string, ingresos: string): MesDeResultado {
  return {
    mes: clave,
    moneda: 'PEN',
    ingresos: S(ingresos),
    gastos: zero('PEN'),
    resultado: S(ingresos),
    hechos: 1,
  };
}

function meta(n: number, importe: string): MetaDelMes {
  return { mes: n, importe: S(importe) };
}

describe('porcentajeDe', () => {
  it('redondea a entero, porque el decimal solo invita a mirar el ruido', () => {
    expect(porcentajeDe(S('5870.00'), S('10000.00'))).toBe(59);
  });

  it('con meta cero no hay porcentaje, en vez de un infinito', () => {
    expect(porcentajeDe(S('1000.00'), zero('PEN'))).toBeNull();
  });

  it('pasarse de la meta da más de cien', () => {
    expect(porcentajeDe(S('12000.00'), S('10000.00'))).toBe(120);
  });

  it('cero entrado sobre una meta real es cero, no nulo', () => {
    expect(porcentajeDe(zero('PEN'), S('10000.00'))).toBe(0);
  });
});

describe('mesDeLaClave y anioDeLaClave', () => {
  it('parten una clave de mes', () => {
    expect(mesDeLaClave('2026-03')).toBe(3);
    expect(anioDeLaClave('2026-03')).toBe(2026);
  });

  it('un mes imposible devuelve cero en vez de colarse', () => {
    expect(mesDeLaClave('2026-13')).toBe(0);
    expect(mesDeLaClave('2026-00')).toBe(0);
    expect(mesDeLaClave('basura')).toBe(0);
  });
});

describe('avanceDelAnio', () => {
  it('la meta anual es la suma de las mensuales', () => {
    const a = avanceDelAnio('PEN', 2026, [meta(1, '10000.00'), meta(2, '10000.00')], []);
    expect(a.meta).toEqual(S('20000.00'));
    expect(a.mesesConMeta).toBe(2);
  });

  it('solo cuenta en el avance lo que entró en los meses CON meta', () => {
    const metas = [meta(1, '10000.00'), meta(2, '10000.00')];
    const serie = [
      mes('2026-01', '9600.00'),
      mes('2026-02', '10400.00'),
      // Marzo entró fuerte, pero nadie le puso meta: no infla el avance.
      mes('2026-03', '30000.00'),
    ];
    const a = avanceDelAnio('PEN', 2026, metas, serie);
    expect(a.real).toEqual(S('20000.00'));
    expect(a.meta).toEqual(S('20000.00'));
    expect(a.porcentaje).toBe(100);
  });

  it('un mes de otro año no se cuela aunque la serie lo traiga', () => {
    const a = avanceDelAnio('PEN', 2026, [meta(1, '10000.00')], [
      mes('2025-01', '50000.00'),
      mes('2026-01', '4000.00'),
    ]);
    expect(a.real).toEqual(S('4000.00'));
    expect(a.porcentaje).toBe(40);
  });

  it('sin ninguna meta puesta no hay porcentaje que enseñar', () => {
    const a = avanceDelAnio('PEN', 2026, [], [mes('2026-01', '9000.00')]);
    expect(a.meta).toEqual(zero('PEN'));
    expect(a.porcentaje).toBeNull();
    expect(a.mesesConMeta).toBe(0);
  });

  it('dice lo que falta, y no un negativo disfrazado', () => {
    const a = avanceDelAnio('PEN', 2026, [meta(1, '10000.00')], [mes('2026-01', '6000.00')]);
    expect(a.falta).toEqual(S('4000.00'));
    expect(a.sobra).toEqual(zero('PEN'));
  });

  it('cuando se pasa, lo que falta es cero y lo que sobra es la diferencia', () => {
    const a = avanceDelAnio('PEN', 2026, [meta(1, '10000.00')], [mes('2026-01', '13500.00')]);
    expect(a.falta).toEqual(zero('PEN'));
    expect(a.sobra).toEqual(S('3500.00'));
    expect(a.porcentaje).toBe(135);
  });

  it('cumplir es llegar o pasar, nunca quedarse a un céntimo', () => {
    const metas = [meta(1, '10000.00'), meta(2, '10000.00'), meta(3, '10000.00')];
    const serie = [
      mes('2026-01', '10000.00'), // justo: cuenta
      mes('2026-02', '9999.99'), // un céntimo corto: no cuenta
      mes('2026-03', '12000.00'), // pasado: cuenta
    ];
    expect(avanceDelAnio('PEN', 2026, metas, serie).mesesCumplidos).toBe(2);
  });

  it('devuelve los doce meses aunque solo tres tengan meta', () => {
    const a = avanceDelAnio('PEN', 2026, [meta(7, '8000.00')], [mes('2026-07', '8000.00')]);
    expect(a.meses).toHaveLength(12);
    expect(a.meses[0]?.meta).toBeNull();
    expect(a.meses[0]?.porcentaje).toBeNull();
    expect(a.meses[6]?.meta).toEqual(S('8000.00'));
    expect(a.meses[6]?.diferencia).toEqual(zero('PEN'));
  });

  it('un mes con meta y sin un solo movimiento vale cero, no se salta', () => {
    const a = avanceDelAnio('PEN', 2026, [meta(8, '5000.00')], []);
    expect(a.meses[7]?.real).toEqual(zero('PEN'));
    expect(a.meses[7]?.porcentaje).toBe(0);
    expect(a.falta).toEqual(S('5000.00'));
  });

  it('una meta de cero o negativa se ignora: eso es no tener meta', () => {
    const a = avanceDelAnio('PEN', 2026, [meta(1, '0.00')], [mes('2026-01', '7000.00')]);
    expect(a.mesesConMeta).toBe(0);
    expect(a.meta).toEqual(zero('PEN'));
    expect(a.meses[0]?.meta).toBeNull();
  });

  it('un mes repetido en la lista de metas no suma dos veces', () => {
    const a = avanceDelAnio('PEN', 2026, [meta(1, '10000.00'), meta(1, '12000.00')], []);
    expect(a.mesesConMeta).toBe(1);
    expect(a.meta).toEqual(S('12000.00'));
  });

  it('un mes fuera de rango no entra', () => {
    const a = avanceDelAnio('PEN', 2026, [meta(0, '5000.00'), meta(13, '5000.00')], []);
    expect(a.mesesConMeta).toBe(0);
  });
});
