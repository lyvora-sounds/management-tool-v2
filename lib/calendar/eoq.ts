import type { BoardQuarterRange } from "@/lib/boardQuarters";
import { endOfLocalDay } from "@/lib/calendar/range";

/**
 * End-of-quarter deadline = the board quarter's endDate calendar day, at local
 * end-of-day (23:59:59.999), so that day is inclusive as a business day.
 * Uses the UTC Y-M-D of `range.endDate` interpreted in the viewer's local zone.
 */
export function resolveEoqDeadline(range: BoardQuarterRange): Date {
  const y = range.endDate.getUTCFullYear();
  const m = range.endDate.getUTCMonth();
  const d = range.endDate.getUTCDate();
  return endOfLocalDay(new Date(y, m, d));
}

export type DeadlineKind = "date" | "eoq";

/** True when dueDate matches the resolved EoQ for the given quarter (same local day). */
export function isEoqDeadline(
  dueDate: Date | null | undefined,
  quarterKey: string | null | undefined,
  calendar: BoardQuarterRange[],
): boolean {
  if (!dueDate || !quarterKey) return false;
  const range = calendar.find((entry) => entry.key === quarterKey);
  if (!range) return false;
  const eoq = resolveEoqDeadline(range);
  return (
    dueDate.getFullYear() === eoq.getFullYear() &&
    dueDate.getMonth() === eoq.getMonth() &&
    dueDate.getDate() === eoq.getDate()
  );
}

/** Planned timeline is present when the ticket has a due date or an EoQ quarter. */
export function hasMandatoryTimeline(input: {
  startDate?: Date | null;
  dueDate?: Date | null;
  quarter?: string | null;
  deadlineKind?: DeadlineKind | null;
}): boolean {
  if (input.deadlineKind === "eoq" && input.quarter?.trim()) return true;
  if (input.dueDate) return true;
  // Quarter alone (Brain Dump) is treated as end-of-quarter until the user picks a specific date.
  if (input.quarter?.trim() && !input.dueDate) return true;
  return false;
}
