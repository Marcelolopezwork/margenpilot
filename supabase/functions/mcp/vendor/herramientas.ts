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
    nombre: 'mi_catalogo',
    ambito: 'leer',
    descripcion:
      'El catálogo de identificadores del negocio: empresas, cuentas de caja, clientes, proveedores, servicios, categorías, insumos, marcas, impuestos, cotizaciones abiertas, trabajos abiertos y cuotas pendientes de documentar. Pide esto **antes** de cualquier herramienta de escritura: todas piden identificadores y este es el único sitio de donde salen. Los costos de los insumos solo vienen si quien creó esta llave puede ver costos; si llegan en nulo no es un error, es que ese rol no los ve.',
    esquema: {
      type: 'object',
      properties: { empresa: EMPRESA },
      additionalProperties: false,
    },
  },
  {
    nombre: 'ver_cotizacion',
    ambito: 'leer',
    descripcion:
      'Lee una cotización: su estado, sus líneas, sus totales, su margen, su cronograma y las condiciones de la empresa. **Los totales no los calcules tú.** El impuesto va línea a línea sobre el neto de cada línea ya redondeado y recién después se suma; sumar primero y aplicar el impuesto al total da otro céntimo, y ese céntimo es el que no cuadra delante del cliente. Aquí vienen tal como los congeló la base al emitir. Si «totales» llega en nulo es que la cotización no tiene ninguna versión emitida, no que valga cero. El margen solo viene si quien creó esta llave puede ver costos.',
    esquema: {
      type: 'object',
      properties: {
        cotizacion: { type: 'string', description: 'Identificador de la cotización.' },
      },
      required: ['cotizacion'],
      additionalProperties: false,
    },
  },
  {
    nombre: 'seguimiento',
    ambito: 'leer',
    descripcion:
      'El pipeline visto desde lo que hay que hacer, en cuatro listas: cotizaciones emitidas que llevan días sin respuesta, facturas vencidas con saldo, cuotas que vienen y todavía no se han facturado, y cotizaciones aprobadas que siguen sin cronograma. De cada cotización viene cuántas veces se abrió el enlace de la propuesta: «se la mandamos hace cuatro días y no la ha abierto» y «la abrió tres veces» son dos conversaciones distintas. Cero vistas no prueba que no la hayan visto, solo que no la abrieron por un enlace de aquí.',
    esquema: {
      type: 'object',
      properties: {
        dias: {
          type: 'integer',
          description: 'Desde cuántos días de silencio contar una cotización. Por omisión, 3.',
        },
      },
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
    nombre: 'crear_cliente',
    ambito: 'escribir',
    descripcion:
      'Da de alta un cliente. El nombre es lo único obligatorio, pero sin RUC no se le puede facturar y sin correo no puede recibir ningún aviso de cobro, así que pídelos antes de crearlo a medias. No crea duplicados por ti: busca primero con «buscar_cliente».',
    esquema: {
      type: 'object',
      properties: {
        nombre: { type: 'string', description: 'Razón social o nombre comercial.' },
        ruc: { type: 'string', description: 'RUC o documento de identidad.' },
        correo: { type: 'string', description: 'A donde llegarían los avisos de cobro.' },
        notas: { type: 'string' },
      },
      required: ['nombre'],
      additionalProperties: false,
    },
  },
  {
    nombre: 'crear_proveedor',
    ambito: 'escribir',
    descripcion:
      'Da de alta un proveedor, para poder anotarle compras. «anotar_compra» también lo crea sola si le pasas un nombre que no existe; esto sirve para darlo de alta con su RUC antes de la primera factura.',
    esquema: {
      type: 'object',
      properties: {
        nombre: { type: 'string' },
        ruc: { type: 'string' },
        correo: { type: 'string' },
        notas: { type: 'string' },
      },
      required: ['nombre'],
      additionalProperties: false,
    },
  },
  {
    nombre: 'crear_insumo',
    ambito: 'escribir',
    descripcion:
      'Da de alta un insumo de costo: lo que se consume al hacer un trabajo. El costo unitario es lo que te cuesta a ti una unidad, nunca lo que cobras: es el número con el que se calcula el margen, y si le pones el precio de venta el margen saldrá cero.',
    esquema: {
      type: 'object',
      properties: {
        nombre: { type: 'string' },
        tipo: {
          type: 'string',
          enum: ['role', 'tool', 'external', 'other'],
          description:
            '«role» una persona de tu equipo, «tool» una herramienta o licencia, «external» un tercero al que subcontratas, «other» lo demás.',
        },
        unidad: { type: 'string', description: 'Hora, día, millar, unidad, mes…' },
        costo_unitario: IMPORTE,
        moneda: { type: 'string', description: 'PEN o USD. Por omisión, PEN.' },
        empresa: { type: 'string', description: 'Identificador de la empresa, si el insumo es solo de una.' },
        notas: { type: 'string' },
      },
      required: ['nombre', 'unidad', 'costo_unitario'],
      additionalProperties: false,
    },
  },
  {
    nombre: 'crear_servicio',
    ambito: 'escribir',
    descripcion:
      'Da de alta un servicio del catálogo, que es lo que después se cotiza. El código no se repite dentro de la misma empresa. El honorario por defecto es el porcentaje que se le suma al costo para llegar al precio; un servicio sin receta de costos se puede cotizar, pero no dirá nada sobre si dejó margen, así que después añádele costos con «agregar_costo_a_servicio».',
    esquema: {
      type: 'object',
      properties: {
        empresa: { type: 'string', description: 'Identificador de la empresa a la que pertenece.' },
        codigo: { type: 'string', description: 'Código corto y único, por ejemplo «DIS-01».' },
        nombre: { type: 'string' },
        categoria: { type: 'string', description: 'Identificador de una categoría de servicio.' },
        tipo: {
          type: 'string',
          enum: ['one_off', 'recurring', 'retainer'],
          description:
            '«one_off» un trabajo y se acaba, «recurring» se repite cada cierto tiempo, «retainer» un fee mensual fijo.',
        },
        periodicidad: { type: 'string', description: 'Solo si se repite: mensual, trimestral…' },
        moneda: { type: 'string', description: 'PEN o USD. Por omisión, PEN.' },
        honorario_pct: {
          type: 'string',
          description: 'Porcentaje sobre el costo, como número: «35» es 35 %.',
        },
        descripcion: { type: 'string' },
      },
      required: ['empresa', 'codigo', 'nombre'],
      additionalProperties: false,
    },
  },
  {
    nombre: 'agregar_costo_a_servicio',
    ambito: 'escribir',
    descripcion:
      'Añade una línea de costo a la receta de un servicio. O le pasas un insumo del catálogo y hereda su unidad, costo y moneda, o describes la línea entera con etiqueta, unidad, costo unitario y moneda. A medias no: una línea sin insumo y sin etiqueta es una cifra que nadie sabe qué es.',
    esquema: {
      type: 'object',
      properties: {
        servicio: { type: 'string', description: 'Identificador del servicio.' },
        insumo: { type: 'string', description: 'Identificador de un insumo del catálogo.' },
        etiqueta: { type: 'string', description: 'Para una línea que no sale del catálogo.' },
        cantidad: { type: 'string', description: 'Cuántas unidades, como número: «8».' },
        unidad: { type: 'string' },
        costo_unitario: IMPORTE,
        moneda: { type: 'string' },
      },
      required: ['servicio', 'cantidad'],
      additionalProperties: false,
    },
  },
  {
    nombre: 'crear_cotizacion',
    ambito: 'escribir',
    descripcion:
      'Abre una cotización en borrador. El número lo pone la base con un candado, no tú: dos cotizaciones a la vez con el mismo número es un problema que no se ve hasta que las dos están firmadas. La moneda, el impuesto y las condiciones de pago salen de la empresa, de lo que esté escrito en su ficha: si ahí no hay condiciones, la propuesta sale sin ellas. Nace vacía y sin valor: hay que ponerle líneas con «agregar_linea» y emitirla con «emitir_cotizacion», y hasta que se emita no tiene total oficial.',
    esquema: {
      type: 'object',
      properties: {
        empresa: { type: 'string', description: 'Identificador de la empresa que cotiza.' },
        cliente: { type: 'string', description: 'Identificador del cliente.' },
        marca: { type: 'string', description: 'Identificador de la marca con la que sale, si hay varias.' },
        validez: { type: 'string', description: 'Hasta cuándo vale la oferta, AAAA-MM-DD.' },
        notas: { type: 'string' },
      },
      required: ['empresa', 'cliente'],
      additionalProperties: false,
    },
  },
  {
    nombre: 'agregar_linea',
    ambito: 'escribir',
    descripcion:
      'Añade una línea a una cotización en borrador, a partir de un servicio del catálogo. El precio y los costos se copian del servicio en ese momento, así que una línea puesta hoy no cambia si mañana cambias el precio del servicio.',
    esquema: {
      type: 'object',
      properties: {
        cotizacion: { type: 'string', description: 'Identificador de la cotización.' },
        servicio: { type: 'string', description: 'Identificador del servicio.' },
        cantidad: { type: 'string', description: 'Cuántas unidades. Por omisión, 1.' },
      },
      required: ['cotizacion', 'servicio'],
      additionalProperties: false,
    },
  },
  {
    nombre: 'emitir_cotizacion',
    ambito: 'escribir',
    descripcion:
      'Congela la cotización en una versión con su huella sha256 y la deja lista para enviar. Lo que se cotizó ya no cambia aunque después cambien los precios del catálogo: es lo que permite comparar, meses más tarde, lo que se prometió contra lo que costó. **No manda ningún correo**, y aun así el estado pasa a «enviada»: así funciona el botón de la pantalla, y la API hace lo mismo a propósito para que las dos cuenten la misma historia del documento. Enviar es otra cosa: «escribirle_al_cliente», y solo si está encendido. El total oficial de la versión sale con «ver_cotizacion».',
    esquema: {
      type: 'object',
      properties: {
        cotizacion: { type: 'string' },
        nota: { type: 'string', description: 'Qué cambió en esta versión, si es una revisión.' },
      },
      required: ['cotizacion'],
      additionalProperties: false,
    },
  },
  {
    nombre: 'mover_cotizacion',
    ambito: 'escribir',
    descripcion:
      'Cambia el estado de una cotización: enviada, en negociación, aprobada, rechazada o caducada. Aprobarla es lo que crea el trabajo y habilita el cronograma de cobro. Anular no está aquí: eso lo hace una persona desde la pantalla.',
    esquema: {
      type: 'object',
      properties: {
        cotizacion: { type: 'string' },
        estado: {
          type: 'string',
          enum: ['draft', 'sent', 'negotiation', 'approved', 'rejected', 'expired'],
        },
        nota: { type: 'string', description: 'Por qué. Queda en la bitácora de la cotización.' },
      },
      required: ['cotizacion', 'estado'],
      additionalProperties: false,
    },
  },
  {
    nombre: 'poner_cronograma',
    ambito: 'escribir',
    descripcion:
      'Define en cuántas cuotas y en qué fechas se cobra una cotización ya aprobada. El orden es obligatorio y la base lo exige: «emitir_cotizacion», después «mover_cotizacion» a «approved», y recién entonces esto; antes de aprobar devuelve «cotizacion_no_aprobada», porque un cronograma es dinero previsto y no se prevé lo que el cliente no aceptó. La suma de las cuotas tiene que dar exactamente el total de la versión emitida —el que devuelve «ver_cotizacion», no uno sumado por ti— o la base lo rechaza. Una cuota ya documentada no se toca. De cada cuota sale después un documento con «emitir_documento».',
    esquema: {
      type: 'object',
      properties: {
        cotizacion: { type: 'string' },
        cuotas: {
          type: 'array',
          description: 'Las cuotas, en orden.',
          items: {
            type: 'object',
            properties: {
              concepto: { type: 'string', description: '«Anticipo 50 %», «Contra entrega»…' },
              importe: IMPORTE,
              vence: { type: 'string', description: 'AAAA-MM-DD.' },
              cuenta: { type: 'string', description: 'Identificador de la cuenta donde se espera el dinero.' },
            },
            required: ['concepto', 'importe'],
          },
        },
      },
      required: ['cotizacion', 'cuotas'],
      additionalProperties: false,
    },
  },
  {
    nombre: 'emitir_documento',
    ambito: 'escribir',
    descripcion:
      'Emite la factura o boleta de una cuota del cronograma. A partir de aquí la cuota deja de ser una previsión y pasa a ser algo que te deben de verdad, así que aparece en «cuanto_me_deben». No manda ningún correo y no cobra nada: cobrar es «registrar_cobro».',
    esquema: {
      type: 'object',
      properties: {
        cuota: { type: 'string', description: 'Identificador de la cuota del cronograma.' },
        tipo: {
          type: 'string',
          enum: ['invoice', 'boleta', 'receipt', 'note', 'other'],
          description: 'Por omisión, «invoice».',
        },
        serie: { type: 'string', description: 'Serie y número, si lo llevas tú.' },
        fecha: { type: 'string', description: 'Fecha de emisión, AAAA-MM-DD.' },
        vence: { type: 'string', description: 'Fecha de vencimiento, AAAA-MM-DD.' },
      },
      required: ['cuota', 'fecha'],
      additionalProperties: false,
    },
  },
  {
    nombre: 'anotar_horas',
    ambito: 'escribir',
    descripcion:
      'Anota tiempo dedicado a un trabajo, en minutos. Las horas son la mitad del margen real: un trabajo que cotizó bien y se comió el triple de horas dejó menos de lo que dice su precio, y eso solo se sabe si alguien las anota. Para quitar un apunte hay que usar la pantalla.',
    esquema: {
      type: 'object',
      properties: {
        trabajo: { type: 'string', description: 'Identificador del trabajo.' },
        quien: { type: 'string', description: 'Nombre de quien dedicó el tiempo.' },
        minutos: { type: 'string', description: 'Minutos, entero y en positivo: «90».' },
        fecha: { type: 'string', description: 'Qué día, AAAA-MM-DD. Por omisión, hoy.' },
        nota: { type: 'string', description: 'En qué se fue el tiempo.' },
      },
      required: ['trabajo', 'quien', 'minutos'],
      additionalProperties: false,
    },
  },
  {
    nombre: 'actualizar_trabajo',
    ambito: 'escribir',
    descripcion:
      'Cambia el nombre, el estado o las notas de un trabajo. Lo que no cambia por aquí es su precio ni su costo esperado: esos salen de la cotización que lo creó, y moverlos a mano rompería la comparación entre lo cotizado y lo real.',
    esquema: {
      type: 'object',
      properties: {
        trabajo: { type: 'string' },
        nombre: { type: 'string' },
        estado: { type: 'string' },
        notas: { type: 'string' },
      },
      required: ['trabajo'],
      additionalProperties: false,
    },
  },
  {
    nombre: 'enlace_de_propuesta',
    ambito: 'escribir',
    descripcion:
      'Da una dirección con la que el cliente puede abrir la propuesta de una cotización emitida sin tener cuenta en el CRM. Enseña precios; no enseña costos ni margen, porque el retrato congelado no los lleva. **La dirección se devuelve una sola vez**: la base guarda su huella, no la dirección, así que si se pierde hay que acuñar otra. Caduca, y se puede anular. Para mandarla por correo no hace falta esto: «preparar_correo» ya pone el enlace dentro del mensaje.',
    esquema: {
      type: 'object',
      properties: {
        cotizacion: { type: 'string', description: 'Identificador de la cotización.' },
        dias: {
          type: 'integer',
          description: 'Cuántos días vale el enlace, de 1 a 180. Por omisión, 30.',
        },
      },
      required: ['cotizacion'],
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
  {
    nombre: 'preparar_correo',
    ambito: 'enviar_correo',
    descripcion:
      'Escribe el correo con el que se le manda a un cliente la propuesta de una cotización emitida, y **no lo manda**: devuelve el asunto y el cuerpo exactos que saldrían. Aquí el texto lo escribes tú, con lo que se haya conversado; lo que no eliges es a quién va —la dirección sale de la ficha del cliente—, ni el enlace a la propuesta, ni la firma: eso lo pone el servidor al final. Un mensaje que traiga una dirección «http» o «www» se rechaza. Enséñale el asunto y el cuerpo a quien manda, palabra por palabra y sin resumirlos, y solo si dice que sí llama a «enviar_correo_preparado». El borrador caduca en un día.',
    esquema: {
      type: 'object',
      properties: {
        cotizacion: { type: 'string', description: 'Identificador de la cotización emitida.' },
        asunto: { type: 'string', description: 'El asunto del correo. Hasta 150 caracteres.' },
        mensaje: {
          type: 'string',
          description:
            'El cuerpo que escribes tú, sin enlaces y sin firma. Hasta 4000 caracteres.',
        },
        dias: {
          type: 'integer',
          description: 'Cuántos días vale el enlace de la propuesta. Por omisión, 30.',
        },
      },
      required: ['cotizacion', 'asunto', 'mensaje'],
      additionalProperties: false,
    },
  },
  {
    nombre: 'enviar_correo_preparado',
    ambito: 'enviar_correo',
    descripcion:
      'Manda un borrador que ya se preparó y que ya se aprobó. **No recibe texto, solo el identificador del borrador**, y eso es a propósito: así el «sí» de quien manda es un sí a un texto que leyó, no a un resumen tuyo. Sale tal cual se preparó. Un correo enviado no se recoge. Si el borrador tiene más de un día, o si se preparó otro de la misma cotización después, hay que volver a prepararlo.',
    esquema: {
      type: 'object',
      properties: {
        borrador: {
          type: 'string',
          description: 'El «borrador_id» que devolvió «preparar_correo».',
        },
      },
      required: ['borrador'],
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
