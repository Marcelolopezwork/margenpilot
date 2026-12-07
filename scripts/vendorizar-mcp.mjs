#!/usr/bin/env node
/**
 * Copia a `supabase/functions/mcp/vendor/` los módulos puros que comparten la
 * aplicación y el punto MCP.
 *
 * Por qué hay una copia y no un `import`. La Edge Function corre en Deno, que
 * exige la extensión en las rutas relativas (`./money.ts`); la aplicación es
 * TypeScript de Vite, donde `allowImportingTsExtensions` está en false y las
 * rutas van sin extensión. Las dos cosas no caben en el mismo archivo, y el
 * despliegue de Supabase solo empaqueta lo que hay dentro de la carpeta de la
 * función.
 *
 * La alternativa era escribir dos veces la aritmética —las trece semanas, el
 * resultado del periodo, los dos márgenes de un trabajo—, y entonces el agente
 * y la pantalla darían cifras distintas el día que alguien arreglara una sola.
 * Así hay **una** fuente, una copia mecánica y una prueba que falla si la copia
 * se queda atrás.
 *
 *   node scripts/vendorizar-mcp.mjs              escribe las copias
 *   node scripts/vendorizar-mcp.mjs --comprobar  falla si están desfasadas
 */

import { mkdirSync, readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const DESTINO = join(RAIZ, 'supabase/functions/mcp/vendor');

/** Qué se copia. El nombre del destino es el del archivo, todo en plano. */
const FUENTES = [
  'src/lib/money.ts',
  'src/lib/format.ts',
  'src/pages/finanzas/proyeccion.ts',
  'src/pages/analisis/resultado.ts',
  'src/pages/analisis/trabajo.ts',
  'src/mcp/herramientas.ts',
  'src/mcp/protocolo.ts',
  'src/mcp/plantillas.ts',
  'src/mcp/resumenes.ts',
];

/**
 * `src/types/database.ts` no se copia: son cuatro mil líneas de tipos de toda
 * la base para usar dos enumeraciones. Se genera un archivo con el bloque
 * `Enums` recortado del original, así que tampoco hay dos listas de valores
 * que puedan discrepar.
 */
const TIPOS = 'tipos-de-la-base.ts';

const DISPONIBLES = new Set([...FUENTES.map((f) => basename(f, '.ts')), basename(TIPOS, '.ts')]);

function cabecera(origen) {
  return (
    `// GENERADO POR scripts/vendorizar-mcp.mjs · NO EDITAR AQUÍ.\n` +
    `// Copia de ${origen}, con las importaciones reescritas para Deno.\n` +
    `// Se regenera con \`npm run vendorizar\`; \`src/mcp/vendor.test.ts\` falla si\n` +
    `// esta copia se queda atrás del original.\n\n`
  );
}

/** Reescribe cada ruta relativa a `./<archivo>.ts`, que es lo que pide Deno. */
function reescribir(texto, origen) {
  return texto.replace(
    /(\bfrom\s+|\bimport\s+)(['"])(\.[^'"]+)\2/g,
    (entero, antes, cita, ruta) => {
      const nombre = basename(ruta);
      if (nombre === 'database') return `${antes}${cita}./${basename(TIPOS, '.ts')}.ts${cita}`;
      if (!DISPONIBLES.has(nombre)) {
        console.error(
          `\n${origen} importa «${ruta}», que no está en la lista de módulos copiados.\n` +
            `Añádelo a FUENTES en scripts/vendorizar-mcp.mjs o quita la dependencia:\n` +
            `si se queda así, la Edge Function no encontrará el módulo al desplegarse.\n`,
        );
        process.exit(2);
      }
      return `${antes}${cita}./${nombre}.ts${cita}`;
    },
  );
}

/** El bloque `Enums` del archivo de tipos, envuelto en el ayudante que usan los módulos. */
function tiposDeLaBase() {
  const texto = readFileSync(join(RAIZ, 'src/types/database.ts'), 'utf8').split('\n');
  const inicio = texto.findIndex((l) => l === '    Enums: {');
  if (inicio < 0) throw new Error('no se encontró el bloque Enums en src/types/database.ts');
  const fin = texto.findIndex((l, i) => i > inicio && l === '    };');
  if (fin < 0) throw new Error('el bloque Enums no cierra');

  const cuerpo = texto
    .slice(inicio + 1, fin)
    .map((l) => l.replace(/^ {4}/, ''))
    .join('\n');

  return (
    cabecera('el bloque Enums de src/types/database.ts') +
    `type EnumsDeLaBase = {\n${cuerpo}\n};\n\n` +
    `export type Enums<T extends keyof EnumsDeLaBase> = EnumsDeLaBase[T];\n`
  );
}

function esperado() {
  const salida = new Map();
  for (const fuente of FUENTES) {
    const texto = readFileSync(join(RAIZ, fuente), 'utf8');
    salida.set(basename(fuente), cabecera(fuente) + reescribir(texto, fuente));
  }
  salida.set(TIPOS, tiposDeLaBase());
  return salida;
}

const copias = esperado();
const comprobar = process.argv.includes('--comprobar');

if (comprobar) {
  const problemas = [];
  const presentes = existsSync(DESTINO) ? new Set(readdirSync(DESTINO)) : new Set();

  for (const [nombre, contenido] of copias) {
    presentes.delete(nombre);
    const ruta = join(DESTINO, nombre);
    if (!existsSync(ruta)) problemas.push(`falta ${nombre}`);
    else if (readFileSync(ruta, 'utf8') !== contenido) problemas.push(`${nombre} está desfasado`);
  }
  for (const sobra of presentes) problemas.push(`${sobra} sobra en vendor/`);

  if (problemas.length > 0) {
    console.error(
      `Las copias de supabase/functions/mcp/vendor/ no coinciden con sus originales:\n` +
        problemas.map((p) => `  · ${p}`).join('\n') +
        `\n\nEjecuta: npm run vendorizar\n`,
    );
    process.exit(1);
  }
  console.log(`vendor/ al día · ${copias.size} archivos`);
} else {
  mkdirSync(DESTINO, { recursive: true });
  for (const [nombre, contenido] of copias) writeFileSync(join(DESTINO, nombre), contenido);
  console.log(`vendor/ regenerado · ${copias.size} archivos`);
}
