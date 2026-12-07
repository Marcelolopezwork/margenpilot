import { describe, expect, it } from 'vitest';
import { lunesDe, sumarSemanas } from '../pages/finanzas/proyeccion';
import {
  resumirCaja,
  resumirCartera,
  resumirClientes,
  resumirEscritura,
  resumirResultado,
  resumirSemanas,
  resumirTrabajos,
  tramoDe,
  type InsumosDeCaja,
} from './resumenes';

const HOY = '2026-12-07'; // lunes

describe('cuánto tengo', () => {
  it('dice cada moneda aparte y lo dice en voz alta', () => {
    const { texto } = resumirCaja({
      cuentas: [
        { cuenta: 'BCP Soles', banco: 'BCP', empresa: 'Nlima', moneda: 'PEN', saldo: '12450.00', ultimo_movimiento: '2026-12-01' },
        { cuenta: 'Mercury', banco: 'Mercury', empresa: 'TPL', moneda: 'USD', saldo: '3000.00', ultimo_movimiento: null },
      ],
    });
    expect(texto).toContain('S/ 12,450.00 PEN');
    expect(texto).toContain('$ 3,000.00 USD');
    // La advertencia va dentro del texto porque es lo que impide que el agente
    // sume 12450 y 3000 y conteste 15450.
    expect(texto).toContain('no existe un total único');
  });

  it('una cuenta sin movimientos aparece, con su cero', () => {
    const { texto } = resumirCaja({
      cuentas: [{ cuenta: 'Caja Chica', banco: null, empresa: 'Nlima', moneda: 'PEN', saldo: '0', ultimo_movimiento: null }],
    });
    expect(texto).toContain('S/ 0.00');
    expect(texto).toContain('sin movimientos');
  });

  it('sin cuentas lo dice y no devuelve una lista vacía sin explicación', () => {
    expect(resumirCaja({ cuentas: [] }).texto).toContain('No hay');
  });
});

describe('lo que te deben, por antigüedad', () => {
  const doc = (dias: number, pendiente: string, moneda = 'PEN') => ({
    documento_id: `id-${dias}-${pendiente}`,
    numero: `F001-${dias}`,
    cliente: 'Cliente',
    empresa: 'Nlima',
    emitido: '2026-01-01',
    vence: sumarSemanas(HOY, 0) && new Date(Date.parse(`${HOY}T00:00:00Z`) - dias * 86_400_000).toISOString().slice(0, 10),
    moneda,
    total: pendiente,
    pendiente,
    estado: 'open',
  });

  it('pone cada documento en su tramo contado desde el vencimiento', () => {
    expect(tramoDe({ vence: '2026-12-20', emitido: '2026-11-01' }, HOY)).toBe('al día');
    expect(tramoDe({ vence: '2026-12-01', emitido: '2026-11-01' }, HOY)).toBe('1 a 30 días');
    expect(tramoDe({ vence: '2026-10-20', emitido: '2026-09-01' }, HOY)).toBe('31 a 60 días');
    expect(tramoDe({ vence: '2026-09-20', emitido: '2026-08-01' }, HOY)).toBe('61 a 90 días');
    expect(tramoDe({ vence: '2026-06-20', emitido: '2026-05-01' }, HOY)).toBe('más de 90 días');
  });

  it('sin fecha de vencimiento cuenta desde la emisión, no desde hoy', () => {
    // Una factura sin plazo se paga al recibirla: suponerle treinta días la
    // dejaría «al día» para siempre.
    expect(tramoDe({ vence: null, emitido: '2026-10-01' }, HOY)).toBe('61 a 90 días');
  });

  it('no suma dos monedas dentro de un tramo', () => {
    const { texto } = resumirCartera(
      { hoy: HOY, documentos: [doc(100, '1000.00', 'PEN'), doc(100, '500.00', 'USD')] },
      'deben',
    );
    expect(texto).toContain('más de 90 días: S/ 1,000.00 PEN y US$ 500.00 USD');
  });

  it('avisa de que no se resta de lo que debes', () => {
    const { texto } = resumirCartera({ hoy: HOY, documentos: [doc(5, '100.00')] }, 'deben');
    expect(texto).toContain('no se resta');
  });

  it('del lado de las compras recuerda que el impuesto no es gasto', () => {
    const { texto } = resumirCartera(
      {
        hoy: HOY,
        documentos: [
          {
            documento_id: 'd1',
            numero: 'F001-5',
            proveedor: 'Claro',
            empresa: 'Nlima',
            emitido: '2026-12-01',
            vence: '2026-12-02',
            moneda: 'PEN',
            total: '118.00',
            pendiente: '118.00',
            estado: 'open',
          },
        ],
      },
      'debo',
    );
    expect(texto).toContain('Debes');
    expect(texto).toContain('mira el neto');
  });
});

describe('me alcanza · las trece semanas', () => {
  const insumos = (extra: Partial<InsumosDeCaja> = {}): InsumosDeCaja => ({
    hoy: HOY,
    saldos: [{ moneda: 'PEN', saldo: '1000.00' }],
    cuotas: [],
    gastos: [],
    pagos_de_gastos: [],
    compras: [],
    ...extra,
  });

  it('devuelve trece semanas que arrancan el lunes de hoy', () => {
    const { datos } = resumirSemanas(
      insumos({
        cuotas: [
          {
            id: 'c1',
            label: 'Cuota 1',
            direction: 'in',
            due_date: sumarSemanas(HOY, 2),
            amount: '500.00',
            currency_code: 'PEN',
            status: 'planned',
            cobrado: '0',
          },
        ],
      }),
    );
    const pen = (datos as { monedas: { moneda: string; semanas: { desde: string; entra: string }[] }[] }).monedas[0];
    expect(pen?.semanas).toHaveLength(13);
    expect(pen?.semanas[0]?.desde).toBe(lunesDe(HOY));
    expect(pen?.semanas[2]?.entra).toBe('500.00');
  });

  it('resta lo ya cobrado de una cuota en vez de proyectarlo otra vez', () => {
    // Una cuota de 5000 con 2000 ya en el banco proyecta 3000: los otros 2000
    // están en el saldo, y contarlos sería el mismo dinero dos veces.
    const { datos } = resumirSemanas(
      insumos({
        cuotas: [
          {
            id: 'c1',
            label: 'Cuota',
            direction: 'in',
            due_date: sumarSemanas(HOY, 1),
            amount: '5000.00',
            currency_code: 'PEN',
            status: 'documented',
            cobrado: '2000.00',
          },
        ],
      }),
    );
    const pen = (datos as { monedas: { semanas: { entra: string }[] }[] }).monedas[0];
    expect(pen?.semanas[1]?.entra).toBe('3000.00');
  });

  it('una cuota de salida sale, no entra', () => {
    const { datos } = resumirSemanas(
      insumos({
        cuotas: [
          {
            id: 'p1',
            label: 'Cámara',
            direction: 'out',
            due_date: sumarSemanas(HOY, 1),
            amount: '3000.00',
            currency_code: 'PEN',
            status: 'planned',
            cobrado: '0',
          },
        ],
      }),
    );
    const pen = (datos as { monedas: { semanas: { entra: string; sale: string }[] }[] }).monedas[0];
    expect(pen?.semanas[1]?.sale).toBe('3000.00');
    expect(pen?.semanas[1]?.entra).toBe('0.00');
  });

  it('una compra vencida cae en la primera semana y la señala', () => {
    const { datos, texto } = resumirSemanas(
      insumos({
        compras: [
          {
            id: 'd1',
            concepto: 'Imprenta',
            issue_date: '2026-09-01',
            due_date: '2026-09-30',
            currency_code: 'PEN',
            pendiente: '800.00',
          },
        ],
      }),
    );
    const pen = (datos as { monedas: { semanas: { sale: string; incluye_vencido: boolean }[] }[] }).monedas[0];
    expect(pen?.semanas[0]?.sale).toBe('800.00');
    expect(pen?.semanas[0]?.incluye_vencido).toBe(true);
    expect(texto).toContain('incluye vencido');
  });

  it('dice la semana en que la caja cruza a negativo', () => {
    const { texto, datos } = resumirSemanas(
      insumos({
        saldos: [{ moneda: 'PEN', saldo: '500.00' }],
        compras: [
          {
            id: 'd1',
            concepto: 'Imprenta',
            issue_date: HOY,
            due_date: sumarSemanas(HOY, 3),
            currency_code: 'PEN',
            pendiente: '900.00',
          },
        ],
      }),
    );
    expect(texto).toContain('ATENCIÓN');
    const pen = (datos as { monedas: { cruza_a_negativo: { semana: string; saldo: string } | null }[] }).monedas[0];
    expect(pen?.cruza_a_negativo?.semana).toBe(sumarSemanas(lunesDe(HOY), 3));
    expect(pen?.cruza_a_negativo?.saldo).toBe('-400.00');
  });

  it('sin nada previsto lo dice en una frase, en vez de trece semanas de ceros', () => {
    expect(resumirSemanas(insumos()).texto).toContain('No hay nada previsto');
  });
});

describe('cómo voy · el resultado del periodo', () => {
  const hecho = (campos: Record<string, unknown>) => ({
    origen: 'documento',
    fecha: '2026-12-01',
    direction: 'in' as const,
    flow_class: 'operating' as const,
    kind: null,
    currency_code: 'PEN',
    amount_total: '1180.00',
    amount_net: '1000.00',
    amount_tax: '180.00',
    category_id: null,
    client_id: null,
    supplier_id: null,
    concepto: 'Venta',
    ...campos,
  });

  it('enseña el impuesto aparte y no dentro del resultado', () => {
    const { texto, datos } = resumirResultado({
      desde: '2026-12-01',
      hasta: '2026-12-31',
      hechos: [hecho({})],
    });
    expect(texto).toContain('ingresos (neto): S/ 1,000.00');
    expect(texto).toContain('no son del negocio');
    const pen = (datos as { por_moneda: { resultado: string; impuesto_cobrado: string }[] }).por_moneda[0];
    expect(pen?.resultado).toBe('1000.00');
    expect(pen?.impuesto_cobrado).toBe('180.00');
  });

  it('un retiro del dueño se ve y no se resta del resultado', () => {
    const { datos } = resumirResultado({
      desde: '2026-12-01',
      hasta: '2026-12-31',
      hechos: [
        hecho({}),
        hecho({
          origen: 'movimiento',
          direction: 'out',
          flow_class: 'non_operating',
          kind: 'owner_draw',
          amount_total: '500.00',
          amount_net: '500.00',
          amount_tax: '0',
          concepto: 'Retiro',
        }),
      ],
    });
    const pen = (datos as { por_moneda: { resultado: string; no_operativo: string }[] }).por_moneda[0];
    expect(pen?.resultado).toBe('1000.00');
    expect(pen?.no_operativo).toBe('-500.00');
  });

  it('sin operaciones lo dice', () => {
    expect(resumirResultado({ desde: '2026-12-01', hasta: '2026-12-31', hechos: [] }).texto).toContain(
      'No hay ninguna operación',
    );
  });
});

describe('cuánto deja cada trabajo', () => {
  const trabajo = {
    id: 'j1',
    name: 'Campaña de lanzamiento',
    client_id: 'cli',
    service_id: null,
    quote_id: 'q1',
    currency_code: 'PEN',
    price_net: '6000.00',
    quote_net: '6000.00',
    expected_cost: '2000.00',
    status: 'open',
    notes: null,
    created_at: '2026-11-01T00:00:00Z',
  };

  it('da los dos márgenes sobre el mismo precio acordado', () => {
    const { texto } = resumirTrabajos({
      trabajos: [trabajo],
      margenes: [
        {
          job_id: 'j1',
          currency_code: 'PEN',
          ingreso_neto: '3000.00',
          costo_neto: '2400.00',
          documentos: 1,
          costos: 2,
        },
      ],
      tiempos: [{ job_id: 'j1', minutos: 600, apuntes: 3, personas: 2 }],
      clientes: { cli: 'Clínica San Pablo' },
    });
    // cotizado (6000-2000)/6000 = 66,7 %; real (6000-2400)/6000 = 60,0 %
    expect(texto).toContain('cotizado 66.7 %');
    expect(texto).toContain('real 60.0 %');
    expect(texto).toContain('Clínica San Pablo');
    // utilidad 3600 entre 10 horas
    expect(texto).toContain('S/ 360.00 por hora');
    expect(texto).toContain('Se están comiendo el margen');
  });

  it('señala el que ya cuesta y no tiene nada facturado', () => {
    const { texto } = resumirTrabajos({
      trabajos: [trabajo],
      margenes: [
        {
          job_id: 'j1',
          currency_code: 'PEN',
          ingreso_neto: '0',
          costo_neto: '900.00',
          documentos: 0,
          costos: 1,
        },
      ],
    });
    expect(texto).toContain('Ya cuestan y no tienen nada facturado');
  });

  it('recuerda que margen no es markup', () => {
    expect(resumirTrabajos({ trabajos: [trabajo], margenes: [] }).texto).toContain(
      'Margen es sobre precio',
    );
  });

  it('sin trabajos explica de dónde sale un trabajo', () => {
    expect(resumirTrabajos({}).texto).toContain('al aprobar una cotización');
  });
});

describe('los demás resúmenes', () => {
  it('buscar un cliente nunca devuelve su correo', () => {
    const { texto } = resumirClientes({
      clientes: [{ cliente_id: 'c1', nombre: 'Clínica', ruc: '20123', tiene_correo: true, activo: true }],
    });
    expect(texto).toContain('tiene correo en su ficha');
    expect(texto).not.toContain('@');
  });

  it('una escritura confirma qué quedó anotado y qué no significa', () => {
    const { texto } = resumirEscritura('anotar_movimiento', {
      direccion: 'in',
      importe: '500.00',
      moneda: 'PEN',
      fecha: '2026-12-07',
      concepto: 'Adelanto',
    });
    expect(texto).toContain('entrada de 500.00 PEN');
    expect(texto).toContain('no mueve dinero de verdad');
  });

  it('una compra anotada recuerda que el impuesto es crédito fiscal', () => {
    expect(
      resumirEscritura('anotar_compra', { numero: 'F001-1', total: '118.00', moneda: 'PEN', neto: '100.00', impuesto: '18.00' })
        .texto,
    ).toContain('crédito fiscal');
  });
});
