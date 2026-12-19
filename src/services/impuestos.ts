/**
 * Retenciones que Mercado Libre hace a vendedores personas físicas en México (2026, plataformas digitales,
 * enajenación de bienes). Fuente: blogs contables, no se confirmó contra la Ley de Ingresos ni la RMF 2026.
 *  - Con RFC registrado: ISR 2.5 % y la mitad del IVA (8 %), ambos sobre el precio sin IVA.
 *  - Sin RFC: ISR 20 % sobre el precio total y el IVA completo (16 %) sobre el precio sin IVA.
 * Son pagos anticipados de impuestos (acreditables en tu declaración), pero no te llegan con la venta.
 */
export interface Retenciones {
  isr: number;
  iva: number;
}

export function retenciones(precio: number, conRfc: boolean): Retenciones {
  const base = precio / 1.16;
  return conRfc
    ? { isr: redondear(base * 0.025), iva: redondear(base * 0.08) }
    : { isr: redondear(precio * 0.2), iva: redondear(base * 0.16) };
}

const redondear = (n: number) => Math.round(n * 100) / 100;
