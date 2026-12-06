/**
 * Calendar page types (CAL-E01 views + CAL-E02 availability layers).
 *
 * Two different "kind" concepts live side by side and must not be mixed:
 *  - `CalendarKind` ("tickets" | "events" | "other") is the row filter (KI-00124).
 *  - `CalendarFlavor` ("work" | "fun") is the calendar a row belongs to (CAL-E02).
 */
import type { CalendarKind as CalendarFlavor } from "@/lib/availability/types";

export type {
  CalendarBusyItem,
  CalendarItem,
  CalendarKind,
  CalendarTaskItem,
  DeadlineKind,
} from "@/lib/calendar/items";

/** @deprecated Prefer CalendarItem — kept for older imports. */
export type CalendarTask = {
  id: string;
  title: string;
  completed: boolean;
  dueDate: string;
  startDate?: string | null;
  deadlineKind?: "date" | "eoq";
  quarter?: string | null;
  createdAt?: string;
  kind?: "tickets";
  calendarKind?: CalendarFlavor;
  list: {
    title: string;
    boardId: string;
    board: { id: string; title: string; color: string | null };
  };
};

/** Discrete busy block (KI-00130) from events/other calendar rows. */
export type CalendarBusy = {
  id: string;
  kind: "events" | "other";
  busyOnly: true;
  startDate: string;
  dueDate: string;
  calendarKind?: CalendarFlavor;
};

export type CalendarDayItem =
  | { type: "ticket"; item: CalendarTask }
  | { type: "busy"; item: CalendarBusy };

export function isCalendarBusy(raw: Record<string, unknown>): boolean {
  return raw.busyOnly === true || raw.kind === "events" || raw.kind === "other";
}
