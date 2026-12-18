import type { CalendarKind as CalendarFlavor } from "@/lib/availability/types";
import type { CalendarFilterApiOptions } from "./fetch";
import { isBusyOnly, isEventItem, type CalendarItem, type CalendarTaskItem } from "./items";

export type CalendarItemTypeFilter = "all" | "tickets" | "events" | "tasks";
export type CalendarFlavorFilter = "all" | CalendarFlavor;
export type CalendarStatusFilter = "all" | "pending" | "completed";
export type CalendarArchiveFilter = "active" | "archived" | "all";
export type CalendarDeadlineFilter = "all" | "date" | "eoq";
export type CalendarPriorityFilter = "all" | "urgent" | "high" | "medium" | "low" | "none";

/**
 * Filter option entries in the calendar filter panel. Boards carry `title` + `color`,
 * people carry `label` (name, or email when nameless), epics/labels carry `boardId` so
 * selecting a board can scope them cleanly.
 */
export type CalendarFilterBoardOption = { id: string; title: string; color: string | null };
export type CalendarFilterListOption = { id: string; title: string; boardId: string };
export type CalendarFilterPersonOption = {
  id: string;
  label: string;
  timeZone?: string | null;
};
export type CalendarFilterEpicOption = {
  id: string;
  title: string;
  color: string;
  boardId: string;
};
export type CalendarFilterLabelOption = {
  id: string;
  title: string;
  color: string;
  boardId: string;
};
export type CalendarFilterOption = CalendarFilterBoardOption | CalendarFilterPersonOption;

export type CalendarFilters = {
  itemType: CalendarItemTypeFilter;
  /** Work / fun calendars. "all" = both. Rows without a kind count as work. */
  flavor: CalendarFlavorFilter;
  status: CalendarStatusFilter;
  archiveStatus: CalendarArchiveFilter;
  /** "all" or a board id. Specific board drops busy rows. */
  boardId: string;
  /** "all" | "unassigned" | userId. Non-"all" drops busy rows. */
  personId: string;
  priority: CalendarPriorityFilter;
  /** "all" or quarter key e.g. "2026-Q4". */
  quarter: string;
  deadlineKind: CalendarDeadlineFilter;
  /** "all" or epicId. */
  epicId: string;
  /** Task must include ALL selected label ids. */
  labelIds: string[];
};

export const EMPTY_CALENDAR_FILTERS: CalendarFilters = {
  itemType: "all",
  flavor: "all",
  status: "all",
  archiveStatus: "active",
  boardId: "all",
  personId: "all",
  priority: "all",
  quarter: "all",
  deadlineKind: "all",
  epicId: "all",
  labelIds: [],
};

export type CalendarFilterOptions = {
  boards: CalendarFilterBoardOption[];
  lists: CalendarFilterListOption[];
  people: CalendarFilterPersonOption[];
  epics: CalendarFilterEpicOption[];
  labels: CalendarFilterLabelOption[];
  quarters: string[];
};

function isTaskItem(item: CalendarItem): item is CalendarTaskItem {
  return !isBusyOnly(item) && "list" in item;
}

/**
 * Apply every active filter dimension with AND. Busy rows carry no ticket fields
 * (board, people, status, priority, quarter, deadlineKind, epic, labels, archived state),
 * so constraints on ticket-only fields drop busy rows; `archiveStatus: "active"` keeps them.
 */
export function applyCalendarFilters(
  items: CalendarItem[],
  filters: CalendarFilters,
  options?: Pick<CalendarFilterOptions, "labels">,
): CalendarItem[] {
  const needsBoardTicketConstraint =
    filters.archiveStatus === "archived" ||
    filters.boardId !== "all" ||
    filters.priority !== "all" ||
    filters.quarter !== "all" ||
    filters.deadlineKind !== "all" ||
    filters.epicId !== "all" ||
    filters.labelIds.length > 0;

  const needsTicketConstraint =
    needsBoardTicketConstraint ||
    filters.status !== "all" ||
    filters.personId !== "all";

  if (
    filters.itemType === "all" &&
    filters.flavor === "all" &&
    filters.archiveStatus === "active" &&
    !needsTicketConstraint
  ) {
    return items.filter((item) => !isTaskItem(item) || !item.archived);
  }

  return items.filter((item) => {
    if (filters.flavor !== "all" && (item.calendarKind ?? "work") !== filters.flavor) {
      return false;
    }

    if (isEventItem(item)) {
      if (filters.itemType === "tickets") return false;
      if (filters.itemType === "events" && item.itemType !== "event") return false;
      if (filters.itemType === "tasks" && item.itemType !== "task") return false;
      if (needsBoardTicketConstraint) return false;

      if (filters.status !== "all") {
        if (item.itemType !== "task") return false;
        if (filters.status === "pending" && item.completed) return false;
        if (filters.status === "completed" && !item.completed) return false;
      }

      if (filters.personId !== "all") {
        if (filters.personId === "unassigned") return false;
        const matchesOwner = item.owner.id === filters.personId;
        const matchesGuest = item.guests.some((g) => g.userId === filters.personId);
        if (!matchesOwner && !matchesGuest) return false;
      }

      return true;
    }

    if (!isTaskItem(item)) {
      if (filters.itemType === "tickets" || filters.itemType === "tasks") return false;
      return !needsTicketConstraint;
    }

    if (filters.itemType === "events" || filters.itemType === "tasks") return false;

    const isArchived = Boolean(item.archived);
    if (filters.archiveStatus === "active" && isArchived) return false;
    if (filters.archiveStatus === "archived" && !isArchived) return false;

    if (filters.status === "pending" && item.completed) return false;
    if (filters.status === "completed" && !item.completed) return false;

    if (filters.boardId !== "all" && item.list.boardId !== filters.boardId) return false;

    if (filters.personId !== "all") {
      const people = item.people ?? [];
      if (filters.personId === "unassigned") {
        if (people.length > 0) return false;
      } else if (!people.some((p) => p.id === filters.personId)) {
        return false;
      }
    }

    if (filters.priority !== "all") {
      if (filters.priority === "none") {
        if (item.priority) return false;
      } else if (item.priority !== filters.priority) {
        return false;
      }
    }

    if (filters.quarter !== "all" && item.quarter !== filters.quarter) return false;

    if (filters.deadlineKind !== "all" && item.deadlineKind !== filters.deadlineKind) {
      return false;
    }

    if (filters.epicId !== "all" && item.epic?.id !== filters.epicId) return false;

    if (filters.labelIds.length > 0) {
      const taskLabelIds = (item.labels ?? []).map((l) => l.id);
      if (options?.labels) {
        const labelBoardById = new Map(options.labels.map((l) => [l.id, l.boardId]));
        const byBoard = new Map<string, string[]>();
        let allMapped = true;
        for (const id of filters.labelIds) {
          const boardId = labelBoardById.get(id);
          if (!boardId) {
            allMapped = false;
            break;
          }
          const group = byBoard.get(boardId) ?? [];
          group.push(id);
          byBoard.set(boardId, group);
        }
        if (allMapped && byBoard.size > 1) {
          const requiredForBoard = byBoard.get(item.list.boardId);
          if (!requiredForBoard || !requiredForBoard.every((id) => taskLabelIds.includes(id))) {
            return false;
          }
          return true;
        }
      }
      if (!filters.labelIds.every((id) => taskLabelIds.includes(id))) return false;
    }

    return true;
  });
}

/** Options for the filter panel, derived from the loaded items alone. */
export function collectCalendarFilterOptions(items: CalendarItem[]): CalendarFilterOptions {
  return mergeCalendarFilterOptions(items, [], null);
}

/**
 * Merge filter options from the API `/v1/calendar/options`, `useBoardsStore` boards,
 * and currently loaded calendar items, deduplicating and sorting every dimension.
 */
export function mergeCalendarFilterOptions(
  items: CalendarItem[],
  storeBoards: { id: string; title: string; color?: string | null }[],
  apiOptions: CalendarFilterApiOptions | null,
): CalendarFilterOptions {
  const boards = new Map<string, CalendarFilterBoardOption>();
  const lists = new Map<string, CalendarFilterListOption>();
  const people = new Map<string, CalendarFilterPersonOption>();
  const epics = new Map<string, CalendarFilterEpicOption>();
  const labels = new Map<string, CalendarFilterLabelOption>();
  const quarters = new Set<string>();

  const upsertPerson = (id: string, label: string, timeZone?: string | null, hasTzField = false) => {
    const existing = people.get(id);
    if (!existing) {
      const entry: CalendarFilterPersonOption = { id, label };
      if (hasTzField || typeof timeZone === "string") {
        entry.timeZone = typeof timeZone === "string" ? timeZone : null;
      }
      people.set(id, entry);
      return;
    }
    if (!existing.timeZone && typeof timeZone === "string" && timeZone) {
      existing.timeZone = timeZone;
    }
  };

  if (apiOptions) {
    for (const b of apiOptions.boards) {
      if (!boards.has(b.id)) boards.set(b.id, { id: b.id, title: b.title, color: b.color ?? null });
    }
    for (const l of apiOptions.lists ?? []) {
      if (!lists.has(l.id)) lists.set(l.id, l);
    }
    for (const p of apiOptions.people) {
      upsertPerson(p.id, p.name?.trim() || p.email, p.timeZone, "timeZone" in p && p.timeZone !== undefined);
    }
    for (const e of apiOptions.epics) {
      if (!epics.has(e.id)) epics.set(e.id, e);
    }
    for (const l of apiOptions.labels) {
      if (!labels.has(l.id)) labels.set(l.id, l);
    }
    for (const q of apiOptions.quarters) {
      quarters.add(q);
    }
  }

  for (const b of storeBoards) {
    if (!boards.has(b.id)) {
      boards.set(b.id, { id: b.id, title: b.title, color: b.color ?? null });
    }
  }

  for (const item of items) {
    if (isEventItem(item)) {
      // A Google event has no owner or guests of its own.
      if (item.source === "google") continue;
      upsertPerson(
        item.owner.id,
        item.owner.name?.trim() || item.owner.email,
        item.owner.timeZone,
      );
      for (const guest of item.guests) {
        if (guest.userId) {
          upsertPerson(guest.userId, guest.name?.trim() || guest.email, guest.timeZone);
        }
      }
      continue;
    }
    if (!isTaskItem(item)) continue;
    const { id, title, color } = item.list.board;
    if (!boards.has(id)) boards.set(id, { id, title, color: color ?? null });
    for (const person of item.people ?? []) {
      upsertPerson(person.id, person.name?.trim() || person.email, person.timeZone);
    }
    if (item.epic && !epics.has(item.epic.id)) {
      epics.set(item.epic.id, { ...item.epic, boardId: item.list.boardId });
    }
    for (const label of item.labels ?? []) {
      if (!labels.has(label.id)) {
        labels.set(label.id, { ...label, boardId: item.list.boardId });
      }
    }
    if (item.quarter) quarters.add(item.quarter);
  }

  return {
    boards: [...boards.values()].sort((a, b) => a.title.localeCompare(b.title)),
    lists: [...lists.values()],
    people: [...people.values()].sort((a, b) => a.label.localeCompare(b.label)),
    epics: [...epics.values()].sort((a, b) => a.title.localeCompare(b.title)),
    labels: [...labels.values()].sort((a, b) => a.title.localeCompare(b.title)),
    quarters: [...quarters].sort((a, b) => a.localeCompare(b)),
  };
}

/** Number of active filter dimensions, shown on the trigger badge (matches BoardFilters). */
export function activeFilterCount(filters: CalendarFilters): number {
  return [
    filters.itemType !== "all",
    filters.flavor !== "all",
    filters.status !== "all",
    filters.archiveStatus !== "active",
    filters.boardId !== "all",
    filters.personId !== "all",
    filters.priority !== "all",
    filters.quarter !== "all",
    filters.deadlineKind !== "all",
    filters.epicId !== "all",
    filters.labelIds.length > 0,
  ].filter(Boolean).length;
}
