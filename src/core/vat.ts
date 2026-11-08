import type { PriceBasis, PriceBreak, Vat } from "../providers/types.js";

/**
 * Standard VAT (KDV) rate in Turkey: 20 percent since 2023-07-10, the rate
 * electronic components and boards are sold at. Used only when a Turkish
 * provider does not state the rate itself, and marked `standard-rate` then.
 */
export const TR_STANDARD_VAT = 20;

const round = (value: number): number => Math.round(value * 1e6) / 1e6;

/**
 * One price break with both VAT views filled in from the quoted price, the
 * basis it is on and the rate. Without a rate, only the view the provider
 * quotes is known; with an unknown basis, neither is.
 */
export const priceBreak = (quantity: number, unitPrice: number, currency: string, basis: PriceBasis, vat: Vat): PriceBreak => {
  const factor = vat.rate == null ? null : 1 + vat.rate / 100;
  const exVat = basis.vat === "excluded" ? unitPrice : basis.vat === "included" && factor ? round(unitPrice / factor) : null;
  const incVat = basis.vat === "included" ? unitPrice : basis.vat === "excluded" && factor ? round(unitPrice * factor) : null;
  return { quantity, unitPrice, unitPriceExVat: exVat, unitPriceIncVat: incVat, currency };
};

export const UNKNOWN_VAT: Vat = { rate: null, source: null };
