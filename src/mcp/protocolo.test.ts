import { describe, expect, it } from 'vitest';
import {
  CODIGOS,
  contenido,
  contenidoConError,
  fallo,
  plan,
  resultado,
  tokenDelEncabezado,
  VERSION_DEL_PROTOCOLO,
} from './protocolo';

describe('leer una petición MCP', () => {
  it('reconoce el saludo y contesta en la versión del cliente si la conoce', () => {
    expect(plan({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05' } })).toEqual({
      clase: 'initialize',
      id: 1,
      version: '2024-11-05',
    });
  });

  it('y en la nuestra si el cliente habla una que no conocemos', () => {
    const p = plan({ id: 1, method: 'initialize', params: { protocolVersion: '1999-01-01' } });
    expect(p).toEqual({ clase: 'initialize', id: 1, version: VERSION_DEL_PROTOCOLO });
  });

  it('no contesta una notificación', () => {
    // Sin `id` es una notificación. Contestarla con un JSON-RPC válido rompe a
    // los clientes que esperan un 202 sin cuerpo.
    expect(plan({ jsonrpc: '2.0', method: 'notifications/initialized' })).toEqual({
      clase: 'notificacion',
    });
    expect(plan({ jsonrpc: '2.0', method: 'tools/list' })).toEqual({ clase: 'notificacion' });
  });

  it('pero sí contesta una petición con id nulo, que el protocolo permite', () => {
    expect(plan({ jsonrpc: '2.0', id: null, method: 'tools/list' })).toEqual({
      clase: 'listar',
      id: null,
    });
  });

  it('lee el nombre y los argumentos de una llamada', () => {
    expect(
      plan({ id: 7, method: 'tools/call', params: { name: ' cuanto_tengo ', arguments: { empresa: 'x' } } }),
    ).toEqual({ clase: 'llamar', id: 7, herramienta: 'cuanto_tengo', argumentos: { empresa: 'x' } });
  });

  it('una llamada sin argumentos es una llamada sin argumentos, no un error', () => {
    expect(plan({ id: 7, method: 'tools/call', params: { name: 'cuanto_tengo' } })).toEqual({
      clase: 'llamar',
      id: 7,
      herramienta: 'cuanto_tengo',
      argumentos: {},
    });
  });

  it('se queja si falta el nombre de la herramienta', () => {
    const p = plan({ id: 7, method: 'tools/call', params: {} });
    expect(p).toMatchObject({ clase: 'error', codigo: CODIGOS.parametrosInvalidos });
  });

  it('contesta un cuerpo ilegible con un error de protocolo y no con una excepción', () => {
    for (const basura of [null, 'hola', 42, [1, 2, 3]]) {
      expect(plan(basura)).toMatchObject({ clase: 'error', codigo: CODIGOS.peticionInvalida });
    }
  });

  it('dice qué método no conoce', () => {
    const p = plan({ id: 1, method: 'resources/list' });
    expect(p).toMatchObject({ clase: 'error', codigo: CODIGOS.metodoDesconocido });
    expect((p as { mensaje: string }).mensaje).toContain('resources/list');
  });
});

describe('el token del encabezado', () => {
  it('sale de «Bearer», con o sin espacios de más', () => {
    expect(tokenDelEncabezado('Bearer mp_live_abc')).toBe('mp_live_abc');
    expect(tokenDelEncabezado('  bearer   mp_live_abc  ')).toBe('mp_live_abc');
  });

  it('y no de ningún otro sitio', () => {
    expect(tokenDelEncabezado(null)).toBeNull();
    expect(tokenDelEncabezado('')).toBeNull();
    expect(tokenDelEncabezado('Basic abc')).toBeNull();
    expect(tokenDelEncabezado('Bearer ')).toBeNull();
    expect(tokenDelEncabezado('mp_live_abc')).toBeNull();
  });
});

describe('las respuestas', () => {
  it('llevan jsonrpc y el id, nulo cuando no había', () => {
    expect(resultado(undefined, { a: 1 })).toEqual({ jsonrpc: '2.0', id: null, result: { a: 1 } });
    expect(fallo(3, -32600, 'no')).toEqual({
      jsonrpc: '2.0',
      id: 3,
      error: { code: -32600, message: 'no' },
    });
  });

  it('el contenido lleva el texto, y los datos solo si los hay', () => {
    expect(contenido('hola')).toEqual({ content: [{ type: 'text', text: 'hola' }] });
    expect(contenido('hola', { a: 1 })).toEqual({
      content: [{ type: 'text', text: 'hola' }],
      structuredContent: { a: 1 },
    });
  });

  it('un error de herramienta va dentro del resultado, no como error de protocolo', () => {
    // Es la diferencia entre «el agente pidió algo que no se puede» y «el
    // protocolo se rompió». Un cliente que recibe lo segundo suele cortar la
    // sesión; con lo primero, el modelo lee el motivo y cambia de plan.
    expect(contenidoConError('token_caducado: caducó ayer')).toEqual({
      content: [{ type: 'text', text: 'token_caducado: caducó ayer' }],
      isError: true,
    });
  });
});
