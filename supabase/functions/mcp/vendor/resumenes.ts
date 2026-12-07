// GENERADO POR scripts/vendorizar-mcp.mjs · NO EDITAR AQUÍ.
// Copia de src/mcp/resumenes.ts, con las importaciones reescritas para Deno.
// Se regenera con `npm run vendorizar`; `src/mcp/vendor.test.ts` falla si
// esta copia se queda atrás del original.

import { formatoFecha } from './format.ts';
import {
  add,
  currencyOf,
  format,
  fromRow,
  subtract,
  toDb,
  zero,
  type CurrencyCode,
  type Money,
} from './money.ts';
import {
  lunesDe,
  monedasConMovimiento,
  proyeccion,
  saldoProyectado,
  salidasDeCompras,
  salidasEsperadas,
  salidasPrevistas,
  sumarSemanas,
  type CuotaEsperada,
  type GastoRecurrente,
  type PagoRegistrado,
  type PrevistoPorSalir,
  type SalidaEsperada,
} from './proyeccion.ts';
import { resultadoPorMoneda, type Hecho } from './resultado.ts';
import {
  conMargen,
  conCostoYSinFacturar,
  enHoras,
  porLoQueDejaLaHora,
  seComenElMargen,
  type MargenEnBase,
  type TiempoEnBase,
  type TrabajoEnBase,
} from './trabajo.ts';

/**
 * De las filas que manda la base al texto que lee un agente.
 *
 * La regla que gobierna este archivo: **aquí no se calcula nada que ya esté
 * calculado en otro sitio.** Las trece semanas las reparte `proyeccion()`, el
 * resultado del periodo lo arma `resultadoPorMoneda()`, los dos márgenes de un
 * trabajo los saca `conMargen()`. Son las mismas funciones que dibujan las
 * pantallas, con sus pruebas detrás, así que el agente y Marcelo no pueden
 * ver dos cifras distintas de lo mismo.
 *
 * Lo único propio de aquí es la redacción: qué frase resume una lista y en qué
 * orden. Y una decisión sobre la forma: cada herramienta devuelve **texto**
 * además de los datos, porque un modelo lee mejor «te deben S/ 4,380.00, de
 * los cuales S/ 1,180.00 llevan más de 90 días» que un array de objetos, y
 * porque el texto lleva dentro las advertencias que la cifra sola no tiene
 * —que dos monedas no se suman, que lo que te deben no se resta de lo que
 * debes—.
 */

export interface Resumen {
  texto: string;
  datos: unknown;
}

function sinNada(que: string): string {
  return `No hay ${que}.`;
}

function dinero(valor: string | number, moneda: string): Money | null {
  try {
    return fromRow(valor, currencyOf(moneda));
  } catch {
    return null;
  }
}

/** Agrupa importes por moneda sin sumar nunca dos monedas distintas (INV-10). */
function porMoneda(filas: readonly { moneda: string; importe: string }[]): Map<CurrencyCode, Money> {
  const total = new Map<CurrencyCode, Money>();
  for (const fila of filas) {
    const m = dinero(fila.importe, fila.moneda);
    if (!m) continue;
    const antes = total.get(m.currency);
    total.set(m.currency, antes ? add(antes, m) : m);
  }
  return total;
}

function listaDeMonedas(total: Map<CurrencyCode, Money>): string {
  return [...total.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, m]) => format(m, { showCode: true }))
    .join(' y ');
}

/* ------------------------------------------------------------------ caja */

interface FilaDeCuenta {
  cuenta: string;
  banco: string | null;
  empresa: string;
  moneda: string;
  saldo: string;
  ultimo_movimiento: string | null;
}

export function resumirCaja(datos: { cuentas?: readonly FilaDeCuenta[] }): Resumen {
  const cuentas = datos.cuentas ?? [];
  if (cuentas.length === 0) return { texto: sinNada('ninguna cuenta abierta'), datos };

  const total = porMoneda(cuentas.map((c) => ({ moneda: c.moneda, importe: c.saldo })));

  const lineas = cuentas.map((c) => {
    const m = dinero(c.saldo, c.moneda);
    const cuanto = m ? format(m) : `${c.saldo} ${c.moneda}`;
    const visto = c.ultimo_movimiento
      ? `último movimiento el ${formatoFecha(c.ultimo_movimiento)}`
      : 'sin movimientos';
    return `· ${c.cuenta} (${c.empresa}, ${c.moneda}): ${cuanto} — ${visto}`;
  });

  return {
    texto:
      `Hoy hay ${listaDeMonedas(total)}.\n` +
      `Cada moneda va aparte: no existe un total único sin una tasa de cambio con su fecha.\n\n` +
      lineas.join('\n'),
    datos,
  };
}

/* --------------------------------------------------------------- cartera */

interface FilaDeDocumento {
  documento_id: string;
  numero: string | null;
  cliente?: string;
  proveedor?: string;
  empresa: string;
  emitido: string;
  vence: string | null;
  moneda: string;
  total: string;
  pendiente: string;
  estado: string;
}

/** Los tramos de antigüedad, contados desde el vencimiento o, sin él, desde la emisión. */
export const TRAMOS = ['al día', '1 a 30 días', '31 a 60 días', '61 a 90 días', 'más de 90 días'] as const;

export function tramoDe(documento: { vence: string | null; emitido: string }, hoy: string): string {
  const referencia = documento.vence ?? documento.emitido;
  const dias = Math.floor(
    (Date.parse(`${hoy}T00:00:00Z`) - Date.parse(`${referencia}T00:00:00Z`)) / 86_400_000,
  );
  if (dias <= 0) return TRAMOS[0];
  if (dias <= 30) return TRAMOS[1];
  if (dias <= 60) return TRAMOS[2];
  if (dias <= 90) return TRAMOS[3];
  return TRAMOS[4];
}

export function resumirCartera(
  datos: { hoy?: string; documentos?: readonly FilaDeDocumento[] },
  lado: 'deben' | 'debo',
): Resumen {
  const docs = datos.documentos ?? [];
  const hoy = datos.hoy ?? new Date().toISOString().slice(0, 10);

  if (docs.length === 0) {
    return {
      texto: lado === 'deben' ? 'No te deben nada.' : 'No debes nada a ningún proveedor.',
      datos,
    };
  }

  const total = porMoneda(docs.map((d) => ({ moneda: d.moneda, importe: d.pendiente })));

  // Por tramo y por moneda: un tramo que mezclara soles con dólares sería una
  // cifra que no significa nada.
  const tramos = new Map<string, Map<CurrencyCode, Money>>();
  for (const d of docs) {
    const tramo = tramoDe(d, hoy);
    const grupo = tramos.get(tramo) ?? new Map<CurrencyCode, Money>();
    const m = dinero(d.pendiente, d.moneda);
    if (m) {
      const antes = grupo.get(m.currency);
      grupo.set(m.currency, antes ? add(antes, m) : m);
    }
    tramos.set(tramo, grupo);
  }

  const porTramo = TRAMOS.filter((t) => tramos.has(t)).map(
    (t) => `· ${t}: ${listaDeMonedas(tramos.get(t) ?? new Map())}`,
  );

  const quien = (d: FilaDeDocumento) => d.cliente ?? d.proveedor ?? 'sin nombre';
  const detalle = docs.slice(0, 25).map((d) => {
    const pendiente = dinero(d.pendiente, d.moneda);
    const total = dinero(d.total, d.moneda);
    return (
      `· ${d.numero ?? 'sin número'} · ${quien(d)} · ` +
      `${pendiente ? format(pendiente) : `${d.pendiente} ${d.moneda}`} pendiente de ` +
      `${total ? format(total) : `${d.total} ${d.moneda}`} · ` +
      `${d.vence ? `vence el ${formatoFecha(d.vence)}` : 'sin plazo'} · ` +
      `${tramoDe(d, hoy)} · id ${d.documento_id}`
    );
  });

  const encabezado =
    lado === 'deben'
      ? `Te deben ${listaDeMonedas(total)} en ${docs.length} documento(s).\n` +
        `Esto no se resta de lo que debes: son dos cifras distintas y restarlas esconde las dos.`
      : `Debes ${listaDeMonedas(total)} en ${docs.length} factura(s) de proveedor.\n` +
        `El impuesto va dentro de estas cifras porque es lo que hay que pagar; para saber el gasto, mira el neto.`;

  return {
    texto:
      `${encabezado}\n\nPor antigüedad:\n${porTramo.join('\n')}\n\n` +
      `Documentos${docs.length > 25 ? ' (los 25 más antiguos)' : ''}:\n${detalle.join('\n')}`,
    datos,
  };
}

/* ------------------------------------------------------- trece semanas */

export interface InsumosDeCaja {
  hoy?: string;
  saldos?: readonly { moneda: string; saldo: string }[];
  cuotas?: readonly {
    id: string;
    label: string;
    direction: string;
    due_date: string;
    amount: string;
    currency_code: string;
    status: CuotaEsperada['status'];
    cobrado: string;
  }[];
  gastos?: readonly (Omit<GastoRecurrente, 'recorded_on'> & { recorded_on: string })[];
  pagos_de_gastos?: readonly PagoRegistrado[];
  compras?: readonly {
    id: string;
    concepto: string;
    issue_date: string;
    due_date: string | null;
    currency_code: string;
    pendiente: string;
  }[];
}

/**
 * Las trece semanas, con el mismo reparto que la pantalla de Inicio.
 *
 * El mapeo de filas a las formas que pide `proyeccion()` está escrito aquí y
 * también en `Home.tsx`, y conviene saberlo: la **aritmética** —las siete
 * reglas de la proyección— está escrita una sola vez y tiene sus pruebas; lo
 * que se repite es el mapeo. Si alguien cambia una consulta y se olvida de
 * este archivo, el agente dará una cifra distinta de la pantalla, y para eso
 * está `resumenes.test.ts`, que lo fija con las mismas filas.
 */
export function resumirSemanas(datos: InsumosDeCaja): Resumen {
  const hoy = datos.hoy ?? new Date().toISOString().slice(0, 10);
  const items = datos.cuotas ?? [];

  const esperadas: CuotaEsperada[] = items
    .filter((c) => c.direction !== 'out')
    .map((c) => ({
      due_date: c.due_date,
      amount: String(c.amount),
      currency_code: c.currency_code,
      status: c.status,
      cobrado: c.cobrado,
    }));

  const previstosQueSalen: PrevistoPorSalir[] = items
    .filter((c) => c.direction === 'out')
    .map((c) => {
      let pendiente = String(c.amount);
      try {
        const moneda = currencyOf(c.currency_code);
        pendiente = toDb(subtract(fromRow(c.amount, moneda), fromRow(c.cobrado, moneda)));
      } catch {
        pendiente = String(c.amount);
      }
      return {
        id: c.id,
        label: c.label,
        due_date: c.due_date,
        currency_code: c.currency_code,
        pendiente,
      };
    });

  // La ventana arranca trece semanas atrás para que lo atrasado entre en la
  // proyección: la primera semana se lo queda y lo señala.
  const primera = lunesDe(hoy);
  const salidas: SalidaEsperada[] = [
    ...salidasEsperadas(
      (datos.gastos ?? []).map((g) => ({ ...g })),
      datos.pagos_de_gastos ?? [],
      sumarSemanas(primera, -13),
      sumarSemanas(primera, 13),
    ),
    ...salidasPrevistas(previstosQueSalen),
    ...salidasDeCompras(datos.compras ?? []),
  ];

  const saldoHoy = new Map<CurrencyCode, Money>();
  for (const s of datos.saldos ?? []) {
    const m = dinero(s.saldo, s.moneda);
    if (m) saldoHoy.set(m.currency, m);
  }

  const monedas = monedasConMovimiento(esperadas, salidas);
  if (monedas.length === 0) {
    return {
      texto:
        'No hay nada previsto en las trece semanas que vienen: ni cobros, ni gastos fijos, ni facturas por pagar.',
      datos: { hoy, monedas: [] },
    };
  }

  const veredictos = monedas.map((moneda) => {
    const semanas = proyeccion(esperadas, salidas, moneda, hoy);
    const inicial = saldoHoy.get(moneda) ?? zero(moneda);
    const saldos = saldoProyectado(inicial, semanas);
    const i = saldos.findIndex((x) => x.minor < 0n);
    return {
      moneda,
      saldoHoy: inicial,
      cierre: saldos[saldos.length - 1] ?? inicial,
      enRojo: i >= 0 ? { desde: semanas[i]?.desde ?? '', saldo: saldos[i] as Money } : null,
      semanas: semanas.map((s, n) => ({
        desde: s.desde,
        entra: s.entra,
        sale: s.sale,
        neto: s.neto,
        saldo: saldos[n] as Money,
        vencido: s.entraVencido.minor !== 0n || s.saleVencido.minor !== 0n,
      })),
    };
  });

  const texto = veredictos
    .map((v) => {
      const cabeza =
        `${v.moneda}: hoy ${format(v.saldoHoy)}, y en trece semanas ${format(v.cierre)}.` +
        (v.enRojo
          ? `\n  ATENCIÓN: la caja cruza a negativo en la semana del ${formatoFecha(v.enRojo.desde)}, con ${format(v.enRojo.saldo)}.`
          : '\n  No cruza a negativo en ninguna de las trece semanas.');
      const filas = v.semanas
        .map(
          (s) =>
            `  · semana del ${s.desde}: entra ${format(s.entra)}, sale ${format(s.sale)}, ` +
            `queda ${format(s.saldo)}${s.vencido ? ' (incluye vencido)' : ''}`,
        )
        .join('\n');
      return `${cabeza}\n${filas}`;
    })
    .join('\n\n');

  return {
    texto,
    datos: {
      hoy,
      monedas: veredictos.map((v) => ({
        moneda: v.moneda,
        saldo_hoy: toDb(v.saldoHoy),
        saldo_en_trece_semanas: toDb(v.cierre),
        cruza_a_negativo: v.enRojo ? { semana: v.enRojo.desde, saldo: toDb(v.enRojo.saldo) } : null,
        semanas: v.semanas.map((s) => ({
          desde: s.desde,
          entra: toDb(s.entra),
          sale: toDb(s.sale),
          neto: toDb(s.neto),
          saldo: toDb(s.saldo),
          incluye_vencido: s.vencido,
        })),
      })),
    },
  };
}

/* ------------------------------------------------------------ resultado */

export function resumirResultado(datos: {
  desde?: string;
  hasta?: string;
  hechos?: readonly Hecho[];
}): Resumen {
  const hechos = datos.hechos ?? [];
  const periodo = `del ${formatoFecha(datos.desde ?? '')} al ${formatoFecha(datos.hasta ?? '')}`;

  if (hechos.length === 0) {
    return { texto: `No hay ninguna operación ${periodo}.`, datos: { ...datos, hechos: [] } };
  }

  const resultados = resultadoPorMoneda(hechos);

  const texto = resultados
    .map((r) => {
      const margen = r.margen === null ? 'sin ingresos, no hay margen' : `margen ${r.margen.toFixed(1)} %`;
      return (
        `${r.moneda}, ${periodo}:\n` +
        `  · ingresos (neto): ${format(r.ingresos)}\n` +
        `  · gastos (neto): ${format(r.gastos)}\n` +
        `  · resultado: ${format(r.resultado)} — ${margen}\n` +
        `  · impuesto cobrado ${format(r.igvCobrado)} y pagado ${format(r.igvPagado)}, ` +
        `que no son del negocio y no entran en el resultado\n` +
        `  · no operativo (aportes, retiros, préstamos): ${format(r.noOperativo)}, aparte del resultado`
      );
    })
    .join('\n\n');

  return {
    texto,
    datos: {
      desde: datos.desde,
      hasta: datos.hasta,
      por_moneda: resultados.map((r) => ({
        moneda: r.moneda,
        ingresos_neto: toDb(r.ingresos),
        gastos_neto: toDb(r.gastos),
        resultado: toDb(r.resultado),
        margen_pct: r.margen,
        impuesto_cobrado: toDb(r.igvCobrado),
        impuesto_pagado: toDb(r.igvPagado),
        no_operativo: toDb(r.noOperativo),
        hechos: r.hechos,
      })),
    },
  };
}

/* ------------------------------------------------------------- trabajos */

export function resumirTrabajos(datos: {
  trabajos?: readonly TrabajoEnBase[];
  margenes?: readonly MargenEnBase[];
  tiempos?: readonly TiempoEnBase[];
  clientes?: Record<string, string>;
}): Resumen {
  const trabajos = conMargen(datos.trabajos ?? [], datos.margenes ?? [], datos.tiempos ?? []);
  if (trabajos.length === 0) {
    return {
      texto:
        'No hay ningún trabajo. Un trabajo nace al aprobar una cotización: es una línea de la versión aceptada.',
      datos,
    };
  }

  const nombre = (id: string) => datos.clientes?.[id] ?? 'cliente sin nombre';

  const lineas = trabajos.map((t) => {
    const cotizado = t.margenCotizado === null ? 'sin margen cotizado' : `cotizado ${t.margenCotizado.toFixed(1)} %`;
    const real = t.margenReal === null ? 'real todavía no se sabe' : `real ${t.margenReal.toFixed(1)} %`;
    const hora = t.porHora ? `, ${format(t.porHora)} por hora (${enHoras(t.minutos)})` : '';
    return (
      `· ${t.nombre} · ${nombre(t.clienteId)} · acordado ${format(t.acordado)} · ` +
      `${cotizado}, ${real}${hora} · ${t.estado} · id ${t.id}`
    );
  });

  const comen = seComenElMargen(trabajos);
  const sinFacturar = conCostoYSinFacturar(trabajos);
  const porHora = porLoQueDejaLaHora(trabajos);

  const avisos: string[] = [];
  if (comen.length > 0) {
    avisos.push(
      `Se están comiendo el margen (el real cayó por debajo del cotizado):\n` +
        comen
          .map(
            (t) =>
              `  · ${t.nombre}: cotizado ${t.margenCotizado?.toFixed(1) ?? '—'} %, real ${t.margenReal?.toFixed(1) ?? '—'} %`,
          )
          .join('\n'),
    );
  }
  if (sinFacturar.length > 0) {
    avisos.push(
      `Ya cuestan y no tienen nada facturado:\n` +
        sinFacturar.map((t) => `  · ${t.nombre}: ${format(t.costo)} de costo`).join('\n'),
    );
  }
  const peor = porHora[0];
  if (peor && peor.porHora) {
    avisos.push(
      `Lo que deja la hora, de menos a más: el que menos deja es «${peor.nombre}», ` +
        `con ${format(peor.porHora)} por hora. Un trabajo con buen margen y muchas ` +
        `horas puede dejar menos por hora que uno con margen flojo hecho en un rato.`,
    );
  }

  return {
    texto: `${trabajos.length} trabajo(s):\n${lineas.join('\n')}` +
      (avisos.length > 0 ? `\n\n${avisos.join('\n\n')}` : '') +
      `\n\nMargen es sobre precio, nunca sobre costo. Los dos márgenes se calculan sobre el mismo precio acordado, así que restarlos da puntos que significan algo.`,
    datos,
  };
}

/* ------------------------------------------------------------- clientes */

export function resumirClientes(datos: {
  clientes?: readonly { cliente_id: string; nombre: string; ruc: string | null; tiene_correo: boolean; activo: boolean }[];
}): Resumen {
  const clientes = datos.clientes ?? [];
  if (clientes.length === 0) return { texto: 'Ningún cliente coincide con esa búsqueda.', datos };

  return {
    texto: clientes
      .map(
        (c) =>
          `· ${c.nombre}${c.ruc ? ` · ${c.ruc}` : ''} · ` +
          `${c.tiene_correo ? 'tiene correo en su ficha' : 'sin correo en su ficha'}` +
          `${c.activo ? '' : ' · inactivo'} · id ${c.cliente_id}`,
      )
      .join('\n'),
    datos,
  };
}

/* ------------------------------------------------------------ escritura */

export function resumirEscritura(herramienta: string, datos: Record<string, unknown>): Resumen {
  const dicho = (clave: string) => String(datos[clave] ?? '');

  switch (herramienta) {
    case 'anotar_movimiento':
      return {
        texto:
          `Anotado: ${dicho('direccion') === 'in' ? 'entrada' : 'salida'} de ` +
          `${dicho('importe')} ${dicho('moneda')} el ${dicho('fecha')} — «${dicho('concepto')}».\n` +
          `Queda en el libro de caja y en la bitácora. Anotar no mueve dinero de verdad: ` +
          `registra que se movió.`,
        datos,
      };
    case 'anotar_compra':
      return {
        texto:
          `Anotada la compra ${dicho('numero') || 'sin número'} por ` +
          `${dicho('total')} ${dicho('moneda')} (neto ${dicho('neto')}, impuesto ${dicho('impuesto')}).\n` +
          `Es gasto desde hoy, no desde el día que se pague. El impuesto es crédito fiscal y no gasto.`,
        datos,
      };
    case 'registrar_cobro':
      return {
        texto:
          `Registrado el cobro de ${dicho('importe')} ${dicho('moneda')} el ${dicho('fecha')}, ` +
          `atado a su documento.`,
        datos,
      };

    case 'enlace_de_propuesta':
      return {
        texto:
          `Enlace de la propuesta ${dicho('numero')} (versión ${dicho('version')}):\n` +
          `${dicho('url')}\n\n` +
          `Caduca el ${dicho('caduca')}. Esto se enseña UNA vez: la base guarda su huella, ` +
          `no el enlace, así que si se pierde hay que acuñar otro. Quien lo tenga ve los ` +
          `precios; no ve costos ni margen.`,
        datos,
      };

    // El texto completo va en el resumen y no solo en los datos, y es la pieza
    // que sostiene todo el permiso: quien aprueba tiene que poder leer lo que
    // va a salir sin que nadie se lo cuente con sus palabras.
    case 'preparar_correo':
      return {
        texto:
          `PREPARADO, SIN ENVIAR. Enséñale esto tal cual a quien manda, sin resumirlo, ` +
          `y solo si dice que sí llama a «enviar_correo_preparado» con el borrador ` +
          `${dicho('borrador_id')}.\n\n` +
          `Para: ${dicho('cliente')} <${dicho('destinatario')}>\n` +
          `Asunto: ${dicho('asunto')}\n` +
          `--- cuerpo, palabra por palabra ---\n${dicho('cuerpo')}\n` +
          `--- fin del cuerpo ---\n\n` +
          `El borrador caduca en un día. Lo que salga será exactamente este texto.`,
        datos,
      };

    // `enviar_correo_preparado` no aparece aquí a propósito: no pasa por este
    // resumen. Su respuesta la escribe `mandarCorreo` en la Edge Function,
    // que es la única que sabe si Resend aceptó.

    default:
      return { texto: 'Hecho.', datos };
  }
}
