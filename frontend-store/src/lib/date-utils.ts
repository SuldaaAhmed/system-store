import {
  addDays,
  addMonths,
  endOfDay,
  endOfMonth,
  endOfWeek,
  isAfter,
  isBefore,
  isValid,
  parseISO,
  startOfDay,
  startOfMonth,
  startOfWeek,
  subDays,
  subMonths,
} from "date-fns";
import type { DateRange } from "@/types/common.types";

export function toISODate(date?: Date | null) {
  if (!date || !isValid(date)) return undefined;
  return date.toISOString();
}

export function toDateOnly(date?: Date | null) {
  if (!date || !isValid(date)) return undefined;
  return date.toISOString().slice(0, 10);
}

export function parseDate(value?: string | null) {
  if (!value) return undefined;
  const parsed = parseISO(value);
  return isValid(parsed) ? parsed : undefined;
}

export function todayRange(): DateRange {
  const now = new Date();
  return { from: startOfDay(now), to: endOfDay(now) };
}

export function thisWeekRange(): DateRange {
  const now = new Date();
  return { from: startOfWeek(now, { weekStartsOn: 1 }), to: endOfWeek(now, { weekStartsOn: 1 }) };
}

export function thisMonthRange(): DateRange {
  const now = new Date();
  return { from: startOfMonth(now), to: endOfMonth(now) };
}

export function lastDaysRange(days: number): DateRange {
  const now = new Date();
  return { from: startOfDay(subDays(now, days - 1)), to: endOfDay(now) };
}

export function lastMonthsRange(months: number): DateRange {
  const now = new Date();
  return { from: startOfMonth(subMonths(now, months - 1)), to: endOfMonth(now) };
}

export function isDateInRange(date: Date, range?: DateRange) {
  if (!range?.from && !range?.to) return true;
  if (range.from && isBefore(date, startOfDay(range.from))) return false;
  if (range.to && isAfter(date, endOfDay(range.to))) return false;
  return true;
}

export function rangeToParams(range?: DateRange) {
  return {
    startDate: toDateOnly(range?.from),
    endDate: toDateOnly(range?.to),
  };
}

export { addDays, addMonths, endOfDay, startOfDay, subDays };