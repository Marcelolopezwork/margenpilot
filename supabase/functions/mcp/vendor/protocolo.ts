// GENERADO POR scripts/vendorizar-mcp.mjs · NO EDITAR AQUÍ.
// Copia de src/mcp/protocolo.ts, con las importaciones reescritas para Deno.
// Se regenera con `npm run vendorizar`; `src/mcp/vendor.test.ts` falla si
// esta copia se queda atrás del original.

/**
 * El protocolo MCP sobre HTTP, en la parte que se puede probar sin red.
 *
 * MCP es JSON-RPC 2.0. Lo que esto hace es leer un cuerpo que mandó alguien
 * de fuera y decidir qué pidió, sin tocar la base ni el reloj. Está aparte de
 * la Edge Function por una razón práctica: la frontera con el mundo es donde
 * entran los cuerpos a medio escribir, los `id` nulos y los métodos que no
 * existen, y eso se prueba mejor con una tabla de casos que con un servidor
 * levantado.
 *
 * La diferencia que importa y que es fácil de pasar por alto: una
 * **notificación** —un mensaje sin `id`— no se contesta. Contestarla con un
 * JSON-RPC válido rompe a los clientes que esperan un 202 sin cuerpo.
 */

export const VERSION_DEL_PROTOCOLO = '2025-06-18';

/** Las versiones del protocolo que este punto sabe hablar. */
const VERSIONES = ['2025-06-18', '2025-03-26', '2024-11-05'] as const;

export type Plan =
  | { clase: 'initialize'; id: unknown; version: string }
  | { clase: 'notificacion' }
  | { clase: 'ping'; id: unknown }
  | { clase: 'listar'; id: unknown }
  | { clase: 'llamar'; id: unknown; herramienta: string; argumentos: Record<string, unknown> }
  | { clase: 'error'; id: unknown; codigo: number; mensaje: string };

/** Códigos de JSON-RPC 2.0. */
export const CODIGOS = {
  peticionInvalida: -32600,
  metodoDesconocido: -32601,
  parametrosInvalidos: -32602,
  interno: -32603,
} as const;

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

/**
 * Qué pidió el cliente. No lanza nunca: un cuerpo ilegible es un plan de
 * clase «error», porque un JSON-RPC mal formado se contesta con un JSON-RPC
 * de error y no con una excepción.
 */
export function plan(cuerpo: unknown): Plan {
  if (!esObjeto(cuerpo)) {
    return {
      clase: 'error',
      id: null,
      codigo: CODIGOS.peticionInvalida,
      mensaje: 'El cuerpo tiene que ser un objeto JSON-RPC.',
    };
  }

  const metodo = typeof cuerpo['method'] === 'string' ? cuerpo['method'] : null;
  const id = 'id' in cuerpo ? cuerpo['id'] : undefined;
  // Sin `id` es una notificación y no se contesta. `id: null` sí se contesta:
  // es una petición con identificador nulo, que el propio JSON-RPC permite.
  const esNotificacion = !('id' in cuerpo) || id === undefined;

  if (!metodo) {
    if (esNotificacion) return { clase: 'notificacion' };
    return {
      clase: 'error',
      id,
      codigo: CODIGOS.peticionInvalida,
      mensaje: 'Falta «method».',
    };
  }

  if (metodo.startsWith('notifications/')) return { clase: 'notificacion' };

  if (esNotificacion) return { clase: 'notificacion' };

  switch (metodo) {
    case 'initialize': {
      const params = esObjeto(cuerpo['params']) ? cuerpo['params'] : {};
      const pedida = typeof params['protocolVersion'] === 'string' ? params['protocolVersion'] : '';
      return {
        clase: 'initialize',
        id,
        // Si el cliente habla una versión que conocemos, se le contesta en la
        // suya. Si no, en la nuestra: el protocolo dice que el servidor
        // responda con una que sepa hablar, no que falle.
        version: (VERSIONES as readonly string[]).includes(pedida) ? pedida : VERSION_DEL_PROTOCOLO,
      };
    }

    case 'ping':
      return { clase: 'ping', id };

    case 'tools/list':
      return { clase: 'listar', id };

    case 'tools/call': {
      const params = esObjeto(cuerpo['params']) ? cuerpo['params'] : {};
      const nombre = typeof params['name'] === 'string' ? params['name'].trim() : '';
      if (nombre === '') {
        return {
          clase: 'error',
          id,
          codigo: CODIGOS.parametrosInvalidos,
          mensaje: 'Falta «params.name»: qué herramienta quieres llamar.',
        };
      }
      const argumentos = esObjeto(params['arguments']) ? params['arguments'] : {};
      return { clase: 'llamar', id, herramienta: nombre, argumentos };
    }

    default:
      return {
        clase: 'error',
        id,
        codigo: CODIGOS.metodoDesconocido,
        mensaje: `Este punto no habla «${metodo}».`,
      };
  }
}

export function resultado(id: unknown, valor: unknown): Record<string, unknown> {
  return { jsonrpc: '2.0', id: id ?? null, result: valor };
}

export function fallo(id: unknown, codigo: number, mensaje: string): Record<string, unknown> {
  return { jsonrpc: '2.0', id: id ?? null, error: { code: codigo, message: mensaje } };
}

/**
 * El token del encabezado. Solo por encabezado y nunca por la URL: una URL
 * acaba en el historial del navegador, en el registro del servidor y en el
 * «referer» de la petición siguiente, y un secreto en un registro deja de ser
 * un secreto.
 */
export function tokenDelEncabezado(autorizacion: string | null): string | null {
  if (!autorizacion) return null;
  const m = /^Bearer\s+(.+)$/i.exec(autorizacion.trim());
  const token = m?.[1]?.trim();
  return token === undefined || token === '' ? null : token;
}

/**
 * Lo que devuelve `tools/call`. El texto es lo que de verdad lee un modelo;
 * `structuredContent` va al lado para el cliente que sepa usarlo, y el que no
 * lo entienda lo ignora sin romperse.
 */
export function contenido(texto: string, datos?: unknown): Record<string, unknown> {
  const salida: Record<string, unknown> = { content: [{ type: 'text', text: texto }] };
  if (datos !== undefined) salida['structuredContent'] = datos;
  return salida;
}

/** Un error de herramienta no es un error de protocolo: va dentro del resultado. */
export function contenidoConError(texto: string): Record<string, unknown> {
  return { content: [{ type: 'text', text: texto }], isError: true };
}
