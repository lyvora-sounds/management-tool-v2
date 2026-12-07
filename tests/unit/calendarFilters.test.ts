import { describe, expect, it } from "vitest";
import {
  EMPTY_CALENDAR_FILTERS,
  activeFilterCount,
  applyCalendarFilters,
  collectCalendarFilterOptions,
  type CalendarFilters,
} from "@/lib/calendar/filters";
import { normalizeCalendarTask, type CalendarItem } from "@/lib/calendar/items";

function task(overrides: Partial<CalendarItem> & Record<string, unknown>): CalendarItem {
  return {
    id: "t1",
    title: "Ticket",
    completed: false,
    startDate: null,
    dueDate: "2026-12-10T12:00:00.000Z",
    deadlineKind: "date",
    quarter: null,
    createdAt: "2026-11-01T10:00:00.000Z",
    kind: "tickets",
    calendarKind: "work",
    list: {
      title: "Todo",
      boardId: "b1",
      board: { id: "b1", title: "Board one", color: "#6366f1" },
    },
    people: [],
    ...overrides,
  } as CalendarItem;
}

const busyEvent = {
  id: "e1",
  kind: "events",
  busyOnly: true,
  startDate: "2026-12-10T10:00:00.000Z",
  dueDate: "2026-12-10T11:00:00.000Z",
  calendarKind: "work",
} as CalendarItem;

const funTask = task({
  id: "f1",
  calendarKind: "fun",
  list: {
    title: "Ideas",
    boardId: "b2",
    board: { id: "b2", title: "Board two", color: "#22c55e" },
  },
});

const workTask = task({ id: "w1", calendarKind: "work" });

const legacyTask = task({ id: "l1", calendarKind: undefined });

const alice = { id: "u1", name: "Alice Ng", email: "alice@example.com" };
const bob = { id: "u2", name: null, email: "bob@example.com" };
const carol = { id: "u3", name: "Carol Ruiz", email: "carol@example.com" };

const assignedTask = task({ id: "a1", people: [alice] });
const collaboratedTask = task({
  id: "a2",
  people: [bob, carol],
  list: {
    title: "Doing",
    boardId: "b2",
    board: { id: "b2", title: "Board two", color: "#22c55e" },
  },
});

const ids = (items: CalendarItem[]) => items.map((item) => item.id);

describe("applyCalendarFilters", () => {
  it("leaves the list untouched when nothing is selected", () => {
    const items = [workTask, funTask, busyEvent];
    const filtered = applyCalendarFilters(items, EMPTY_CALENDAR_FILTERS);
    expect(filtered).toEqual(items);
  });

  it("keeps only fun rows when fun is the only flavor, and drops rows with no kind", () => {
    const items = [workTask, funTask, legacyTask, busyEvent];
    const filters: CalendarFilters = { ...EMPTY_CALENDAR_FILTERS, flavors: ["fun"] };
    expect(ids(applyCalendarFilters(items, filters))).toEqual(["f1"]);
  });

  it("keeps work rows (including rows without a kind) when work is the only flavor", () => {
    const items = [workTask, funTask, legacyTask, busyEvent];
    const filters: CalendarFilters = { ...EMPTY_CALENDAR_FILTERS, flavors: ["work"] };
    // Busy rows also carry a calendar kind, so a flavor alone does not drop them.
    expect(ids(applyCalendarFilters(items, filters))).toEqual(["w1", "l1", "e1"]);
  });

  it("drops a fun busy row when only work is selected", () => {
    const funBusy = { ...busyEvent, id: "e2", calendarKind: "fun" } as CalendarItem;
    const filters: CalendarFilters = { ...EMPTY_CALENDAR_FILTERS, flavors: ["work"] };
    expect(ids(applyCalendarFilters([workTask, funBusy], filters))).toEqual(["w1"]);
  });

  it("keeps only tasks on the selected boards and always drops busy rows", () => {
    const items = [workTask, funTask, busyEvent];
    const filters: CalendarFilters = { ...EMPTY_CALENDAR_FILTERS, boardIds: ["b2"] };
    expect(ids(applyCalendarFilters(items, filters))).toEqual(["f1"]);
  });

  it("keeps a task when any of its people is selected", () => {
    const items = [assignedTask, collaboratedTask, workTask];
    const filters: CalendarFilters = { ...EMPTY_CALENDAR_FILTERS, personIds: ["u3"] };
    expect(ids(applyCalendarFilters(items, filters))).toEqual(["a2"]);
    const byAssignee: CalendarFilters = { ...EMPTY_CALENDAR_FILTERS, personIds: ["u1"] };
    expect(ids(applyCalendarFilters(items, byAssignee))).toEqual(["a1"]);
  });

  it("drops busy rows when the person filter is active", () => {
    const items = [task({ id: "p1", people: [alice] }), busyEvent];
    const filters: CalendarFilters = { ...EMPTY_CALENDAR_FILTERS, personIds: ["u1"] };
    expect(ids(applyCalendarFilters(items, filters))).toEqual(["p1"]);
  });

  it("combines board and person filters with AND", () => {
    const sameBoardOtherPerson = task({
      id: "a3",
      people: [alice],
      list: {
        title: "Doing",
        boardId: "b2",
        board: { id: "b2", title: "Board two", color: "#22c55e" },
      },
    });
    const items = [assignedTask, collaboratedTask, sameBoardOtherPerson];
    const filters: CalendarFilters = {
      ...EMPTY_CALENDAR_FILTERS,
      boardIds: ["b2"],
      personIds: ["u3"],
    };
    expect(ids(applyCalendarFilters(items, filters))).toEqual(["a2"]);
  });
});

describe("collectCalendarFilterOptions", () => {
  it("returns unique boards sorted by title and unique people sorted by label", () => {
    const items = [
      task({ id: "x1", people: [bob] }),
      assignedTask,
      collaboratedTask,
      task({
        id: "x2",
        people: [alice],
        list: {
          title: "Todo",
          boardId: "b1",
          board: { id: "b1", title: "Board one", color: "#6366f1" },
        },
      }),
      busyEvent,
    ];
    const options = collectCalendarFilterOptions(items);
    expect(options.boards).toEqual([
      { id: "b1", title: "Board one", color: "#6366f1" },
      { id: "b2", title: "Board two", color: "#22c55e" },
    ]);
    expect(options.people).toEqual([
      { id: "u1", label: "Alice Ng" },
      { id: "u2", label: "bob@example.com" },
      { id: "u3", label: "Carol Ruiz" },
    ]);
  });

  it("ignores busy rows that carry no board or people", () => {
    expect(collectCalendarFilterOptions([busyEvent])).toEqual({ boards: [], people: [] });
  });
});

describe("activeFilterCount", () => {
  it("counts every selected value across dimensions", () => {
    expect(activeFilterCount(EMPTY_CALENDAR_FILTERS)).toBe(0);
    expect(
      activeFilterCount({ flavors: ["fun"], boardIds: ["b1", "b2"], personIds: ["u1"] }),
    ).toBe(4);
  });
});

describe("tickets are classified as tickets", () => {
  it("returns kind tickets for a row with no explicit kind", () => {
    const row = normalizeCalendarTask({
      id: "t1",
      title: "Ship it",
      list: { title: "Todo", boardId: "b1", board: { id: "b1", title: "B", color: null } },
    });
    expect(row?.kind).toBe("tickets");
  });

  it("keeps kind tickets even when the API sends an explicit ticket kind", () => {
    const row = normalizeCalendarTask({
      id: "t2",
      title: "Ship it",
      kind: "tickets",
      list: { title: "Todo", boardId: "b1", board: { id: "b1", title: "B", color: null } },
    });
    expect(row?.kind).toBe("tickets");
  });

  it("parses people when present and defaults to an empty array", () => {
    const base = {
      id: "t3",
      title: "Ship it",
      list: { title: "Todo", boardId: "b1", board: { id: "b1", title: "B", color: null } },
    };
    expect(normalizeCalendarTask(base)?.people).toEqual([]);
    expect(normalizeCalendarTask({ ...base, people: [alice, bob] })?.people).toEqual([alice, bob]);
  });

  it("drops malformed people rows instead of failing the whole ticket", () => {
    const row = normalizeCalendarTask({
      id: "t4",
      title: "Ship it",
      people: [{ id: "u1", name: "Alice Ng", email: "alice@example.com" }, { id: 42 }, null, "nope"],
      list: { title: "Todo", boardId: "b1", board: { id: "b1", title: "B", color: null } },
    });
    expect(row?.people).toEqual([alice]);
  });
});
