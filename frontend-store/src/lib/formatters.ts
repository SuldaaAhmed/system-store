import { format, formatDistanceToNow, parseISO } from "date-fns";
import { DATE_FORMAT, DATETIME_FORMAT, DEFAULT_CURRENCY } from "./constants";

export function formatDate(value?: string | Date | null, pattern = DATE_FORMAT) {
  if (!value) return "—";
  const date = typeof value === "string" ? parseISO(value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  return format(date, pattern);
}

export function formatDateTime(value?: string | Date | null) {
  return formatDate(value, DATETIME_FORMAT);
}

export function formatRelativeTime(value?: string | Date | null) {
  if (!value) return "—";
  const date = typeof value === "string" ? parseISO(value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  return formatDistanceToNow(date, { addSuffix: true });
}

export function formatCurrency(
  value?: number | string | null,
  currency: string = DEFAULT_CURRENCY,
  locale = "en-US",
) {
  const amount = typeof value === "string" ? Number.parseFloat(value) : (value ?? 0);
  if (Number.isNaN(amount)) return "—";
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
  }).format(amount);
}

export function formatNumber(value?: number | string | null, locale = "en-US") {
  const amount = typeof value === "string" ? Number.parseFloat(value) : (value ?? 0);
  if (Number.isNaN(amount)) return "—";
  return new Intl.NumberFormat(locale).format(amount);
}

export function formatPercent(value?: number | null, fractionDigits = 1) {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return `${value.toFixed(fractionDigits)}%`;
}

export function formatStatus(status?: string | null) {
  if (!status) return "—";
  return status
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export function formatFileSize(bytes?: number | null) {
  if (!bytes && bytes !== 0) return "—";
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** index).toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}

export function formatPhone(value?: string | null) {
  if (!value) return "—";
  return value;
}