import { DEFAULT_CURRENCY } from "./constants";

export function parseCurrency(value?: string | number | null): number {
  if (value === null || value === undefined) return 0;
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  const cleaned = value.replace(/[^0-9.-]+/g, "");
  const parsed = Number.parseFloat(cleaned);
  return Number.isNaN(parsed) ? 0 : parsed;
}

export function roundCurrency(value: number, fractionDigits = 2) {
  const factor = 10 ** fractionDigits;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function calculateLineTotal(quantity: number, unitPrice: number, discount = 0) {
  const subtotal = quantity * unitPrice;
  const discountAmount = discount > 0 ? (subtotal * discount) / 100 : 0;
  return roundCurrency(subtotal - discountAmount);
}

export function calculateTax(amount: number, taxRate = 0) {
  if (!taxRate) return 0;
  return roundCurrency((amount * taxRate) / 100);
}

export function currencySymbol(currency: string = DEFAULT_CURRENCY, locale = "en-US") {
  const parts = new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
  }).formatToParts(0);
  return parts.find((part) => part.type === "currency")?.value ?? currency;
}