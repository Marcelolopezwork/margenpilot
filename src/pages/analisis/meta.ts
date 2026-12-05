import { add, compare, subtract, zero } from '../../lib/money';
import type { CurrencyCode, Money } from '../../lib/money';
import type { MesDeResultado } from './resultado';

/**
 * La meta de facturación, mes a mes, y cómo vamos contra ella.
 *
 * Tres decisiones gobiernan todo lo de aquí:
 *
 *  1. **La meta anual no se guarda: se suma.** Una cifra anual escrita aparte
 *     se desincroniza de sus doce partes el primer mes que alguien corrige
 *     una, y entonces hay dos números que dicen cosas distintas y ninguno
 *     manda.
 *
 *  2. **Solo se comparan los meses que tienen meta.** Si te pusiste meta de
 *     enero a marzo y estamos en septiembre, el avance es contra esos tres
 *     meses. Meter en el numerador lo que entró en abril —un mes al que no le
 *     pusiste meta— daría un porcentaje que parece buenísimo y no significa
 *     nada. Es la trampa clásica de un panel de objetivos.
 *
 *  3. **Se compara contra lo que ENTRÓ, no contra lo que facturaste.** Es la
 *     misma cifra que dibuja la gráfica de arriba, y por eso la línea de meta
 *     puede posarse sobre esas barras. Si midiéramos lo emitido, la línea
 *     estaría flotando sobre un gráfico de otra cosa. Conviene decirlo en la
 *     pantalla, porque «meta de facturación» en la cabeza de la mayoría es lo
 *     emitido y aquí es lo cobrado.
 */

export interface MetaDelMes {
  /** 1 a 12. */
  mes: number;
  importe: Money;
}

export interface MesContraMeta {
  /** `2026-01`, como en la serie. */
  clave: string;
  mes: number;
  real: Money;
  meta: Money | null;
  /** Real menos meta. Null cuando ese mes no tiene meta. */
  diferencia: Money | null;
  /** Null sin meta; si no, 0 o más. Un 100 es justo la meta. */
  porcentaje: number | null;
}

export interface AvanceDelAnio {
  moneda: CurrencyCode;
  /** La suma de las metas mensuales que hay puestas. */
  meta: Money;
  /** Lo que entró, **solo** en los meses que tienen meta. */
  real: Money;
  /** 0 o más. Null cuando no hay ni una meta puesta. */
  porcentaje: number | null;
  /** Lo que falta para la meta. Cero si ya se pasó. */
  falta: Money;
  /** Lo que se pasó de la meta. Cero si todavía no llega. */
  sobra: Money;
  mesesConMeta: number;
  /** Meses con meta en los que lo que entró llegó o la pasó. */
  mesesCumplidos: number;
  /** Mes a mes, los doce, tengan meta o no. */
  meses: MesContraMeta[];
}

/** `2026-03` → 3. Devuelve 0 si la clave no tiene la forma esperada. */
export function mesDeLaClave(clave: string): number {
  const n = Number(clave.slice(5, 7));
  return Number.isInteger(n) && n >= 1 && n <= 12 ? n : 0;
}

/** El año de una clave de mes: `2026-03` → 2026. */
export function anioDeLaClave(clave: string): number {
  return Number(clave.slice(0, 4));
}

/**
 * Qué porcentaje de `meta` es `real`. Sin decimales: un avance del 58,7 % se
 * lee igual que uno del 59 % y el decimal solo invita a mirar el ruido.
 *
 * Con meta cero no hay porcentaje: no se divide entre cero y, sobre todo, «el
 * infinito por ciento de nada» no es una respuesta.
 */
export function porcentajeDe(real: Money, meta: Money): number | null {
  if (meta.minor <= 0n) return null;
  return Math.round((Number(real.minor) / Number(meta.minor)) * 100);
}

/**
 * Junta las metas de un año con lo que de verdad entró cada mes.
 *
 * `meses` son los de la serie del periodo que se está mirando; se filtran por
 * `anio` aquí dentro, porque la serie puede traer «los últimos doce meses» y
 * cruzar diciembre.
 */
export function avanceDelAnio(
  moneda: CurrencyCode,
  anio: number,
  metas: readonly MetaDelMes[],
  meses: readonly MesDeResultado[],
): AvanceDelAnio {
  const porMes = new Map<number, Money>();
  for (const m of metas) {
    if (m.mes >= 1 && m.mes <= 12 && m.importe.minor > 0n) porMes.set(m.mes, m.importe);
  }

  const realDe = new Map<number, Money>();
  for (const m of meses) {
    if (anioDeLaClave(m.mes) !== anio) continue;
    const n = mesDeLaClave(m.mes);
    if (n > 0) realDe.set(n, m.ingresos);
  }

  const detalle: MesContraMeta[] = [];
  let meta = zero(moneda);
  let real = zero(moneda);
  let cumplidos = 0;

  for (let n = 1; n <= 12; n += 1) {
    const suMeta = porMes.get(n) ?? null;
    const suReal = realDe.get(n) ?? zero(moneda);

    if (suMeta) {
      meta = add(meta, suMeta);
      real = add(real, suReal);
      if (compare(suReal, suMeta) >= 0) cumplidos += 1;
    }

    detalle.push({
      clave: `${anio}-${String(n).padStart(2, '0')}`,
      mes: n,
      real: suReal,
      meta: suMeta,
      diferencia: suMeta ? subtract(suReal, suMeta) : null,
      porcentaje: suMeta ? porcentajeDe(suReal, suMeta) : null,
    });
  }

  const diferencia = subtract(real, meta);

  return {
    moneda,
    meta,
    real,
    porcentaje: porcentajeDe(real, meta),
    falta: diferencia.minor < 0n ? { ...diferencia, minor: -diferencia.minor } : zero(moneda),
    sobra: diferencia.minor > 0n ? diferencia : zero(moneda),
    mesesConMeta: porMes.size,
    mesesCumplidos: cumplidos,
    meses: detalle,
  };
}

/** `1` → `enero`. Para la pantalla de metas, donde hay sitio de sobra. */
export function nombreDelMes(mes: number): string {
  const nombres = [
    'enero',
    'febrero',
    'marzo',
    'abril',
    'mayo',
    'junio',
    'julio',
    'agosto',
    'septiembre',
    'octubre',
    'noviembre',
    'diciembre',
  ];
  return nombres[mes - 1] ?? '';
}
