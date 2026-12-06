import type { CalendarBusyItem, CalendarKind } from "./types";

export type DiscreteBusySource = {
  id: string;
  startAt: string;
  endAt: string;
  calendarKind?: CalendarKind;
  /** When false, the viewer may see full details (owner). */
  revealDetails: boolean;
  title?: string | null;
  kind?: "events" | "other";
};

export type DiscreteCalendarRow =
  | CalendarBusyItem
  | {
      id: string;
      kind: "events" | "other";
      busyOnly: false;
      title: string;
      startDate: string;
      dueDate: string;
      calendarKind?: CalendarKind;
    };

/**
 * KI-00130 discrete busy: non-owners never see title/details for busy intervals.
 */
export function toDiscreteCalendarRow(source: DiscreteBusySource): DiscreteCalendarRow {
  const kind = source.kind ?? "events";
  if (!source.revealDetails) {
    return {
      id: source.id,
      kind,
      busyOnly: true,
      startDate: source.startAt,
      dueDate: source.endAt,
      calendarKind: source.calendarKind,
    };
  }
  return {
    id: source.id,
    kind,
    busyOnly: false,
    title: (source.title && source.title.trim()) || "Busy",
    startDate: source.startAt,
    dueDate: source.endAt,
    calendarKind: source.calendarKind,
  };
}

export function isBusyOnly(row: DiscreteCalendarRow): row is CalendarBusyItem {
  return row.busyOnly === true;
}

export function displayBusyTitle(row: DiscreteCalendarRow, busyLabel: string): string {
  if (isBusyOnly(row)) return busyLabel;
  return row.title;
}

/** Parse a calendar API row that may already be busy-only. */
export function normalizeCalendarBusyRow(raw: Record<string, unknown>): DiscreteCalendarRow | null {
  if (typeof raw.id !== "string") return null;
  const kind = raw.kind === "other" ? "other" : raw.kind === "events" ? "events" : null;
  if (!kind) return null;
  const startDate =
    typeof raw.startDate === "string"
      ? raw.startDate
      : typeof raw.startAt === "string"
        ? raw.startAt
        : null;
  const dueDate =
    typeof raw.dueDate === "string"
      ? raw.dueDate
      : typeof raw.endAt === "string"
        ? raw.endAt
        : null;
  if (!startDate || !dueDate) return null;
  const calendarKind =
    raw.calendarKind === "fun" || raw.calendarKind === "work" ? raw.calendarKind : undefined;

  if (raw.busyOnly === true) {
    return { id: raw.id, kind, busyOnly: true, startDate, dueDate, calendarKind };
  }

  return {
    id: raw.id,
    kind,
    busyOnly: false,
    title: typeof raw.title === "string" && raw.title.trim() ? raw.title : "Busy",
    startDate,
    dueDate,
    calendarKind,
  };
}

export function filterByCalendarKind<T extends { calendarKind?: CalendarKind }>(
  rows: T[],
  kinds: Set<CalendarKind> | null,
): T[] {
  if (!kinds || kinds.size === 0) return rows;
  // Tickets and legacy rows without a kind are treated as work.
  return rows.filter((row) => kinds.has(row.calendarKind ?? "work"));
}
