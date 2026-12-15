/**
 * CAL-E01 OpenAPI stubs until `pnpm api:types` after kiki-api deploys.
 * Keep shapes aligned with internal/calendar-e01-api-contract.md.
 */

export type DeadlineKind = "date" | "eoq";

export type CalendarCreateTaskBody = {
  title: string;
  listId: string;
  startDate?: string | null;
  dueDate?: string | null;
  quarter?: string | null;
  epicId?: string | null;
  deadlineKind?: DeadlineKind;
  /** Required when deadlineKind is eoq (IANA). */
  timeZone?: string;
};

export type CalendarTaskPatchBody = {
  startDate?: string | null;
  dueDate?: string | null;
  quarter?: string | null;
  deadlineKind?: DeadlineKind;
  timeZone?: string;
};

export type CalendarTaskDtoFields = {
  startDate: string | null;
  dueDate: string | null;
  deadlineKind: DeadlineKind;
  quarter: string | null;
  createdAt: string;
  kind: "tickets";
};
