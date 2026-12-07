import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { catalogoMcp, HERRAMIENTAS, POR_NOMBRE } from './herramientas';

const RAIZ = fileURLToPath(new URL('../..', import.meta.url));

/**
 * El ámbito de cada herramienta está escrito dos veces —en el catálogo y en
 * `app.mcp_ambito()`— porque la base tiene que poder decir no sin consultar al
 * TypeScript y el catálogo tiene que poder describir los argumentos sin
 * consultar a la base. Lo que impide que se separen es esta prueba: si alguien
 * añade una herramienta en un sitio y no en el otro, falla aquí y no delante
 * de Marcelo.
 */
function ambitosDeLaMigracion(): Map<string, string> {
  const dir = join(RAIZ, 'supabase/migrations');

  // La **última** migración que redefine `app.mcp_ambito()`, no la primera:
  // las migraciones se aplican por orden de nombre y cada `create or replace`
  // pisa a la anterior, así que la que manda en la base es la de más atrás.
  // Buscar por el nombre de un archivo concreto haría que esta prueba siguiera
  // comparando contra una versión vieja en cuanto se añadiera una herramienta.
  const archivo = readdirSync(dir)
    .filter((f) => f.endsWith('.sql'))
    .sort()
    .reverse()
    .find((f) =>
      readFileSync(join(dir, f), 'utf8').includes('create or replace function app.mcp_ambito('),
    );
  expect(archivo, 'alguna migración tiene que definir app.mcp_ambito()').toBeTruthy();

  const sql = readFileSync(join(dir, archivo as string), 'utf8');
  // Desde el `create` y no desde el `revoke`: el `revoke` va después del
  // cuerpo, y cortando ahí no quedaría ningún `when` que leer.
  const desde = sql.indexOf('create or replace function app.mcp_ambito(');
  expect(desde, 'app.mcp_ambito() tiene que existir en la migración').toBeGreaterThan(-1);
  const cuerpo = sql.slice(desde);
  const mapa = new Map<string, string>();
  const re = /when '([a-z_]+)'\s+then '([a-z_]+)'/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(cuerpo)) !== null) mapa.set(m[1] as string, m[2] as string);
  return mapa;
}

describe('el catálogo de herramientas', () => {
  it('no repite ningún nombre', () => {
    expect(new Set(HERRAMIENTAS.map((h) => h.nombre)).size).toBe(HERRAMIENTAS.length);
  });

  it('declara el mismo ámbito que la base para cada herramienta', () => {
    const base = ambitosDeLaMigracion();

    for (const h of HERRAMIENTAS) {
      expect(base.get(h.nombre), `«${h.nombre}» no está en app.mcp_ambito()`).toBe(h.ambito);
    }

    // Y al revés: la base no puede admitir una herramienta que el catálogo no
    // anuncia, salvo las internas que la Edge Function no expone nunca.
    const internas = new Set(['correo_resultado']);
    for (const [nombre] of base) {
      if (internas.has(nombre)) continue;
      expect(POR_NOMBRE.has(nombre), `la base admite «${nombre}» y el catálogo no lo anuncia`).toBe(
        true,
      );
    }
  });

  it('no anuncia al agente las herramientas internas del correo', () => {
    // `correo_resultado` cierra la fila del envío con el id de Resend. La
    // acepta la base y la llama solo la Edge Function: si el agente pudiera
    // llamarla, podría marcar como enviado un correo que no salió.
    expect(POR_NOMBRE.has('correo_resultado')).toBe(false);
  });

  it('pide en «required» solo argumentos que describe', () => {
    for (const h of HERRAMIENTAS) {
      for (const obligatorio of h.esquema.required ?? []) {
        expect(
          Object.keys(h.esquema.properties),
          `${h.nombre} exige «${obligatorio}» y no lo describe`,
        ).toContain(obligatorio);
      }
      expect(h.esquema.additionalProperties, `${h.nombre} admite argumentos sueltos`).toBe(false);
    }
  });

  it('explica en cada descripción qué significa la cifra, no solo qué devuelve', () => {
    // Una descripción corta deja al agente interpretando por su cuenta, y la
    // interpretación por su cuenta es cómo «por cobrar» menos «por pagar»
    // acaba siendo una cifra que no existe en ninguna pantalla.
    for (const h of HERRAMIENTAS) {
      expect(h.descripcion.length, `${h.nombre} tiene una descripción demasiado corta`).toBeGreaterThan(
        80,
      );
    }
  });

  it('da el catálogo en la forma que pide el protocolo', () => {
    const mcp = catalogoMcp();
    expect(mcp).toHaveLength(HERRAMIENTAS.length);
    for (const h of mcp) {
      expect(typeof h.name).toBe('string');
      expect(typeof h.description).toBe('string');
      expect(h.inputSchema.type).toBe('object');
    }
  });

  it('cubre el ciclo entero, lo lee, y una sola herramienta manda correos', () => {
    // Esta lista es la frontera del ámbito «escribir», escrita a mano a
    // propósito: añadir una herramienta que escribe tiene que obligar a tocar
    // este archivo, para que ninguna entre sin que alguien la haya mirado.
    const porAmbito = (a: string) => HERRAMIENTAS.filter((h) => h.ambito === a).map((h) => h.nombre);

    // Las de lectura también van a mano, y por un motivo que costó aprender:
    // faltaba una —leer una cotización— y nadie lo notó hasta que un agente,
    // sin forma de preguntar cuánto sumaba lo que acababa de armar, rehízo la
    // aritmética por su cuenta. Un hueco de lectura no da error: da un número
    // inventado que se parece al bueno.
    expect(porAmbito('leer')).toEqual([
      'cuanto_tengo',
      'cuanto_me_deben',
      'cuanto_debo',
      'me_alcanza',
      'como_voy',
      'cuanto_deja_cada_trabajo',
      'buscar_cliente',
      'mi_catalogo',
      'ver_cotizacion',
      'seguimiento',
    ]);
    expect(porAmbito('escribir')).toEqual([
      'anotar_movimiento',
      'anotar_compra',
      'registrar_cobro',
      'crear_cliente',
      'crear_proveedor',
      'crear_insumo',
      'crear_servicio',
      'agregar_costo_a_servicio',
      'crear_cotizacion',
      'agregar_linea',
      'emitir_cotizacion',
      'mover_cotizacion',
      'poner_cronograma',
      'emitir_documento',
      'anotar_horas',
      'actualizar_trabajo',
      'enlace_de_propuesta',
    ]);
    // Tres, y solo una de las tres manda algo al mundo por su cuenta:
    // `preparar_correo` devuelve el texto y no sale nada, y
    // `enviar_correo_preparado` no recibe texto, solo el identificador de lo
    // que ya se leyó. Esa separación es el permiso, y si un día alguien la
    // junta en una herramienta sola, falla aquí.
    expect(porAmbito('enviar_correo')).toEqual([
      'escribirle_al_cliente',
      'preparar_correo',
      'enviar_correo_preparado',
    ]);
  });

  it('solo «preparar_correo» recibe el texto de un correo', () => {
    // El freno original era que ninguna herramienta recibiera texto: el cuerpo
    // lo escribían tres plantillas fijas. El seguimiento comercial pidió lo
    // contrario, y con razón —un recordatorio de pago y un «lo que conversamos
    // el martes» no son el mismo género—, así que hay exactamente una
    // herramienta que redacta, y está emparejada con otra que envía sin poder
    // tocar el texto. Si un día aparece una segunda que reciba un cuerpo,
    // falla aquí, porque entonces ya no habría un texto que alguien leyó.
    const conTexto = HERRAMIENTAS.filter((h) =>
      Object.keys(h.esquema.properties).some((a) =>
        /^(asunto|cuerpo|mensaje|texto_del_correo)$/.test(a),
      ),
    ).map((h) => h.nombre);
    expect(conTexto).toEqual(['preparar_correo']);

    // Y la que envía no recibe nada más que el identificador del borrador.
    expect(Object.keys(POR_NOMBRE.get('enviar_correo_preparado')!.esquema.properties)).toEqual([
      'borrador',
    ]);
  });

  it('no deja que una herramienta de escritura se cuele como de lectura', () => {
    // Un verbo que crea o cambia algo con ámbito «leer» sería una escritura
    // que el interruptor de la organización no frena. Es el error más fácil de
    // cometer al añadir una herramienta: copiar la de al lado y no mirar.
    const VERBOS = /^(crear|agregar|anotar|registrar|emitir|mover|poner|actualizar|quitar|anular)_/;
    for (const h of HERRAMIENTAS) {
      if (!VERBOS.test(h.nombre)) continue;
      expect(h.ambito, `«${h.nombre}» cambia algo y no puede tener ámbito «leer»`).not.toBe('leer');
    }
  });

  it('ninguna herramienta recibe el destinatario de un correo', () => {
    // El freno que sostiene todo el diseño del correo, y el único que no se ha
    // movido ni se mueve: la dirección sale de la ficha del cliente. El texto
    // lo puede escribir el agente —lo pidió el dueño del negocio y es su
    // decisión—, pero a quién se le manda, no. Una herramienta con un
    // argumento que huela a destinatario sería la puerta por la que un agente
    // le escribe a quien quiera, y ningún «sí» de nadie la vigila: quien
    // aprueba un texto no comprueba la dirección que lo acompaña.
    for (const h of HERRAMIENTAS) {
      for (const arg of Object.keys(h.esquema.properties)) {
        expect(
          // `correo` a secas no está en la lista, y es una distinción que
          // importa: `crear_cliente` lo recibe porque es un dato de la ficha
          // del cliente, no el destino de un mensaje. Poner una dirección en
          // una ficha es describir a quién se le factura; elegir a dónde sale
          // un correo ya escrito es otra cosa.
          /^(destinatario|para|to|correo_destino|cc|bcc|remitente)$/.test(arg),
          `«${h.nombre}» recibe «${arg}», que deja al agente eligiendo a quién escribir`,
        ).toBe(false);
      }
    }
  });
});
