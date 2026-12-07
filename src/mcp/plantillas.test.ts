import { describe, expect, it } from 'vitest';
import { esPlantilla, PLANTILLAS, redactar, type DatosDelCorreo } from './plantillas';

const BASE: DatosDelCorreo = {
  cliente: 'Clínica San Pablo',
  empresa: '3 Brothers MKT SAC',
  numero: 'F001-00123',
  moneda: 'PEN',
  total: '1180.00',
  cobrado: '0',
  pendiente: '1180.00',
  emitido: '2026-10-26',
  vence: '2026-11-25',
  dias: 10,
};

describe('las plantillas de correo', () => {
  it('escriben los importes con su símbolo y sus dos decimales', () => {
    const { texto } = redactar('factura_vencida', BASE);
    expect(texto).toContain('S/ 1,180.00');
    // Nunca el número pelado: «1180» y «S/ 1,180.00» no se leen igual en un
    // correo que reclama dinero.
    expect(texto).not.toContain('1180.00 PEN');
  });

  it('dicen cuánto lleva vencida en palabras, no en una resta que el cliente tenga que hacer', () => {
    expect(redactar('factura_vencida', BASE).texto).toContain('hace 10 días');
    expect(redactar('factura_vencida', { ...BASE, dias: 1 }).texto).toContain('ayer');
  });

  it('el aviso de cuota próxima habla en futuro', () => {
    const manana = redactar('cuota_proxima', { ...BASE, dias: -1 });
    expect(manana.asunto).toContain('mañana');
    expect(manana.texto).toContain('vence mañana');

    const hoy = redactar('cuota_proxima', { ...BASE, dias: 0 });
    expect(hoy.texto).toContain('vence hoy');
  });

  it('el agradecimiento dice si la factura queda saldada o cuánto falta', () => {
    const entera = redactar('gracias_por_el_pago', {
      ...BASE,
      cobrado: '1180.00',
      pendiente: '0',
    });
    expect(entera.texto).toContain('queda saldada');

    const media = redactar('gracias_por_el_pago', {
      ...BASE,
      cobrado: '600.00',
      pendiente: '580.00',
    });
    expect(media.texto).toContain('S/ 600.00');
    expect(media.texto).toContain('Queda un saldo de S/ 580.00');
  });

  it('firman con el nombre que diga el dueño y, si no dijo ninguno, con el de la empresa', () => {
    expect(redactar('factura_vencida', BASE, 'Nlima').texto).toMatch(/Saludos,\nNlima$/);
    expect(redactar('factura_vencida', BASE).texto).toMatch(/Saludos,\n3 Brothers MKT SAC$/);
  });

  it('no llevan nada de HTML', () => {
    // Un cuerpo de texto no puede llevar un enlace disfrazado ni un píxel de
    // seguimiento, y no hay nada que escapar.
    for (const p of PLANTILLAS) {
      const { texto, asunto } = redactar(p, BASE);
      expect(texto).not.toMatch(/<[a-z/]/i);
      expect(asunto).not.toMatch(/<[a-z/]/i);
    }
  });

  it('nombran siempre el documento en el asunto', () => {
    for (const p of PLANTILLAS) {
      expect(redactar(p, BASE).asunto).toContain('F001-00123');
    }
  });

  it('aguantan una moneda que el producto no conoce sin inventarle un símbolo', () => {
    const { texto } = redactar('factura_vencida', { ...BASE, moneda: 'EUR', pendiente: '90.00' });
    expect(texto).toContain('90.00 EUR');
  });

  it('aguantan un documento sin fecha de vencimiento', () => {
    const { texto } = redactar('factura_vencida', { ...BASE, vence: null, dias: null });
    expect(texto).toContain('sin fecha');
  });

  it('reconocen una plantilla y rechazan lo que no lo es', () => {
    expect(esPlantilla('factura_vencida')).toBe(true);
    expect(esPlantilla('lo_que_quiera_el_agente')).toBe(false);
    expect(esPlantilla(42)).toBe(false);
  });
});
