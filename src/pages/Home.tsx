import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useHechosDelPeriodo } from '../app/consultas';
import { puedeEscribirDinero, useOrg, useOrgElegida } from '../app/org-context';
import { mensajeDeError } from '../lib/errors';
import { formatoFecha } from '../lib/format';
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
} from '../lib/money';
import { requireSupabase } from '../lib/supabase';
import { Aviso, Boton, Cargando, Etiqueta, Tarjeta } from '../components/ui';
import { FiltradoPor } from '../components/piezas';
import { asignadoPorCuota, cobradoPorDocumento } from './finanzas/cobrado';
import { diasDeAtraso, enRojo, pendienteDe, porMoneda, vencido } from './finanzas/cartera';
import type { DocumentoEnCartera } from './finanzas/cartera';
import {
  lunesDe,
  monedasConMovimiento,
  proyeccion,
  salidasDeCompras,
  salidasEsperadas,
  salidasPrevistas,
  type PrevistoPorSalir,
  saldoProyectado,
  sumarSemanas,
} from './finanzas/proyeccion';
import type { CuotaEsperada, GastoRecurrente, PagoRegistrado } from './finanzas/proyeccion';
import Barras from './analisis/Barras';
import BarrasH from './analisis/BarrasH';
import Semanas from './analisis/Semanas';
import { ingresosPorCliente, rangoDe, seriePorMes } from './analisis/resultado';

/**
 * Inicio es la pantalla de las ocho de la mañana: cuánto tengo, quién me debe
 * y qué conviene hacer hoy. Tres preguntas, en ese orden, que es el del
 * wireframe de `docs/UI_UX_PLAN.md` §4.1.
 *
 * La caja va arriba y **por moneda**. El consolidado referencial es una línea
 * de texto subordinada y nunca una tarjeta: si fuera tarjeta competiría con
 * las cifras reales y acabaría leyéndose como si fuera dinero de una sola
 * moneda, que es justo lo que no es.
 *
 * «Por cobrar» no se suma a la caja en el mismo bloque. Son dos cosas: una es
 * dinero que está, la otra es dinero que te deben.
 *
 * Hasta el 6/11/2026 esta pantalla era la lista de puesta en marcha, porque no
 * había ni un movimiento que mostrar. Ahora la configuración baja al final y
 * solo aparece lo que falte.
 */

type Paso = { nombre: string; cuantas: number; ruta: string; porque: string };

/** Una acción que hacer hoy, no un dato que mirar. */
type Accion = {
  clave: string;
  tono: 'atencion' | 'neutro';
  texto: string;
  ruta: string;
  boton: string;
};

/** Las tres preguntas de temporada que el centro de mando sabe dibujar. */
type Vista = 'mes' | 'semanas' | 'cliente';

const VISTAS: readonly { id: Vista; nombre: string; pregunta: string }[] = [
  { id: 'mes', nombre: 'Mes a mes', pregunta: 'Qué mes vendiste más y qué mes menos' },
  { id: 'semanas', nombre: 'Trece semanas', pregunta: 'Con qué saldo cierras cada semana' },
  { id: 'cliente', nombre: 'Por cliente', pregunta: 'De quién viene tu ingreso' },
];

export default function Home() {
  const { organizacion, entidad } = useOrgElegida();
  const { elegirEntidad } = useOrg();
  const conDinero = puedeEscribirDinero(organizacion.rol);
  const hoy = new Date().toISOString().slice(0, 10);
  const [vista, setVista] = useState<Vista>('mes');

  const puesta = useQuery({
    queryKey: ['puesta-en-marcha', organizacion.id],
    queryFn: async () => {
      const supabase = requireSupabase();
      const org = organizacion.id;
      const [entidades, monedas, cuentas, marcas] = await Promise.all([
        supabase.from('legal_entities').select('id', { count: 'exact', head: true })
          .eq('organization_id', org).eq('is_active', true),
        supabase.from('organization_currencies').select('currency_code', { count: 'exact', head: true })
          .eq('organization_id', org).eq('is_enabled', true),
        supabase.from('cash_accounts').select('id', { count: 'exact', head: true })
          .eq('organization_id', org).eq('is_active', true),
        supabase.from('brands').select('id', { count: 'exact', head: true })
          .eq('organization_id', org).eq('is_active', true),
      ]);
      const fallo = entidades.error ?? monedas.error ?? cuentas.error ?? marcas.error;
      if (fallo) throw fallo;
      return {
        entidades: entidades.count ?? 0,
        monedas: monedas.count ?? 0,
        cuentas: cuentas.count ?? 0,
        marcas: marcas.count ?? 0,
      };
    },
  });

  const caja = useQuery({
    queryKey: ['saldos', 'inicio', organizacion.id, entidad?.id ?? null],
    enabled: conDinero,
    queryFn: async () => {
      const supabase = requireSupabase();
      let q = supabase
        .from('cash_accounts')
        .select('id, name, currency_code, legal_entity_id, is_active')
        .eq('organization_id', organizacion.id)
        .eq('is_active', true)
        .order('sort');
      if (entidad) q = q.eq('legal_entity_id', entidad.id);
      const { data: cuentas, error } = await q;
      if (error) throw error;

      const { data: saldos, error: e2 } = await supabase
        .from('account_balances')
        .select('cash_account_id, balance')
        .eq('organization_id', organizacion.id);
      if (e2) throw e2;

      return (cuentas ?? []).map((c) => ({
        ...c,
        saldo: fromRow(
          (saldos ?? []).find((s) => s.cash_account_id === c.id)?.balance ?? 0,
          currencyOf(c.currency_code),
        ),
      }));
    },
  });

  // Lo que debes. Va aparte de la cartera y no restado de ella: una factura
  // que te deben y otra que debes no se compensan, porque no vencen el mismo
  // día ni dependen de la misma persona (F3-6).
  const porPagar = useQuery({
    queryKey: ['compras', 'inicio', organizacion.id, entidad?.id ?? null],
    enabled: conDinero,
    queryFn: async () => {
      let q = requireSupabase()
        .from('billing_documents')
        .select('id, description, series_number, issue_date, due_date, currency_code, amount_total, amount_tax, status, legal_entity_id')
        .eq('organization_id', organizacion.id)
        .eq('direction', 'purchase')
        .in('status', ['open', 'partially_paid'])
        .order('due_date', { nullsFirst: false });
      if (entidad) q = q.eq('legal_entity_id', entidad.id);
      const { data: docs, error } = await q;
      if (error) throw error;
      if (!docs || docs.length === 0) return [];

      const pagado = await cobradoPorDocumento(docs.map((d) => d.id));
      return docs.map((d) => {
        const moneda = currencyOf(d.currency_code);
        const yaPagado = pagado.get(d.id) ?? zero(moneda);
        return {
          id: d.id,
          concepto:
            (d.description ?? '').trim() ||
            (d.series_number ?? '').trim() ||
            'Compra sin número',
          due_date: d.due_date,
          issue_date: d.issue_date,
          currency_code: d.currency_code,
          atraso:
            d.due_date && d.due_date < hoy
              ? Math.max(
                  0,
                  Math.round(
                    (Date.parse(`${hoy}T00:00:00Z`) - Date.parse(`${d.due_date}T00:00:00Z`)) /
                      86_400_000,
                  ),
                )
              : 0,
          pendiente: subtract(fromRow(d.amount_total, moneda), yaPagado),
        };
      });
    },
  });

  const cartera = useQuery({
    queryKey: ['cartera', 'inicio', organizacion.id, entidad?.id ?? null],
    enabled: conDinero,
    queryFn: async () => {
      const supabase = requireSupabase();
      let q = supabase
        .from('billing_documents')
        .select('id, series_number, doc_type, issue_date, due_date, currency_code, amount_total, status, client_id, legal_entity_id')
        .in('status', ['open', 'partially_paid'])
        // La cartera son ventas. Una compra vive en la misma tabla con
        // `direction = 'purchase'`, y sin este filtro aparecería aquí como
        // dinero que te deben (F3-6).
        .eq('direction', 'sale')
        .eq('organization_id', organizacion.id)
        .order('due_date', { nullsFirst: false });
      if (entidad) q = q.eq('legal_entity_id', entidad.id);
      const { data: docs, error } = await q;
      if (error) throw error;
      if (!docs || docs.length === 0) return [];

      const cobrado = await cobradoPorDocumento(docs.map((d) => d.id));
      return docs.map((d) => {
        const doc: DocumentoEnCartera = {
          id: d.id,
          series_number: d.series_number,
          issue_date: d.issue_date,
          due_date: d.due_date,
          currency_code: d.currency_code,
          amount_total: String(d.amount_total),
          status: d.status,
          cliente: '',
        };
        const pagado = cobrado.get(d.id);
        return {
          doc,
          serie: d.series_number,
          pendiente: pendienteDe(doc, pagado ?? fromRow(0, currencyOf(d.currency_code))),
        };
      });
    },
  });

  const cuotas = useQuery({
    queryKey: ['cuotas-esperadas', organizacion.id, entidad?.id ?? null],
    queryFn: async () => {
      let q = requireSupabase()
        .from('payment_schedule_items')
        .select('id, label, direction, due_date, amount, currency_code, status, quote_id, billing_document_id')
        .eq('organization_id', organizacion.id)
        .in('status', ['planned', 'documented'])
        .order('due_date');
      if (entidad) q = q.eq('legal_entity_id', entidad.id);
      const { data, error } = await q;
      if (error) throw error;
      const items = data ?? [];
      if (items.length === 0) return [];

      /*
        Cuánto de cada cuota ya está en el banco. Son dos sitios distintos y
        no se solapan: una cuota de cotización se cobra contra su **documento**
        y un previsto suelto contra la **cuota** misma. Restarlo es la decisión
        2 de la proyección —lo cobrado no se proyecta— aplicada en el único
        sitio donde no se estaba aplicando.
      */
      const documentos = items
        .map((i) => i.billing_document_id)
        .filter((x): x is string => typeof x === 'string');
      const [cobradoDeDocumento, asignadoACuota] = await Promise.all([
        cobradoPorDocumento(documentos),
        asignadoPorCuota(items.map((i) => i.id)),
      ]);

      return items.map((i) => {
        let yaEntro = '0.00';
        try {
          const moneda = currencyOf(i.currency_code);
          const deSuDocumento = i.billing_document_id
            ? cobradoDeDocumento.get(i.billing_document_id) ?? zero(moneda)
            : zero(moneda);
          const deLaCuota = asignadoACuota.get(i.id) ?? zero(moneda);
          yaEntro = toDb(add(deSuDocumento, deLaCuota));
        } catch {
          // Moneda que el producto no conoce, o dos monedas que no se pueden
          // sumar: se proyecta el importe entero antes que una cifra inventada.
          yaEntro = '0.00';
        }
        return { ...i, cobrado: yaEntro };
      });
    },
  });

  const gastos = useQuery({
    queryKey: ['gastos-fijos', 'inicio', organizacion.id, entidad?.id ?? null],
    enabled: conDinero,
    queryFn: async () => {
      let q = requireSupabase()
        .from('recurring_expenses')
        .select('id, label, amount, currency_code, cadence, day_of_month, starts_on, ends_on, is_active, cash_account_id, created_at')
        .eq('organization_id', organizacion.id)
        .eq('is_active', true)
        .order('label');
      if (entidad) q = q.eq('legal_entity_id', entidad.id);
      const { data, error } = await q;
      if (error) throw error;
      return data ?? [];
    },
  });

  // Los pagos ya registrados de gastos fijos. Sirven para que el mes que ya
  // pagaste deje de aparecer como pendiente.
  const pagosDeGastos = useQuery({
    queryKey: ['pagos-de-gastos', 'inicio', organizacion.id, entidad?.id ?? null],
    enabled: conDinero,
    queryFn: async () => {
      let q = requireSupabase()
        .from('cash_movements')
        .select('recurring_expense_id, value_date, is_void')
        .eq('organization_id', organizacion.id)
        .not('recurring_expense_id', 'is', null);
      if (entidad) q = q.eq('legal_entity_id', entidad.id);
      const { data, error } = await q;
      if (error) throw error;
      return data ?? [];
    },
  });

  const tasa = useQuery({
    queryKey: ['tasa-referencial', organizacion.id],
    enabled: conDinero,
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('fx_rates')
        .select('from_code, to_code, rate, as_of, source')
        .eq('organization_id', organizacion.id)
        .order('as_of', { ascending: false })
        .limit(1);
      if (error) throw error;
      return data?.[0] ?? null;
    },
  });

  // ------------------------------------------------------------------ roles
  // El rol comercial no ve caja ni cartera porque la base no se lo enseña.
  // Darle la misma pantalla vacía parecería una aplicación estropeada.
  /*
    El centro de mando: una gráfica elegible arriba de todo.

    No es decoración. Las cifras de esta pantalla contestan «cuánto tengo» y
    «quién me debe», que son preguntas de hoy; las tres vistas de aquí
    contestan las de la temporada —en qué mes vendí más, si llego a fin de
    trimestre, de quién depende el ingreso— y esas no se leen en una lista de
    números. Sus palabras: «visualmente no acompaña, me pierdo con la
    información».

    Los hechos salen de la consulta compartida de Análisis, con su misma clave
    de caché: entrar a Análisis después de Inicio no vuelve a pedir nada, y
    las dos pantallas no pueden discrepar porque leen lo mismo.
  */
  const doceMeses = rangoDe('doce-meses', hoy);
  const hechos = useHechosDelPeriodo({
    orgId: organizacion.id,
    entidadId: entidad?.id ?? null,
    desde: doceMeses.desde,
    hasta: doceMeses.hasta,
    habilitada: conDinero,
  });

  if (!conDinero) {
    return (
      <div className="flex flex-col gap-6">
        <header>
          <p className="text-xs uppercase tracking-widest text-subtle">Inicio</p>
          <h1 className="mt-1 text-xl font-semibold tracking-tight">{organizacion.name}</h1>
          <p className="mt-2 max-w-prose text-sm text-muted">
            La caja y la cartera son de finanzas y tu rol es comercial, así que no te las enseña la
            base de datos. Lo tuyo son las cotizaciones.
          </p>
        </header>
        <Tarjeta className="p-5">
          <h2 className="font-medium">Tus cotizaciones</h2>
          <p className="mt-2 max-w-prose text-sm text-muted">
            Ahí tienes el listado con sus estados, los filtros y el margen agregado de lo que estés
            viendo.
          </p>
          <div className="mt-4">
            <Link to="/comercial/cotizaciones">
              <Boton variante="primario">Ir a cotizaciones</Boton>
            </Link>
          </div>
        </Tarjeta>
      </div>
    );
  }

  // ------------------------------------------------------------------ caja
  const porMonedaCaja = new Map<CurrencyCode, { total: Money; cuentas: typeof caja.data }>();
  for (const cuenta of caja.data ?? []) {
    const moneda = cuenta.saldo.currency;
    const antes = porMonedaCaja.get(moneda);
    porMonedaCaja.set(moneda, {
      total: antes ? { minor: antes.total.minor + cuenta.saldo.minor, currency: moneda } : cuenta.saldo,
      cuentas: [...(antes?.cuentas ?? []), cuenta],
    });
  }
  const monedasDeCaja = [...porMonedaCaja.keys()].sort((a, b) => a.localeCompare(b));

  const porCobrar = porMoneda(
    (cartera.data ?? []).map((d) => ({
      currency_code: d.doc.currency_code,
      importe: toDb(d.pendiente),
    })),
  );
  const vencidos = (cartera.data ?? []).filter((d) => vencido(d.doc, hoy));

  const deudas = porPagar.data ?? [];
  const totalesPorPagar = porMoneda(
    deudas.map((d) => ({ currency_code: d.currency_code, importe: toDb(d.pendiente) })),
  );
  const vencidasDeCompra = deudas.filter((d) => d.atraso > 0);

  // Lo que entra: las cuotas de cotización y los previstos de entrada. Lo que
  // sale va por el otro camino, con los gastos (INV-15.4).
  const esperadas: CuotaEsperada[] = (cuotas.data ?? [])
    .filter((c) => c.direction !== 'out')
    .map((c) => ({
      due_date: c.due_date,
      amount: String(c.amount),
      currency_code: c.currency_code,
      status: c.status,
      cobrado: c.cobrado,
    }));

  const previstosQueSalen: PrevistoPorSalir[] = (cuotas.data ?? [])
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

  // La ventana arranca tres meses atrás para que lo atrasado entre en la
  // proyección: la primera semana se lo queda y lo señala.
  const primeraSemana = lunesDe(hoy);
  const ventanaDesde = sumarSemanas(primeraSemana, -13);
  const ventanaHasta = sumarSemanas(primeraSemana, 13);

  const gastosFijos: GastoRecurrente[] = (gastos.data ?? []).map((g) => ({
    id: g.id,
    label: g.label,
    amount: String(g.amount),
    currency_code: g.currency_code,
    cadence: g.cadence,
    day_of_month: g.day_of_month,
    starts_on: g.starts_on,
    ends_on: g.ends_on,
    is_active: g.is_active,
    recorded_on: g.created_at.slice(0, 10),
  }));
  const pagos: PagoRegistrado[] = (pagosDeGastos.data ?? []).map((p) => ({
    recurring_expense_id: p.recurring_expense_id,
    value_date: p.value_date,
    is_void: p.is_void,
  }));
  /*
    Las facturas de proveedor sin pagar se suman a lo que sale. No se les
    aplica la ventana de trece semanas hacia atrás que sí llevan los gastos
    fijos, y la asimetría es deliberada: los meses sin pagar de una
    suscripción se **deducen** —nadie afirmó que no se pagaran—, mientras que
    una factura sin pagar es un hecho anotado que sigue siendo deuda hasta
    que se pague o se anule, sin fecha de caducidad. Si venció hace cinco
    meses, la debes igual, y la primera semana se la queda y lo señala.
  */
  const salidas = [
    ...salidasEsperadas(gastosFijos, pagos, ventanaDesde, ventanaHasta),
    ...salidasPrevistas(previstosQueSalen),
    ...salidasDeCompras(
      deudas.map((d) => ({
        id: d.id,
        concepto: d.concepto,
        due_date: d.due_date,
        issue_date: d.issue_date,
        currency_code: d.currency_code,
        pendiente: toDb(d.pendiente),
      })),
    ),
  ];
  const monedasProyectadas = monedasConMovimiento(esperadas, salidas);

  // Qué concepto cae en qué semana. La aritmética la lleva `proyeccion`; esto
  // es solo la etiqueta, para que cada semana se pueda explicar (F5-2).
  const conceptosPorSemana = new Map<string, { entra: string[]; sale: string[] }>();
  for (const c of cuotas.data ?? []) {
    const lunes = c.due_date < primeraSemana ? primeraSemana : lunesDe(c.due_date);
    const antes = conceptosPorSemana.get(lunes) ?? { entra: [], sale: [] };
    antes.entra.push(c.label);
    conceptosPorSemana.set(lunes, antes);
  }
  for (const salida of salidas) {
    const lunes = salida.due_date < primeraSemana ? primeraSemana : lunesDe(salida.due_date);
    const antes = conceptosPorSemana.get(lunes) ?? { entra: [], sale: [] };
    antes.sale.push(salida.label);
    conceptosPorSemana.set(lunes, antes);
  }

  // --------------------------------------------------------------- acciones
  const acciones: Accion[] = [];

  for (const d of vencidos.slice(0, 4)) {
    acciones.push({
      clave: `venc-${d.doc.id}`,
      tono: 'atencion',
      texto: `${d.serie ?? 'Documento sin número'} venció hace ${diasDeAtraso(d.doc, hoy)} días · ${format(d.pendiente)} sin cobrar`,
      ruta: '/finanzas',
      boton: 'Registrar cobro',
    });
  }

  for (const d of vencidasDeCompra.slice(0, 4)) {
    acciones.push({
      clave: `deuda-${d.id}`,
      tono: 'atencion',
      texto: `${d.concepto} venció hace ${d.atraso} ${d.atraso === 1 ? 'día' : 'días'} · ${format(d.pendiente)} sin pagar`,
      ruta: '/finanzas/compras',
      boton: 'Pagar',
    });
  }

  // Una cuota que vence dentro de una semana y todavía no tiene documento: lo
  // que hay que hacer es emitirlo, y hoy es cuando se puede hacer a tiempo.
  const enUnaSemana = new Date(Date.parse(`${hoy}T00:00:00Z`) + 7 * 86_400_000)
    .toISOString()
    .slice(0, 10);
  const porEmitir = (cuotas.data ?? []).filter(
    (c) => c.status === 'planned' && c.billing_document_id === null && c.due_date <= enUnaSemana,
  );
  for (const c of porEmitir.slice(0, 4)) {
    acciones.push({
      clave: `emitir-${c.id}`,
      tono: c.due_date < hoy ? 'atencion' : 'neutro',
      texto: `«${c.label}» ${c.due_date < hoy ? 'venció el' : 'vence el'} ${formatoFecha(c.due_date)} y no tiene documento emitido`,
      ruta: c.quote_id ? `/comercial/cotizaciones/${c.quote_id}` : '/comercial/cotizaciones',
      boton: 'Emitir',
    });
  }

  const enRojoAhora = (caja.data ?? []).filter((c) => enRojo(c.saldo));
  for (const c of enRojoAhora) {
    acciones.push({
      clave: `rojo-${c.id}`,
      tono: 'atencion',
      texto: `${c.name} está en rojo: ${format(c.saldo)}`,
      ruta: '/finanzas',
      boton: 'Ver el libro',
    });
  }

  const pasos: Paso[] = puesta.data
    ? [
        { nombre: 'Entidades legales', cuantas: puesta.data.entidades, ruta: '/configuracion/entidades',
          porque: 'Cada entidad es un libro contable aparte, con su moneda y su impuesto.' },
        { nombre: 'Monedas habilitadas', cuantas: puesta.data.monedas, ruta: '/configuracion/monedas',
          porque: 'Una cuenta solo puede existir en una moneda habilitada en la organización.' },
        { nombre: 'Marcas', cuantas: puesta.data.marcas, ruta: '/configuracion/marcas',
          porque: 'La marca es el nombre con el que sale la cotización. Una marca no tiene caja.' },
        { nombre: 'Cuentas de caja', cuantas: puesta.data.cuentas, ruta: '/configuracion/cuentas',
          porque: 'Sin cuentas no hay dónde registrar un cobro ni un pago.' },
      ]
    : [];
  const faltan = pasos.filter((p) => p.cuantas === 0);

  const series = seriePorMes(
    hechos.data?.hechos ?? [],
    doceMeses.desde,
    doceMeses.hasta,
  );
  const porCliente = ingresosPorCliente(
    hechos.data?.hechos ?? [],
    hechos.data?.clientes ?? new Map(),
  );

  /*
    La frase que contesta «¿me alcanza?», por moneda.

    Es lo único que un dueño de negocio quiere saber a las ocho de la mañana, y
    hasta el 30/11/2026 había que deducirlo leyendo una tabla de trece filas
    por cuatro columnas. La aritmética ya existía —`proyeccion` y
    `saldoProyectado`— y se calculaba dos veces en esta misma pantalla, una
    para el gráfico y otra para la tabla. Aquí se calcula una vez y las tres
    cosas leen de ella.
  */
  const veredictos = monedasProyectadas.map((moneda) => {
    const semanas = proyeccion(esperadas, salidas, moneda, hoy);
    const saldoHoy = porMonedaCaja.get(moneda)?.total ?? zero(moneda);
    const saldos = saldoProyectado(saldoHoy, semanas);
    const i = saldos.findIndex((x) => x.minor < 0n);
    const semanaRoja = i >= 0 ? semanas[i] : undefined;
    const saldoRojo = i >= 0 ? saldos[i] : undefined;
    return {
      moneda,
      semanas,
      saldos,
      saldoHoy,
      cierre: saldos[saldos.length - 1],
      enRojo: semanaRoja && saldoRojo ? { desde: semanaRoja.desde, saldo: saldoRojo } : null,
    };
  });
  const primerRojo = veredictos.find((v) => v.enRojo);

  const cargando =
    caja.isPending ||
    cartera.isPending ||
    cuotas.isPending ||
    gastos.isPending ||
    pagosDeGastos.isPending;
  const fallo =
    caja.error ??
    cartera.error ??
    cuotas.error ??
    gastos.error ??
    pagosDeGastos.error ??
    puesta.error;

  return (
    <div className="flex flex-col gap-6">
      <header>
        {/* La fecha y no la palabra «Inicio»: el menú ya dice dónde estás, y
            esta es la pantalla de hoy. */}
        <p className="text-sm text-subtle">{formatoFecha(hoy)}</p>
        <h1 className="mt-1 text-xl font-semibold tracking-tight">{organizacion.name}</h1>
      </header>

      <FiltradoPor entidad={entidad?.legal_name ?? null} alQuitar={() => elegirEntidad(null)} />

      {fallo && <Aviso tipo="error">{mensajeDeError(fallo)}</Aviso>}
      {cargando && <Cargando que="tu caja" />}

      {/* ------------------------------------------------------- caja hoy */}
      {!cargando && (
        <section className="flex flex-col gap-4">
          <h2 className="text-base font-semibold">Lo que tienes hoy</h2>
          {monedasDeCaja.length === 0 ? (
            <Tarjeta className="p-5">
              <p className="max-w-prose text-muted">
                No hay cuentas activas, así que no hay nada que mostrar.
              </p>
              <div className="mt-4">
                <Link to="/configuracion/cuentas">
                  <Boton variante="primario">Crear una cuenta</Boton>
                </Link>
              </div>
            </Tarjeta>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {monedasDeCaja.map((moneda) => {
                const grupo = porMonedaCaja.get(moneda);
                if (!grupo) return null;
                const cuentas = grupo.cuentas ?? [];
                return (
                  <Tarjeta key={moneda} className="p-5 sm:p-6">
                    <p className="text-sm text-subtle">{moneda}</p>
                    {/*
                      La cifra de la que trata la tarjeta, al tamaño en que se
                      mira en vez de leerse. Una sola por tarjeta: si el
                      desglose de cuentas fuera igual de grande, no habría
                      cifra principal, que es lo que pasaba antes.
                    */}
                    <p className="cifra cifra-grande mt-1 font-semibold">{format(grupo.total)}</p>
                    {cuentas.length > 0 && (
                      <details className="mt-5 border-t border-linea">
                        <summary className="min-h-11 cursor-pointer py-3 text-sm text-muted">
                          {cuentas.length === 1
                            ? 'Está en 1 cuenta'
                            : `Repartido en ${cuentas.length} cuentas`}
                        </summary>
                        <ul className="flex flex-col gap-1 pb-2">
                          {cuentas.map((c) => (
                            <li
                              key={c.id}
                              className="flex items-baseline justify-between gap-3 text-sm"
                            >
                              <span className="min-w-0 truncate text-muted">{c.name}</span>
                              <span
                                className={`num shrink-0 ${enRojo(c.saldo) ? 'text-negative' : ''}`}
                              >
                                {format(c.saldo)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                  </Tarjeta>
                );
              })}
            </div>
          )}

          {/*
            «¿Me alcanza?» — la única frase que un dueño de negocio quiere leer
            a las ocho de la mañana, y la que antes había que deducir de una
            tabla de trece filas por cuatro columnas que estaba más abajo. La
            tabla sigue estando, plegada, para quien quiera comprobarla.
          */}
          {veredictos.length > 0 &&
            (primerRojo?.enRojo ? (
              <Aviso tipo="atencion">
                Con lo que hay previsto, la semana del{' '}
                <strong className="font-medium">{formatoFecha(primerRojo.enRojo.desde)}</strong>{' '}
                cierras en rojo:{' '}
                <span className="num font-medium">{format(primerRojo.enRojo.saldo)}</span>. Cobrar
                antes, o pagar después, cambia esa fecha.
              </Aviso>
            ) : (
              <p className="max-w-prose text-muted">
                Con lo que hay previsto, no te quedas corto en las próximas trece semanas: cierras
                con{' '}
                <span className="num">
                  {veredictos
                    .map((v) => (v.cierre ? format(v.cierre) : null))
                    .filter((x): x is string => x !== null)
                    .join(' y con ')}
                </span>
                .
              </p>
            ))}

          {/*
            El consolidado es una línea de texto, nunca una tarjeta. Y solo
            existe si hay una tasa cargada: el producto no se inventa un tipo
            de cambio, porque una conversión sin fuente no es un dato.
          */}
          {/*
            Una línea, no un párrafo. Decía lo mismo en cuatro renglones de
            12 px justo debajo de las dos cifras grandes, que es el sitio donde
            menos se lee y donde más estorba.
          */}
          {monedasDeCaja.length > 1 && !tasa.isPending && (
            <p className="max-w-prose text-sm text-subtle">
              {tasa.data ? (
                <>
                  Las dos cifras no se suman: son dos contabilidades. El tipo de cambio cargado es{' '}
                  <span className="num">{Number(tasa.data.rate).toFixed(4)}</span>{' '}
                  {tasa.data.from_code}→{tasa.data.to_code}, de {formatoFecha(tasa.data.as_of)} (
                  {tasa.data.source}).
                </>
              ) : (
                <>
                  Las dos cifras no se suman: son dos contabilidades. Para verlas en una sola hace
                  falta{' '}
                  <Link to="/configuracion/tipos-de-cambio" className="underline">
                    cargar un tipo de cambio
                  </Link>{' '}
                  con su fecha y su fuente; el sistema no se lo inventa.
                </>
              )}
            </p>
          )}
        </section>
      )}

      {/* --------------------------------- lo que te deben y lo que debes */}
      {!cargando && (
        <section className="flex flex-col gap-4">
          <h2 className="text-base font-semibold">Lo que te deben y lo que debes</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Tarjeta className="p-5 sm:p-6">
              <p className="text-sm text-subtle">Te deben</p>
              {porCobrar.length === 0 ? (
                <p className="mt-2 max-w-prose text-muted">
                  Nada emitido pendiente de cobro. Una cuota pactada en un cronograma no cuenta
                  aquí: se te debe cuando hay documento.
                </p>
              ) : (
                <div className="mt-1 flex flex-col gap-4">
                  {porCobrar.map((f) => (
                    <div key={f.moneda}>
                      <p className="cifra text-3xl font-semibold">{format(f.total)}</p>
                      <p className="mt-0.5 text-sm text-muted">
                        {f.cuantos} {f.cuantos === 1 ? 'documento' : 'documentos'}
                      </p>
                    </div>
                  ))}
                </div>
              )}
              {vencidos.length > 0 && (
                <p className="mt-4 text-sm text-warning">
                  {vencidos.length === 1
                    ? '1 está vencido'
                    : `${vencidos.length} están vencidos`}
                  , el más atrasado por {Math.max(...vencidos.map((d) => diasDeAtraso(d.doc, hoy)))}{' '}
                  días.
                </p>
              )}
            </Tarjeta>

            <Tarjeta className="p-5 sm:p-6">
              <p className="text-sm text-subtle">Debes</p>
              {deudas.length === 0 ? (
                <p className="mt-2 max-w-prose text-muted">
                  Ninguna factura de proveedor sin pagar.
                </p>
              ) : (
                <div className="mt-1 flex flex-col gap-4">
                  {totalesPorPagar.map((f) => (
                    <div key={f.moneda}>
                      <p className="cifra text-3xl font-semibold">{format(f.total)}</p>
                      <p className="mt-0.5 text-sm text-muted">
                        {f.cuantos} {f.cuantos === 1 ? 'factura' : 'facturas'}
                      </p>
                    </div>
                  ))}
                </div>
              )}
              {vencidasDeCompra.length > 0 && (
                <p className="mt-4 text-sm text-warning">
                  {vencidasDeCompra.length === 1
                    ? '1 está vencida'
                    : `${vencidasDeCompra.length} están vencidas`}
                  , la más atrasada por {Math.max(...vencidasDeCompra.map((d) => d.atraso))} días.
                </p>
              )}
            </Tarjeta>
          </div>
          {/*
            Una nota al pie en vez de las dos que había, una por tarjeta. La
            regla es la misma y decirla dos veces no la hace más cierta.
          */}
          <p className="max-w-prose text-sm text-subtle">
            Lo uno no se resta de lo otro: no vencen el mismo día ni los paga la misma persona.
          </p>
        </section>
      )}

      {/* ----------------------------------------- qué hacer hoy */}
      {!cargando && acciones.length > 0 && (
        <section className="flex flex-col gap-4">
          <h2 className="text-base font-semibold">Qué conviene hacer hoy</h2>
          <ul className="flex flex-col gap-2">
            {acciones.map((a) => (
              <li key={a.clave}>
                <Tarjeta className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div className="flex min-w-0 items-center gap-2">
                    <Etiqueta tono={a.tono}>{a.tono === 'atencion' ? 'Atrasado' : 'Pronto'}</Etiqueta>
                    <span className="min-w-0 text-sm">{a.texto}</span>
                  </div>
                  <Link to={a.ruta}>
                    <Boton variante={a.tono === 'atencion' ? 'primario' : 'secundario'}>
                      {a.boton}
                    </Boton>
                  </Link>
                </Tarjeta>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ------------------------------------------------ centro de mando */}
      {conDinero && (
        <section className="flex flex-col gap-4">
          <h2 className="text-base font-semibold">Cómo va el negocio</h2>
          <Tarjeta className="p-5 sm:p-6">
            {/*
              Los tres botones son un grupo de radio de verdad y no tres
              botones sueltos: así las flechas del teclado los recorren y un
              lector de pantalla dice «uno de tres». El `fieldset` no lleva
              borde porque la pregunta ya está escrita debajo.
            */}
            <fieldset className="flex flex-col gap-2">
              <legend className="sr-only">Qué gráfica mirar</legend>
              <div className="flex flex-wrap gap-1">
                {VISTAS.map((v) => (
                  <label
                    key={v.id}
                    className={`inline-flex min-h-11 cursor-pointer items-center rounded-control px-3 text-sm ${
                      vista === v.id
                        ? 'bg-surface-2 font-medium text-text'
                        : 'text-muted hover:bg-surface-2 hover:text-text'
                    }`}
                  >
                    <input
                      type="radio"
                      name="vista-de-inicio"
                      value={v.id}
                      checked={vista === v.id}
                      onChange={() => setVista(v.id)}
                      className="sr-only"
                    />
                    {v.nombre}
                  </label>
                ))}
              </div>
              {/*
                La pregunta que contesta la gráfica, escrita y al tamaño del
                texto normal. Antes iba en 12 px bajo tres pestañas, que es
                donde no se lee: un gráfico sin su pregunta delante obliga a
                adivinar qué mira uno.
              */}
              <p className="text-muted">{VISTAS.find((v) => v.id === vista)?.pregunta}</p>
            </fieldset>

            <div className="mt-5 border-t border-linea pt-6">
              {hechos.isPending && vista !== 'semanas' && <Cargando que="la serie" />}
              {hechos.error && vista !== 'semanas' && (
                <Aviso tipo="error">{mensajeDeError(hechos.error)}</Aviso>
              )}

              {vista === 'mes' &&
                (series.length === 0 ? (
                  <p className="max-w-prose text-muted">
                    Todavía no hay nada anotado en los últimos doce meses, así que no hay nada que
                    dibujar. Emite el documento de una cuota o anota un gasto y esto se llena solo.
                  </p>
                ) : (
                  series.map((serie) => (
                    <div key={serie.moneda} className="mt-6 first:mt-0">
                      <p className="mb-3 font-medium">{serie.moneda}</p>
                      <Barras serie={serie} />
                    </div>
                  ))
                ))}

              {vista === 'semanas' &&
                (veredictos.length === 0 ? (
                  <p className="text-muted">
                    No hay nada previsto que entre ni que salga en las próximas trece semanas.
                  </p>
                ) : (
                  veredictos.map(({ moneda, semanas, saldos }) => (
                    <div key={moneda} className="mt-6 first:mt-0">
                      <p className="mb-3 font-medium">{moneda}</p>
                      <Semanas semanas={semanas} saldos={saldos} />
                    </div>
                  ))
                ))}

              {vista === 'cliente' &&
                (porCliente.length === 0 ? (
                  <p className="max-w-prose text-muted">
                    Todavía no hay ingresos con cliente en los últimos doce meses.
                  </p>
                ) : (
                  [...new Set(porCliente.map((f) => f.moneda))].map((moneda) => (
                    <div key={moneda} className="mt-6 first:mt-0">
                      <BarrasH
                        rotulo="Ingreso por cliente, últimos doce meses"
                        moneda={moneda}
                        destacarSobre={50}
                        filas={porCliente
                          .filter((f) => f.moneda === moneda)
                          .map((f) => ({
                            clave: `${moneda}-${f.clave}`,
                            nombre: f.nombre,
                            total: f.total,
                            nota: `${f.hechos} ${f.hechos === 1 ? 'documento o cobro' : 'documentos o cobros'}`,
                          }))}
                      />
                    </div>
                  ))
                ))}
            </div>

            <p className="mt-6 max-w-prose text-sm text-subtle">
              Esto es el resumen. El detalle —cuánto deja cada trabajo, en qué se fue el gasto, a
              quién se le pagó— está en{' '}
              <Link to="/analisis" className="underline">
                Análisis
              </Link>
              .
            </p>
          </Tarjeta>
        </section>
      )}

      {/* ----------------------------------------------- trece semanas */}
      {!cargando && veredictos.length > 0 && (
        <section className="flex flex-col gap-4">
          <h2 className="text-base font-semibold">Semana por semana</h2>
          <p className="max-w-prose text-sm text-subtle">
            El detalle de la frase de arriba: de dónde sale cada semana, para que se pueda
            comprobar. Una proyección que no se puede comprobar no sirve para decidir.
          </p>
          {veredictos.map(({ moneda, semanas, saldos, saldoHoy, cierre }) => {
            const primeraEnRojo = saldos.findIndex((x) => x.minor < 0n);
            const conMovimiento = semanas.filter(
              (x) => x.entra.minor > 0n || x.sale.minor > 0n,
            );
            /*
              Qué hay detrás de esta curva, en ESTA moneda. Se cuentan cosas
              distintas y no vencimientos: una suscripción mensual aporta seis
              ocurrencias en trece semanas y decir «6 gastos fijos» haría
              buscar cinco que no existen.

              El corte por fecha es el mismo que usa `proyeccion`, para que el
              recuento no mencione nada que no esté dibujado encima.
            */
            const suyas = salidas.filter((x) => {
              if (x.due_date >= ventanaHasta) return false;
              try {
                return currencyOf(x.currency_code) === moneda;
              } catch {
                return false;
              }
            });
            const cuantosGastos = new Set(
              suyas.filter((x) => x.origen === 'recurrente').map((x) => x.gasto),
            ).size;
            const cuantasCompras = new Set(
              suyas.filter((x) => x.origen === 'compra').map((x) => x.gasto),
            ).size;
            const cuantosPrevistos = new Set(
              suyas.filter((x) => x.origen === 'previsto').map((x) => x.gasto),
            ).size;
            const incluye = [
              cuantosGastos > 0 &&
                `${cuantosGastos} ${cuantosGastos === 1 ? 'gasto fijo' : 'gastos fijos'}`,
              cuantasCompras > 0 &&
                `${cuantasCompras} ${cuantasCompras === 1 ? 'factura de proveedor sin pagar' : 'facturas de proveedor sin pagar'}`,
              cuantosPrevistos > 0 &&
                `${cuantosPrevistos} ${cuantosPrevistos === 1 ? 'pago previsto' : 'pagos previstos'}`,
            ].filter((x): x is string => typeof x === 'string');

            return (
              <Tarjeta key={moneda} className="p-5">
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <p className="text-sm font-medium">{moneda}</p>
                  <p className="text-sm text-muted">
                    Hoy <span className="num">{format(saldoHoy)}</span>
                    {cierre && (
                      <>
                        {' → en trece semanas '}
                        <span className={`num ${cierre.minor < 0n ? 'text-negative' : ''}`}>
                          {format(cierre)}
                        </span>
                      </>
                    )}
                  </p>
                </div>

                {/*
                  Si el saldo cruza el cero, eso es lo único que hay que leer
                  de esta tarjeta: va arriba y con palabras, no como una celda
                  roja entre doce. El aviso de la cabecera de la pantalla dice
                  la primera semana en rojo de todas las monedas; esta línea
                  dice la de **esta**, que puede ser otra.
                */}
                {primeraEnRojo >= 0 && semanas[primeraEnRojo] && (
                  <p className="mt-3 text-sm text-warning">
                    En {moneda}, la primera semana por debajo de cero es la del{' '}
                    {formatoFecha(semanas[primeraEnRojo]!.desde)}:{' '}
                    <span className="num">{format(saldos[primeraEnRojo]!)}</span>.
                  </p>
                )}

                <details className="mt-4">
                  <summary className="min-h-11 cursor-pointer py-2 text-sm text-muted">
                    Ver las trece semanas
                  </summary>

                <div className="mt-2 overflow-x-auto">
                  <table className="w-full min-w-[26rem] text-sm">
                    <thead>
                      <tr className="border-b border-linea text-left text-xs text-subtle">
                        <th scope="col" className="pb-2 font-normal">Semana del</th>
                        <th scope="col" className="pb-2 text-right font-normal">Entra</th>
                        <th scope="col" className="pb-2 text-right font-normal">Sale</th>
                        <th scope="col" className="pb-2 text-right font-normal">Saldo</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-linea">
                      {semanas.map((x, i) => {
                        const saldo = saldos[i];
                        const quieta = x.entra.minor === 0n && x.sale.minor === 0n;
                        return (
                          <tr key={x.desde} className={quieta ? 'text-subtle' : ''}>
                            <td className="num py-2 pr-2 text-xs">
                              {x.desde.slice(8, 10)}/{x.desde.slice(5, 7)}
                            </td>
                            <td className="num py-2 pr-2 text-right">
                              {x.entra.minor === 0n ? '—' : format(x.entra)}
                            </td>
                            <td className="num py-2 pr-2 text-right">
                              {x.sale.minor === 0n ? '—' : `−${format(x.sale)}`}
                            </td>
                            <td
                              className={`num py-2 text-right ${saldo && saldo.minor < 0n ? 'text-negative' : ''}`}
                            >
                              {saldo ? format(saldo) : '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/*
                  «Explica de dónde sale cada semana» es la aceptación de F5-2
                  en el backlog. Una cifra semanal sin los conceptos detrás no
                  se puede comprobar, y una proyección que no se puede
                  comprobar no se usa para decidir.
                */}
                {conMovimiento.length > 0 && (
                  <ul className="mt-4 flex flex-col gap-2 border-t border-linea pt-4 text-sm">
                    {conMovimiento.map((x) => {
                      const conceptos = conceptosPorSemana.get(x.desde);
                      return (
                        <li key={x.desde}>
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <span className="text-muted">
                              Semana del {formatoFecha(x.desde)}
                              {x.entraVencido.minor > 0n && (
                                <>
                                  {' '}
                                  <Etiqueta tono="atencion">
                                    incluye {format(x.entraVencido)} por cobrar ya vencido
                                  </Etiqueta>
                                </>
                              )}
                              {x.saleVencido.minor > 0n && (
                                <>
                                  {' '}
                                  <Etiqueta tono="atencion">
                                    incluye {format(x.saleVencido)} que debías haber pagado
                                  </Etiqueta>
                                </>
                              )}
                            </span>
                            <span
                              className={`num shrink-0 ${x.neto.minor < 0n ? 'text-negative' : ''}`}
                            >
                              {format(x.neto)}
                            </span>
                          </div>
                          {conceptos && (
                            <p className="mt-0.5 text-xs text-subtle">
                              {[
                                ...conceptos.entra.map((n) => `cobras ${n}`),
                                ...conceptos.sale.map((n) => `pagas ${n}`),
                              ].join(' · ')}
                            </p>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}

                  <p className="mt-3 max-w-prose text-xs text-subtle">
                    {incluye.length === 0
                      ? 'Solo entradas: en esta moneda no hay ningún gasto fijo, ninguna factura de proveedor sin pagar ni ningún pago previsto, así que la proyección es optimista por construcción.'
                      : `Incluye ${incluye.join(', ')}. De todo entra lo que falta por pagar o cobrar, nunca lo que ya está en el saldo. Y de las compras, con su IGV dentro: del banco sale el total, aunque el impuesto no sea gasto tuyo.`}
                  </p>
                </details>
              </Tarjeta>
            );
          })}
        </section>
      )}

      {/* -------------------------------------------------- puesta en marcha */}
      {faltan.length > 0 && (
        <section className="flex flex-col gap-4">
          <h2 className="text-base font-semibold">Falta configurar</h2>
          <ul className="flex flex-col gap-2">
            {faltan.map((paso) => (
              <li key={paso.ruta}>
                <Tarjeta className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-medium">{paso.nombre}</h3>
                      <Etiqueta tono="atencion">Sin configurar</Etiqueta>
                    </div>
                    <p className="mt-1 max-w-prose text-sm text-muted">{paso.porque}</p>
                  </div>
                  <Link to={paso.ruta}>
                    <Boton variante="primario">Configurar</Boton>
                  </Link>
                </Tarjeta>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
