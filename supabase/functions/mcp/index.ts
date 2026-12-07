/**
 * Margen Pilot · el punto MCP
 *
 * Habla MCP sobre HTTP —JSON-RPC 2.0— y es la única puerta por la que entra un
 * agente. Lo que hace este archivo es poco a propósito:
 *
 *  · leer el token del encabezado y pasar su sha256 a la base,
 *  · traducir el JSON-RPC que llega a una llamada a `mcp_llamar`,
 *  · convertir las filas que devuelve en el texto que lee un modelo, con los
 *    mismos módulos que usan las pantallas (carpeta `vendor/`),
 *  · y, solo para el correo, hablar con Resend.
 *
 * Todo lo demás —quién eres, de qué organización, qué puedes hacer, si el
 * interruptor está encendido, qué validación de negocio te frena y qué queda
 * registrado— vive en la base de datos. Esta función no decide nada de eso, y
 * eso es la decisión: lo que no está aquí no se puede saltar cambiando este
 * archivo.
 *
 * El token NO viaja a Postgres en claro: se manda su sha256. Un error de la
 * base puede acabar escribiendo los argumentos de la llamada en un registro, y
 * un secreto en un registro deja de ser un secreto.
 *
 * Variables que necesita (Supabase pone las dos primeras solo):
 *   SUPABASE_URL                 · la del proyecto
 *   SUPABASE_SERVICE_ROLE_KEY    · la clave que puede ejecutar mcp_llamar
 *   RESEND_API_KEY               · solo para el correo; sin ella, el envío falla y lo dice
 *   MCP_CORREO_REMITENTE         · remitente por omisión, de un dominio verificado en Resend
 */

import {
  CODIGOS,
  contenido,
  contenidoConError,
  fallo,
  plan,
  resultado,
  tokenDelEncabezado,
  VERSION_DEL_PROTOCOLO,
} from './vendor/protocolo.ts';
import { catalogoMcp, POR_NOMBRE } from './vendor/herramientas.ts';
import { esPlantilla, redactar, type DatosDelCorreo } from './vendor/plantillas.ts';
import {
  resumirCaja,
  resumirCartera,
  resumirClientes,
  resumirEscritura,
  resumirResultado,
  resumirSemanas,
  resumirTrabajos,
  type Resumen,
} from './vendor/resumenes.ts';

const URL_BASE = Deno.env.get('SUPABASE_URL') ?? '';
const CLAVE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? Deno.env.get('SERVICE_ROLE_KEY') ?? '';
const RESEND = Deno.env.get('RESEND_API_KEY') ?? '';
const REMITENTE = Deno.env.get('MCP_CORREO_REMITENTE') ?? '';

const CABECERAS = {
  'Content-Type': 'application/json',
  // Un cliente MCP no es un navegador, pero algunos conectores hacen la
  // comprobación previa desde uno. Se permite el encabezado de autorización
  // porque es por donde viaja el token; nunca por la URL.
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type, mcp-protocol-version',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(cuerpo: unknown, estado = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status: estado, headers: CABECERAS });
}

/** El sha256 del token, en hexadecimal. Es lo único que sale de aquí. */
async function huella(token: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

type Respuesta =
  | { ok: true; herramienta: string; organizacion: string; datos: Record<string, unknown> }
  | { ok: false; error: string; mensaje: string };

/** Una llamada a la única puerta de la base. */
async function llamar(
  hash: string,
  herramienta: string,
  argumentos: Record<string, unknown>,
): Promise<Respuesta> {
  const r = await fetch(`${URL_BASE}/rest/v1/rpc/mcp_llamar`, {
    method: 'POST',
    headers: {
      apikey: CLAVE,
      Authorization: `Bearer ${CLAVE}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ p_hash: hash, p_herramienta: herramienta, p_args: argumentos }),
  });

  if (!r.ok) {
    // Que la base no contestara no es que el agente se equivocara, así que el
    // mensaje lo dice sin disfrazarlo de error de negocio.
    const detalle = await r.text();
    return {
      ok: false,
      error: 'base_no_responde',
      mensaje: `La base devolvió ${r.status}. ${detalle.slice(0, 300)}`,
    };
  }

  return (await r.json()) as Respuesta;
}

/** Los ámbitos de este token, para anunciar solo las herramientas que puede usar. */
async function ambitosDelToken(hash: string): Promise<{
  ok: boolean;
  error?: string;
  mensaje?: string;
  ambitos?: string[];
  organizacion?: string;
}> {
  const r = await fetch(`${URL_BASE}/rest/v1/rpc/mcp_ambitos`, {
    method: 'POST',
    headers: {
      apikey: CLAVE,
      Authorization: `Bearer ${CLAVE}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ p_hash: hash }),
  });
  if (!r.ok) return { ok: false, error: 'base_no_responde', mensaje: `La base devolvió ${r.status}.` };
  return await r.json();
}

/** De las filas que devuelve la base al texto que lee un modelo. */
function resumir(herramienta: string, datos: Record<string, unknown>): Resumen {
  switch (herramienta) {
    case 'cuanto_tengo':
      return resumirCaja(datos as never);
    case 'cuanto_me_deben':
      return resumirCartera(datos as never, 'deben');
    case 'cuanto_debo':
      return resumirCartera(datos as never, 'debo');
    case 'me_alcanza':
      return resumirSemanas(datos as never);
    case 'como_voy':
      return resumirResultado(datos as never);
    case 'cuanto_deja_cada_trabajo':
      return resumirTrabajos(datos as never);
    case 'buscar_cliente':
      return resumirClientes(datos as never);
    default:
      return resumirEscritura(herramienta, datos);
  }
}

/**
 * El correo, que son tres pasos y no uno.
 *
 * La base reserva el envío y devuelve los datos; aquí se redacta con la
 * plantilla fija y se llama a Resend; y después se cierra la fila con el id que
 * devolvió Resend o con el motivo del fallo. En ese orden y no en otro: si se
 * mandara primero y se registrara después, un corte entre las dos cosas
 * dejaría un correo enviado sin rastro, que es el caso que no se puede
 * averiguar luego.
 */
async function mandarCorreo(
  hash: string,
  herramienta: 'escribirle_al_cliente' | 'enviar_correo_preparado',
  argumentos: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const reserva = await llamar(hash, herramienta, argumentos);
  if (!reserva.ok) return contenidoConError(`${reserva.error}: ${reserva.mensaje}`);

  const datos = reserva.datos as {
    envio_id: string;
    tipo?: string;
    plantilla?: string;
    destinatario: string;
    remitente: string | null;
    remitente_nombre: string | null;
    asunto?: string;
    cuerpo?: string;
    datos?: DatosDelCorreo;
  };

  // El texto llega de una de dos maneras y aquí no se escribe ninguna.
  //
  // Los avisos de cobranza traen plantilla y cifras: el cuerpo lo redacta una
  // de las tres plantillas fijas, que viven en este lado porque son código y
  // no datos. Un correo de propuesta llega ya escrito y ya aprobado, y se
  // manda tal cual: si esta función le tocara una coma, lo que saldría no
  // sería lo que alguien leyó, y entonces la aprobación no valdría nada.
  let correo: { asunto: string; texto: string };

  if (datos.tipo === 'libre') {
    if (!datos.asunto || !datos.cuerpo) {
      return contenidoConError(
        'borrador_vacio: la base devolvió un borrador sin asunto o sin cuerpo y no se mandó nada.',
      );
    }
    correo = { asunto: datos.asunto, texto: datos.cuerpo };
  } else {
    if (!esPlantilla(datos.plantilla) || !datos.datos) {
      return contenidoConError(`plantilla_desconocida: «${datos.plantilla}» no es una plantilla.`);
    }
    correo = redactar(datos.plantilla, datos.datos, datos.remitente_nombre);
  }

  const remitente = datos.remitente ?? REMITENTE;

  const cerrar = async (campos: Record<string, unknown>) =>
    await llamar(hash, 'correo_resultado', { envio: datos.envio_id, ...campos });

  if (RESEND === '' || remitente === '') {
    const falta = RESEND === '' ? 'RESEND_API_KEY' : 'el remitente';
    await cerrar({ error: `falta ${falta}` });
    return contenidoConError(
      `correo_sin_configurar: falta ${falta}. El envío quedó registrado como fallido y no salió nada. ` +
        `Se configura en Supabase (variables de la función «mcp») y en Ajustes → Agentes.`,
    );
  }

  let idDeResend: string | null = null;
  let motivo = '';

  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${RESEND}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: datos.remitente_nombre ? `${datos.remitente_nombre} <${remitente}>` : remitente,
        to: [datos.destinatario],
        subject: correo.asunto,
        text: correo.texto,
      }),
    });
    const cuerpo = (await r.json()) as { id?: string; message?: string; name?: string };
    if (r.ok && typeof cuerpo.id === 'string') idDeResend = cuerpo.id;
    else motivo = `${r.status} ${cuerpo.name ?? ''} ${cuerpo.message ?? ''}`.trim();
  } catch (e) {
    motivo = e instanceof Error ? e.message : String(e);
  }

  if (idDeResend === null) {
    await cerrar({ error: motivo.slice(0, 400) });
    return contenidoConError(
      `resend_no_acepto: ${motivo}. El envío quedó registrado como fallido; puedes reintentarlo.`,
    );
  }

  await cerrar({ resend_id: idDeResend, asunto: correo.asunto });

  return contenido(
    `Enviado a ${datos.destinatario}.\n` +
      `Asunto: ${correo.asunto}\n` +
      (datos.tipo === 'libre'
        ? `Texto aprobado antes de salir.\n`
        : `Plantilla: ${datos.plantilla}\n`) +
      `Id de Resend: ${idDeResend}\n\n` +
      `Un correo enviado no se recoge. Queda registrado en Ajustes → Agentes.\n\n` +
      `--- lo que salió ---\n${correo.texto}`,
    { envio_id: datos.envio_id, resend_id: idDeResend, destinatario: datos.destinatario },
  );
}

Deno.serve(async (peticion: Request): Promise<Response> => {
  if (peticion.method === 'OPTIONS') return new Response('ok', { headers: CABECERAS });

  if (peticion.method !== 'POST') {
    return json(
      {
        error: 'Este punto habla MCP sobre HTTP: manda JSON-RPC 2.0 por POST.',
        documentacion: 'docs/MCP.md',
      },
      405,
    );
  }

  const token = tokenDelEncabezado(peticion.headers.get('authorization'));
  if (token === null) {
    return json(
      fallo(
        null,
        CODIGOS.peticionInvalida,
        'Falta el encabezado «Authorization: Bearer mp_live_…». El token se crea en Ajustes → Agentes.',
      ),
      401,
    );
  }

  let cuerpo: unknown;
  try {
    cuerpo = await peticion.json();
  } catch {
    return json(fallo(null, CODIGOS.peticionInvalida, 'El cuerpo no es JSON.'), 400);
  }

  const hash = await huella(token);
  const que = plan(cuerpo);

  // Una notificación no se contesta. Contestarla con un JSON-RPC válido rompe
  // a los clientes que esperan un 202 sin cuerpo.
  if (que.clase === 'notificacion') return new Response(null, { status: 202, headers: CABECERAS });

  if (que.clase === 'error') return json(fallo(que.id, que.codigo, que.mensaje), 400);

  if (que.clase === 'ping') return json(resultado(que.id, {}));

  if (que.clase === 'initialize') {
    const quien = await ambitosDelToken(hash);
    if (!quien.ok) {
      return json(
        fallo(que.id, CODIGOS.peticionInvalida, `${quien.error}: ${quien.mensaje}`),
        401,
      );
    }
    return json(
      resultado(que.id, {
        protocolVersion: que.version,
        capabilities: { tools: { listChanged: false } },
        serverInfo: {
          name: 'margen-pilot',
          version: VERSION_DEL_PROTOCOLO,
          // Decir en el saludo de qué organización se está hablando evita el
          // error más caro posible: contestar con las cifras de otra empresa.
          title: `Margen Pilot · ${quien.organizacion ?? 'tu organización'}`,
        },
        instructions:
          'Las cifras de este punto son las mismas que ve el dueño en su pantalla. Tres reglas que no se negocian al interpretarlas: ' +
          'dos monedas nunca se suman sin una tasa con su fecha; lo que te deben y lo que debes no se restan; ' +
          'y margen es sobre precio, markup es sobre costo. ' +
          'Si una herramienta te contesta con un error, el mensaje explica qué regla la frenó: no lo intentes por otro camino.',
      }),
    );
  }

  if (que.clase === 'listar') {
    const quien = await ambitosDelToken(hash);
    if (!quien.ok) {
      return json(fallo(que.id, CODIGOS.peticionInvalida, `${quien.error}: ${quien.mensaje}`), 401);
    }
    const ambitos = new Set(quien.ambitos ?? []);
    // Solo lo que este token puede usar. Anunciar una herramienta que va a
    // contestar «ámbito insuficiente» es hacer que el agente lo intente.
    const suyas = catalogoMcp().filter((h) => ambitos.has(POR_NOMBRE.get(h.name)?.ambito ?? ''));
    return json(resultado(que.id, { tools: suyas }));
  }

  // tools/call
  const herramienta = POR_NOMBRE.get(que.herramienta);
  if (!herramienta) {
    return json(
      resultado(
        que.id,
        contenidoConError(
          `herramienta_desconocida: «${que.herramienta}» no existe. Pide la lista con tools/list.`,
        ),
      ),
    );
  }

  // Las dos únicas herramientas que acaban en una llamada a Resend. El resto
  // —`preparar_correo` incluida, que devuelve el texto y no manda nada— va por
  // el camino normal.
  if (
    herramienta.nombre === 'escribirle_al_cliente' ||
    herramienta.nombre === 'enviar_correo_preparado'
  ) {
    return json(resultado(que.id, await mandarCorreo(hash, herramienta.nombre, que.argumentos)));
  }

  const r = await llamar(hash, herramienta.nombre, que.argumentos);

  if (!r.ok) {
    return json(resultado(que.id, contenidoConError(`${r.error}: ${r.mensaje}`)));
  }

  const resumen = resumir(herramienta.nombre, r.datos);
  return json(
    resultado(
      que.id,
      contenido(`${resumen.texto}\n\n(${r.organizacion})`, resumen.datos as Record<string, unknown>),
    ),
  );
});
