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
  const archivo = readdirSync(dir).find((f) => f.includes('los_agentes_entran_por_una_puerta'));
  expect(archivo, 'la migración del punto MCP tiene que estar en supabase/migrations').toBeTruthy();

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

  it('solo tres herramientas escriben y una sola manda correos', () => {
    const porAmbito = (a: string) => HERRAMIENTAS.filter((h) => h.ambito === a).map((h) => h.nombre);
    expect(porAmbito('escribir')).toEqual([
      'anotar_movimiento',
      'anotar_compra',
      'registrar_cobro',
    ]);
    expect(porAmbito('enviar_correo')).toEqual(['escribirle_al_cliente']);
  });
});
