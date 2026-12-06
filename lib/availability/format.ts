import type { AvailabilitySlot, CalendarKind } from "./types";

const CURRENCY_FALLBACK = "USD";

export function formatPrice(
  amount: number | null | undefined,
  currency: string | null | undefined,
  locale: string,
): string | null {
  if (amount == null || Number.isNaN(amount) || amount < 0) return null;
  const code = (currency || CURRENCY_FALLBACK).toUpperCase();
  try {
    return new Intl.NumberFormat(locale, { style: "currency", currency: code }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${code}`;
  }
}

export function formatSlotRange(
  startAt: string,
  endAt: string,
  locale: string,
  timeZone?: string,
): string {
  const start = new Date(startAt);
  const end = new Date(endAt);
  const opts: Intl.DateTimeFormatOptions = {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    ...(timeZone ? { timeZone } : {}),
  };
  const startLabel = new Intl.DateTimeFormat(locale, opts).format(start);
  const endLabel = new Intl.DateTimeFormat(locale, {
    hour: "numeric",
    minute: "2-digit",
    ...(timeZone ? { timeZone } : {}),
  }).format(end);
  return `${startLabel} – ${endLabel}`;
}

export function slotOverlaps(a: Pick<AvailabilitySlot, "startAt" | "endAt">, b: Pick<AvailabilitySlot, "startAt" | "endAt">): boolean {
  const aStart = new Date(a.startAt).getTime();
  const aEnd = new Date(a.endAt).getTime();
  const bStart = new Date(b.startAt).getTime();
  const bEnd = new Date(b.endAt).getTime();
  if (!(aEnd > aStart && bEnd > bStart)) return false;
  return aStart < bEnd && bStart < aEnd;
}

export function validatePriceAmount(value: unknown): number | null | "invalid" {
  if (value === null || value === undefined || value === "") return null;
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n < 0) return "invalid";
  return n;
}

export function calendarKindLabelKey(kind: CalendarKind): "kindWork" | "kindFun" {
  return kind === "fun" ? "kindFun" : "kindWork";
}

/** Build a share URL for the public booking page. */
export function bookingShareUrl(origin: string, shareToken: string): string {
  const base = origin.replace(/\/$/, "");
  return `${base}/book/${encodeURIComponent(shareToken)}`;
}
