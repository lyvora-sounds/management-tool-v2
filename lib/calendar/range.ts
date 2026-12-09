/** Day / week / month window helpers for the personal calendar (Mon-first weeks). */

export type CalendarView = "day" | "week" | "month";

export type DateRange = {
  from: Date;
  to: Date;
};

function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
}

function endOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);
}

/** Monday-first start of the week containing `date`. */
export function startOfWeekMonday(date: Date): Date {
  const day = startOfLocalDay(date);
  const offset = (day.getDay() + 6) % 7;
  day.setDate(day.getDate() - offset);
  return day;
}

export function endOfWeekMonday(date: Date): Date {
  const start = startOfWeekMonday(date);
  return endOfLocalDay(new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6));
}

export function rangeForView(view: CalendarView, anchor: Date): DateRange {
  if (view === "day") {
    return { from: startOfLocalDay(anchor), to: endOfLocalDay(anchor) };
  }
  if (view === "week") {
    return { from: startOfWeekMonday(anchor), to: endOfWeekMonday(anchor) };
  }
  const from = new Date(anchor.getFullYear(), anchor.getMonth(), 1, 0, 0, 0, 0);
  const to = endOfLocalDay(new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0));
  return { from, to };
}

/** Inclusive local-day intersection of [start, due] with [from, to]. Missing start uses due; missing due uses start. */
export function intervalIntersectsRange(
  start: Date | null | undefined,
  due: Date | null | undefined,
  range: DateRange,
): boolean {
  const a = start ?? due;
  const b = due ?? start;
  if (!a || !b) return false;
  const left = startOfLocalDay(a <= b ? a : b).getTime();
  const right = endOfLocalDay(a <= b ? b : a).getTime();
  return left <= range.to.getTime() && right >= range.from.getTime();
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

export function shiftAnchor(view: CalendarView, anchor: Date, direction: -1 | 1): Date {
  if (view === "day") return addDays(anchor, direction);
  if (view === "week") return addDays(anchor, direction * 7);
  return new Date(anchor.getFullYear(), anchor.getMonth() + direction, 1);
}

export function daysInRange(range: DateRange): Date[] {
  const days: Date[] = [];
  let cursor = startOfLocalDay(range.from);
  const end = startOfLocalDay(range.to).getTime();
  while (cursor.getTime() <= end) {
    days.push(new Date(cursor));
    cursor = addDays(cursor, 1);
  }
  return days;
}

export function toIsoDateParam(date: Date): string {
  return date.toISOString();
}

export function isDateInViewPeriod(
  date: Date,
  view: CalendarView,
  anchor: Date,
  selected?: Date | null,
): boolean {
  const range = rangeForView(view, view === "day" ? (selected ?? anchor) : anchor);
  const ms = startOfLocalDay(date).getTime();
  return ms >= range.from.getTime() && ms <= range.to.getTime();
}

export { startOfLocalDay, endOfLocalDay };
