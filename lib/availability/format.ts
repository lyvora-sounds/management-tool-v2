import type { CalendarKind } from "./types";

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

export function formatPriceCents(
  cents: number | null | undefined,
  currency: string | null | undefined,
  locale: string,
): string | null {
  if (cents == null || Number.isNaN(cents) || cents < 0) return null;
  return formatPrice(cents / 100, currency, locale);
}

export function formatSlotRange(
  startAt: string,
  endAt: string,
  locale: string,
  timeZone?: string,
): string {
  const start = new Date(startAt);
  const end = new Date(endAt);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return "—";
  }

  const formatWithZone = (tz?: string) => {
    const startLabel = new Intl.DateTimeFormat(locale, {
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      ...(tz ? { timeZone: tz } : {}),
    }).format(start);
    const endLabel = new Intl.DateTimeFormat(locale, {
      hour: "numeric",
      minute: "2-digit",
      ...(tz ? { timeZone: tz } : {}),
    }).format(end);
    return `${startLabel} – ${endLabel}`;
  };

  if (timeZone) {
    try {
      return formatWithZone(timeZone);
    } catch {
      return formatWithZone();
    }
  }
  return formatWithZone();
}

type SlotInterval =
  | { startsAt: string; endsAt: string }
  | { startAt: string; endAt: string };

function readIntervalBounds(slot: SlotInterval): [number, number] {
  if ("startsAt" in slot) {
    return [new Date(slot.startsAt).getTime(), new Date(slot.endsAt).getTime()];
  }
  return [new Date(slot.startAt).getTime(), new Date(slot.endAt).getTime()];
}

export function slotOverlaps(a: SlotInterval, b: SlotInterval): boolean {
  const [aStart, aEnd] = readIntervalBounds(a);
  const [bStart, bEnd] = readIntervalBounds(b);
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
