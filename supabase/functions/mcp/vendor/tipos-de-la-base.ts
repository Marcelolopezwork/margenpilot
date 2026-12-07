// GENERADO POR scripts/vendorizar-mcp.mjs · NO EDITAR AQUÍ.
// Copia de el bloque Enums de src/types/database.ts, con las importaciones reescritas para Deno.
// Se regenera con `npm run vendorizar`; `src/mcp/vendor.test.ts` falla si
// esta copia se queda atrás del original.

type EnumsDeLaBase = {
  account_kind: "bank" | "cash" | "wallet" | "card";
  api_scope: "leer" | "escribir" | "enviar_correo";
  cash_direction: "in" | "out";
  cash_kind:
    | "operating"
    | "transfer"
    | "opening"
    | "owner_draw"
    | "owner_contribution"
    | "loan_in"
    | "loan_repayment"
    | "bank_fee"
    | "tax_payment"
    | "fx_adjustment"
    | "refund";
  category_direction: "in" | "out" | "both";
  cost_item_kind: "role" | "tool" | "external" | "other";
  document_status: "draft" | "open" | "partially_paid" | "paid" | "void";
  document_type:
    "invoice" | "boleta" | "receipt" | "note" | "credit_note" | "other";
  email_estado: "preparado" | "enviado" | "fallo";
  email_template: "factura_vencida" | "cuota_proxima" | "gracias_por_el_pago";
  flow_class:
    "operating" | "non_operating" | "internal_transfer" | "opening";
  fx_rate_kind: "closing" | "official" | "manual";
  membership_role: "owner" | "admin" | "finance" | "commercial" | "viewer";
  membership_status: "invited" | "active" | "suspended";
  quote_status:
    | "draft"
    | "sent"
    | "negotiation"
    | "approved"
    | "rejected"
    | "expired"
    | "void";
  recurrence: "weekly" | "monthly" | "quarterly" | "yearly";
  schedule_status: "planned" | "documented" | "settled" | "cancelled";
  service_kind: "one_off" | "recurring" | "retainer";
  term_kind: "include" | "exclude" | "condition" | "note";
};

export type Enums<T extends keyof EnumsDeLaBase> = EnumsDeLaBase[T];
