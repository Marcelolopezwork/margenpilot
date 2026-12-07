// GENERADO POR scripts/vendorizar-mcp.mjs · NO EDITAR AQUÍ.
// Copia de src/mcp/herramientas.ts, con las importaciones reescritas para Deno.
// Se regenera con `npm run vendorizar`; `src/mcp/vendor.test.ts` falla si
// esta copia se queda atrás del original.

/**
 * El catálogo de herramientas que anuncia el punto MCP.
 *
 * Esto es lo que ve un agente cuando pregunta qué puede hacer, así que cada
 * descripción tiene que decir no solo qué devuelve la herramienta sino **qué
 * significa la cifra**. Un agente que no sabe que «por cobrar» y «por pagar»
 * no se restan va a restarlos, y la respuesta que le dé a Marcelo será una
 * cifra que no existe en ninguna pantalla del producto.
 *
 * El ámbito de cada herramienta está escrito dos veces: aquí y en
 * `app.mcp_ambito()`. El que manda es el de la base —si se separan, la base
 * dice no— y `herramientas.test.ts` recorre la migración y falla si no
 * coinciden, que es lo que impide que se separen sin que nadie lo vea.
 */

export type Ambito = 'leer' | 'escribir' | 'enviar_correo';

export interface Herramienta {
  nombre: string;
  ambito: Ambito;
  descripcion: string;
  /** JSON Schema de los argumentos, tal como lo pide el protocolo. */
  esquema: {
    type: 'object';
    properties: Record<string, unknown>;
    required?: string[];
    additionalProperties: false;
  };
}

const EMPRESA = {
  type: 'string',
  description:
    'Identificador de una de tus empresas, para ver solo su libro. Si se omite, salen las dos por separado.',
};

const IMPORTE = {
  type: 'string',
  description:
    'Importe en positivo, con punto decimal y sin separador de miles: «1180.00». El signo lo da la dirección, nunca el número.',
};

export const HERRAMIENTAS: readonly Herramienta[] = [
  {
    nombre: 'cuanto_tengo',
    ambito: 'leer',
    descripcion:
      'El dinero que hay hoy, por moneda y por cuenta. Dos monedas no se suman: cada una va aparte, y no hay un total único. Es el saldo del libro, no el del banco.',
    esquema: { type: 'object', properties: { empresa: EMPRESA }, additionalProperties: false },
  },
  {
    nombre: 'cuanto_me_deben',
    ambito: 'leer',
    descripcion:
      'Las ventas emitidas y sin cobrar del todo, con su antigüedad por tramos (al día, 1-30, 31-60, 61-90, más de 90 días). No se resta de lo que debes: son dos cifras distintas y restarlas esconde las dos.',
    esquema: { type: 'object', properties: { empresa: EMPRESA }, additionalProperties: false },
  },
  {
    nombre: 'cuanto_debo',
    ambito: 'leer',
    descripcion:
      'Las facturas de proveedor sin pagar del todo, con su antigüedad. Para saber el gasto hay que mirar el neto: el impuesto de una compra es crédito fiscal y no es gasto.',
    esquema: { type: 'object', properties: { empresa: EMPRESA }, additionalProperties: false },
  },
  {
    nombre: 'me_alcanza',
    ambito: 'leer',
    descripcion:
      'La proyección de caja de las trece semanas que vienen, por moneda, y la semana en que el saldo cruza a cero si lo cruza. Cuenta los cobros previstos, los gastos fijos, las facturas de proveedor sin pagar y lo previsto de una sola vez. Lo ya cobrado no se cuenta otra vez, y lo atrasado cae en la primera semana señalado como vencido.',
    esquema: { type: 'object', properties: { empresa: EMPRESA }, additionalProperties: false },
  },
  {
    nombre: 'como_voy',
    ambito: 'leer',
    descripcion:
      'El resultado de un periodo por moneda: ingresos y gastos en neto, el resultado y el margen. El impuesto cobrado y el pagado se enseñan aparte porque no son del negocio, y lo no operativo —aportes, retiros, préstamos— tampoco entra en el resultado. Por omisión, el mes en curso.',
    esquema: {
      type: 'object',
      properties: {
        desde: { type: 'string', description: 'Primer día del periodo, AAAA-MM-DD.' },
        hasta: { type: 'string', description: 'Último día del periodo, AAAA-MM-DD.' },
        empresa: EMPRESA,
      },
      additionalProperties: false,
    },
  },
  {
    nombre: 'cuanto_deja_cada_trabajo',
    ambito: 'leer',
    descripcion:
      'Cada trabajo con su margen cotizado y su margen real sobre el mismo precio acordado, lo que deja la hora, los que se están comiendo el margen y los que ya cuestan sin tener nada facturado. Margen es sobre precio; markup es sobre costo, y no son lo mismo.',
    esquema: { type: 'object', properties: { empresa: EMPRESA }, additionalProperties: false },
  },
  {
    nombre: 'buscar_cliente',
    ambito: 'leer',
    descripcion:
      'Busca un cliente por nombre o por RUC y devuelve su identificador, que es lo que piden las demás herramientas. Dice si tiene correo en su ficha, no cuál: el destinatario de un correo no lo eliges tú.',
    esquema: {
      type: 'object',
      properties: { texto: { type: 'string', description: 'Parte del nombre o del RUC.' } },
      additionalProperties: false,
    },
  },
  {
    nombre: 'anotar_movimiento',
    ambito: 'escribir',
    descripcion:
      'Anota un movimiento en el libro de caja: dinero que entró o salió de una cuenta. Anotar no mueve dinero de verdad, registra que se movió. Solo admite movimientos operativos y comisiones bancarias; una apertura de saldo, un retiro del dueño o un traslado entre cuentas propias se anotan a mano porque cambian lo que significa el resultado del mes.',
    esquema: {
      type: 'object',
      properties: {
        cuenta: { type: 'string', description: 'Identificador de la cuenta de caja.' },
        direccion: { type: 'string', enum: ['in', 'out'], description: '«in» si entró, «out» si salió.' },
        importe: IMPORTE,
        concepto: { type: 'string', description: 'Qué fue. Sin concepto no se puede conciliar después.' },
        fecha: { type: 'string', description: 'Fecha valor, AAAA-MM-DD. Por omisión, hoy.' },
        tipo: { type: 'string', enum: ['operating', 'bank_fee'] },
        categoria: { type: 'string', description: 'Identificador de una categoría de gasto o ingreso.' },
        cliente: { type: 'string', description: 'Identificador del cliente, si el movimiento es de uno.' },
        referencia: { type: 'string', description: 'Número de operación del banco, si lo hay.' },
        neto: { type: 'string', description: 'Importe sin impuesto, si se conoce el desglose.' },
        impuesto: { type: 'string', description: 'El impuesto. Neto e impuesto tienen que sumar el importe.' },
        gasto_fijo: { type: 'string', description: 'Identificador del gasto fijo que este pago salda.' },
        trabajo: { type: 'string', description: 'Identificador del trabajo al que se atribuye el costo.' },
      },
      required: ['cuenta', 'direccion', 'importe', 'concepto'],
      additionalProperties: false,
    },
  },
  {
    nombre: 'anotar_compra',
    ambito: 'escribir',
    descripcion:
      'Anota una factura de proveedor. Es gasto el día que llega, no el día que se paga. El impuesto se separa con la tasa de la empresa si no se dice otra; una factura exonerada lleva tasa 0, y un impuesto inventado es crédito fiscal que no tienes.',
    esquema: {
      type: 'object',
      properties: {
        empresa: { type: 'string', description: 'Identificador de la empresa que recibe la factura.' },
        proveedor: { type: 'string', description: 'Nombre del proveedor. Si no existe, se crea.' },
        importe: IMPORTE,
        moneda: { type: 'string', description: 'Código de la moneda: PEN o USD.' },
        tipo: { type: 'string', enum: ['invoice', 'boleta', 'receipt', 'note', 'other'] },
        numero: { type: 'string', description: 'Serie y número de la factura.' },
        fecha: { type: 'string', description: 'Fecha de la factura, AAAA-MM-DD.' },
        vence: { type: 'string', description: 'Fecha de vencimiento, AAAA-MM-DD.' },
        tasa_impuesto: { type: 'string', description: 'Porcentaje de impuesto. «0» para una factura exonerada.' },
        categoria: { type: 'string', description: 'Identificador de la categoría de gasto.' },
        concepto: { type: 'string', description: 'Qué se compró.' },
        trabajo: { type: 'string', description: 'Identificador del trabajo al que se atribuye el costo.' },
      },
      required: ['empresa', 'proveedor', 'importe', 'moneda'],
      additionalProperties: false,
    },
  },
  {
    nombre: 'registrar_cobro',
    ambito: 'escribir',
    descripcion:
      'Registra que entró dinero de una venta: crea el movimiento y lo ata a su documento. Admite cobros parciales. No se puede asignar más de lo que vale el documento ni más de lo que trae el movimiento.',
    esquema: {
      type: 'object',
      properties: {
        documento: { type: 'string', description: 'Identificador del documento de venta que se cobra.' },
        cuenta: { type: 'string', description: 'Identificador de la cuenta donde entró el dinero.' },
        importe: IMPORTE,
        fecha: { type: 'string', description: 'Fecha valor, AAAA-MM-DD. Por omisión, hoy.' },
        referencia: { type: 'string', description: 'Número de operación del banco.' },
        concepto: { type: 'string' },
      },
      required: ['documento', 'cuenta', 'importe'],
      additionalProperties: false,
    },
  },
  {
    nombre: 'escribirle_al_cliente',
    ambito: 'enviar_correo',
    descripcion:
      'Le manda a un cliente uno de tres avisos fijos sobre un documento suyo: recordatorio de factura vencida, aviso de cuota próxima o gracias por el pago. Tú eliges la plantilla y el documento; el texto y el destinatario no se eligen. La dirección sale de la ficha del cliente, los huecos los rellena la base, la plantilla tiene que cuadrar con lo que el documento dice de verdad y el mismo aviso del mismo documento no sale dos veces el mismo día. Un correo enviado no se recoge.',
    esquema: {
      type: 'object',
      properties: {
        documento: { type: 'string', description: 'Identificador del documento de venta.' },
        plantilla: {
          type: 'string',
          enum: ['factura_vencida', 'cuota_proxima', 'gracias_por_el_pago'],
        },
      },
      required: ['documento', 'plantilla'],
      additionalProperties: false,
    },
  },
];

export const POR_NOMBRE: ReadonlyMap<string, Herramienta> = new Map(
  HERRAMIENTAS.map((h) => [h.nombre, h]),
);

/** El catálogo en la forma que pide `tools/list` del protocolo. */
export function catalogoMcp(): {
  name: string;
  description: string;
  inputSchema: Herramienta['esquema'];
}[] {
  return HERRAMIENTAS.map((h) => ({
    name: h.nombre,
    description: h.descripcion,
    inputSchema: h.esquema,
  }));
}
