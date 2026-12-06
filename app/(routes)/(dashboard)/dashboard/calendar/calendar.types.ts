import type { CalendarKind } from "@/lib/availability/types";

export type CalendarTask = {
  id: string;
  title: string;
  completed: boolean;
  dueDate: string;
  startDate?: string | null;
  kind?: "tickets";
  calendarKind?: CalendarKind;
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
  calendarKind?: CalendarKind;
};

export type CalendarDayItem =
  | { type: "ticket"; item: CalendarTask }
  | { type: "busy"; item: CalendarBusy };

export function isCalendarBusy(raw: Record<string, unknown>): boolean {
  return raw.busyOnly === true || raw.kind === "events" || raw.kind === "other";
}
