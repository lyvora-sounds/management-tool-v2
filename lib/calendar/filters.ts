import type { CalendarKind as CalendarFlavor } from "@/lib/availability/types";
import { isBusyOnly, type CalendarItem } from "./items";

/**
 * One entry in the calendar filter panel. Boards carry `title` + `color`,
 * people carry `label` (their name, or their email when they have no name).
 */
export type CalendarFilterBoardOption = { id: string; title: string; color: string | null };
export type CalendarFilterPersonOption = { id: string; label: string };
export type CalendarFilterOption = CalendarFilterBoardOption | CalendarFilterPersonOption;

/** Calendar filter state. An empty array means "no constraint" for that dimension. */
export type CalendarFilters = {
  /** Work / fun calendars. Empty = both. Rows without a kind count as work. */
  flavors: CalendarFlavor[];
  /** Board ids. Non-empty hides busy rows, which have no board. */
  boardIds: string[];
  /** Person ids (assignee, QA, reporter, code reviewer, collaborators). */
  personIds: string[];
};

export const EMPTY_CALENDAR_FILTERS: CalendarFilters = {
  flavors: [],
  boardIds: [],
  personIds: [],
};

export type CalendarFilterOptions = {
  boards: CalendarFilterBoardOption[];
  people: CalendarFilterPersonOption[];
};

function hasBoard(item: CalendarItem): item is Extract<CalendarItem, { list: unknown }> {
  return !isBusyOnly(item) && "list" in item;
}

function personIdsOf(item: CalendarItem): string[] {
  if (!("people" in item) || !item.people) return [];
  return item.people.map((person) => person.id);
}

/**
 * Apply every selected dimension with AND. Busy rows carry no board or people,
 * so any board/person constraint drops them.
 */
export function applyCalendarFilters(
  items: CalendarItem[],
  filters: CalendarFilters,
): CalendarItem[] {
  const flavors = new Set(filters.flavors);
  const boards = new Set(filters.boardIds);
  const people = new Set(filters.personIds);

  if (flavors.size === 0 && boards.size === 0 && people.size === 0) return items;

  return items.filter((item) => {
    if (flavors.size > 0 && !flavors.has(item.calendarKind ?? "work")) return false;
    if (boards.size > 0) {
      if (!hasBoard(item) || !boards.has(item.list.boardId)) return false;
    }
    if (people.size > 0) {
      if (isBusyOnly(item)) return false;
      if (!personIdsOf(item).some((id) => people.has(id))) return false;
    }
    return true;
  });
}

/** Options for the filter panel, derived from the loaded items (no extra request). */
export function collectCalendarFilterOptions(items: CalendarItem[]): CalendarFilterOptions {
  const boards = new Map<string, CalendarFilterBoardOption>();
  const people = new Map<string, CalendarFilterPersonOption>();

  for (const item of items) {
    if (!hasBoard(item)) continue;
    const { id, title, color } = item.list.board;
    if (!boards.has(id)) boards.set(id, { id, title, color: color ?? null });
    for (const person of "people" in item && item.people ? item.people : []) {
      if (!people.has(person.id)) {
        people.set(person.id, { id: person.id, label: person.name?.trim() || person.email });
      }
    }
  }

  return {
    boards: [...boards.values()].sort((a, b) => a.title.localeCompare(b.title)),
    people: [...people.values()].sort((a, b) => a.label.localeCompare(b.label)),
  };
}

/** Number of selected values, shown on the trigger badge. */
export function activeFilterCount(filters: CalendarFilters): number {
  return filters.flavors.length + filters.boardIds.length + filters.personIds.length;
}
