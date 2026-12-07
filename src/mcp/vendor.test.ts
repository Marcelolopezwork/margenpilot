import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const RAIZ = fileURLToPath(new URL('../..', import.meta.url));

/**
 * La Edge Function no puede importar `src/` —Deno exige la extensión en las
 * rutas relativas y el despliegue solo empaqueta lo que hay dentro de la
 * carpeta de la función—, así que `supabase/functions/mcp/vendor/` es una
 * copia mecánica de los módulos puros que comparte con la aplicación.
 *
 * Una copia que nadie vigila se queda atrás, y el día que se quede atrás el
 * agente dará una cifra distinta de la que ve Marcelo en la pantalla. Esta
 * prueba es lo único que lo impide: regenera las copias en memoria y falla si
 * no coinciden con las del disco.
 */
describe('las copias de la Edge Function', () => {
  it('están al día con sus originales', () => {
    try {
      const salida = execFileSync('node', ['scripts/vendorizar-mcp.mjs', '--comprobar'], {
        cwd: RAIZ,
        encoding: 'utf8',
      });
      expect(salida).toContain('al día');
    } catch (e) {
      const error = e as { stderr?: string; stdout?: string };
      throw new Error(
        `Las copias de supabase/functions/mcp/vendor/ no coinciden con src/.\n` +
          `Ejecuta «npm run vendorizar» y vuelve a probar.\n\n` +
          `${error.stderr ?? error.stdout ?? String(e)}`,
      );
    }
  });
});
