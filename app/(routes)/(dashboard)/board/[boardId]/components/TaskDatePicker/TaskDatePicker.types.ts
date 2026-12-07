import type { BoardQuarterDto } from "@/lib/boardQuarters";
import type { DeadlineKind } from "@/lib/calendar/stubs";

export type TaskDatePickerProps = {
  taskId: string;
  listId: string;
  startDate: Date | null;
  dueDate: Date | null;
  quarter?: string | null;
  deadlineKind?: DeadlineKind;
  boardQuarters?: BoardQuarterDto[];
  hideTrigger?: boolean;
  /** When true, due date or EoQ is required (cannot clear timeline). */
  requireDeadline?: boolean;
  /** Return false to block the PATCH (e.g. quarter date mismatch). */
  beforeSave?: (
    startDate: Date | null,
    dueDate: Date | null,
    meta?: { deadlineKind: DeadlineKind; quarter: string | null },
  ) => boolean;
  onSaved?: (
    startDate: Date | null,
    dueDate: Date | null,
    meta?: { deadlineKind: DeadlineKind; quarter: string | null },
  ) => void;
};
