// GENERADO POR scripts/vendorizar-mcp.mjs · NO EDITAR AQUÍ.
// Copia de el bloque Enums de src/types/database.ts, con las importaciones reescritas para Deno.
// Se regenera con `npm run vendorizar`; `src/mcp/vendor.test.ts` falla si
// esta copia se queda atrás del original.

type EnumsDeLaBase = {
  [_ in never]: never;
};

export type Enums<T extends keyof EnumsDeLaBase> = EnumsDeLaBase[T];
