// GENERADO POR scripts/vendorizar-mcp.mjs · NO EDITAR AQUÍ.
// Copia de src/mcp/plantillas.ts, con las importaciones reescritas para Deno.
// Se regenera con `npm run vendorizar`; `src/mcp/vendor.test.ts` falla si
// esta copia se queda atrás del original.

import { formatoFecha } from './format.ts';
import { currencyOf, format, fromRow } from './money.ts';

/**
 * Las tres plantillas de correo, fijas y en el servidor.
 *
 * El agente elige **cuál** y **de qué documento**. No escribe el cuerpo, y esa
 * es la diferencia entre una herramienta de seguimiento y un generador de
 * correos: lo que se le manda a un cliente de Marcelo no lo redacta un modelo
 * que improvisa, con su tono y sus cifras inventadas. Los huecos los rellena
 * la base de datos.
 *
 * Solo texto, sin HTML. No es austeridad: un cuerpo de texto no puede llevar
 * un enlace disfrazado ni un píxel de seguimiento, no hay nada que escapar y
 * se lee igual en cualquier cliente de correo. Un recordatorio de pago no
 * necesita maquetación.
 */

export type Plantilla = 'factura_vencida' | 'cuota_proxima' | 'gracias_por_el_pago';

export const PLANTILLAS: readonly Plantilla[] = [
  'factura_vencida',
  'cuota_proxima',
  'gracias_por_el_pago',
];

export interface DatosDelCorreo {
  cliente: string;
  empresa: string;
  numero: string;
  moneda: string;
  total: string;
  cobrado: string;
  pendiente: string;
  emitido: string;
  vence: string | null;
  /** Días desde el vencimiento. Negativo si todavía no venció. */
  dias: number | null;
}

export interface Correo {
  asunto: string;
  texto: string;
}

function importe(valor: string, moneda: string): string {
  try {
    return format(fromRow(valor, currencyOf(moneda)));
  } catch {
    // Una moneda que el producto no conoce no se formatea a la fuerza: se
    // enseña tal cual con su código al lado. Inventar un símbolo sería decir
    // que son soles cuando no se sabe.
    return `${valor} ${moneda}`;
  }
}

function fecha(iso: string | null): string {
  return iso === null ? 'sin fecha' : formatoFecha(iso);
}

function firma(datos: DatosDelCorreo, remitenteNombre: string | null): string {
  return `\n\nSaludos,\n${remitenteNombre ?? datos.empresa}`;
}

/**
 * El asunto y el cuerpo de un aviso. Es una función pura: las mismas cifras
 * dan siempre el mismo correo, que es lo que permite leerlo en una prueba
 * antes de que lo lea un cliente.
 */
export function redactar(
  plantilla: Plantilla,
  datos: DatosDelCorreo,
  remitenteNombre: string | null = null,
): Correo {
  const pendiente = importe(datos.pendiente, datos.moneda);
  const total = importe(datos.total, datos.moneda);

  switch (plantilla) {
    case 'factura_vencida': {
      const dias = datos.dias ?? 0;
      const cuanto =
        dias === 1 ? 'ayer' : dias > 1 ? `hace ${dias} días` : `el ${fecha(datos.vence)}`;
      return {
        asunto: `Factura ${datos.numero} pendiente de pago`,
        texto:
          `Hola ${datos.cliente}:\n\n` +
          `Te escribimos de ${datos.empresa} por la factura ${datos.numero}, ` +
          `emitida el ${fecha(datos.emitido)} por ${total}.\n\n` +
          `Su plazo venció ${cuanto} y nos figura un saldo pendiente de ${pendiente}.\n\n` +
          `Si ya hiciste el pago, avísanos con el número de operación y lo ` +
          `registramos. Si hay algo que revisar, cuéntanos y lo vemos.` +
          firma(datos, remitenteNombre),
      };
    }

    case 'cuota_proxima': {
      const dias = datos.dias === null ? null : -datos.dias;
      const cuando =
        dias === null
          ? 'pronto'
          : dias === 0
            ? 'hoy'
            : dias === 1
              ? 'mañana'
              : `el ${fecha(datos.vence)}`;
      return {
        asunto: `Recordatorio: factura ${datos.numero} vence ${cuando}`,
        texto:
          `Hola ${datos.cliente}:\n\n` +
          `Un recordatorio de ${datos.empresa}: la factura ${datos.numero} ` +
          `vence ${cuando} y su saldo es de ${pendiente}.\n\n` +
          `No hace falta que contestes si ya está programado el pago.` +
          firma(datos, remitenteNombre),
      };
    }

    case 'gracias_por_el_pago': {
      const cobrado = importe(datos.cobrado, datos.moneda);
      const resto =
        datos.pendiente.trim() === '0' || Number(datos.pendiente) <= 0
          ? 'Con esto la factura queda saldada.'
          : `Queda un saldo de ${pendiente}.`;
      return {
        asunto: `Recibimos tu pago de la factura ${datos.numero}`,
        texto:
          `Hola ${datos.cliente}:\n\n` +
          `Confirmamos que recibimos ${cobrado} a cuenta de la factura ` +
          `${datos.numero}, de ${total}. ${resto}\n\n` +
          `Gracias por tu puntualidad.` +
          firma(datos, remitenteNombre),
      };
    }
  }
}

export function esPlantilla(valor: unknown): valor is Plantilla {
  return typeof valor === 'string' && (PLANTILLAS as readonly string[]).includes(valor);
}
