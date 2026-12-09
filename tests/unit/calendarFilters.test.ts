import { describe, expect, it } from "vitest";
import {
  EMPTY_CALENDAR_FILTERS,
  activeFilterCount,
  applyCalendarFilters,
  collectCalendarFilterOptions,
  mergeCalendarFilterOptions,
  type CalendarFilters,
} from "@/lib/calendar/filters";
import {
  normalizeCalendarTask,
  type CalendarEventItem,
  type CalendarItem,
} from "@/lib/calendar/items";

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
    priority: null,
    archived: false,
    epic: null,
    labels: [],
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

const workEvent: CalendarEventItem = {
  id: "ev-work",
  kind: "events",
  itemType: "event",
  calendarKind: "work",
  title: "Sprint sync",
  description: null,
  startDate: "2026-12-10T09:00:00.000Z",
  dueDate: "2026-12-10T10:00:00.000Z",
  allDay: false,
  completed: false,
  completedAt: null,
  meetingUrl: "https://zoom.us/j/123",
  meetingProvider: "zoom",
  location: null,
  owner: { id: "u1", name: "Alice Ng", email: "alice@example.com" },
  guests: [{ id: "g1", userId: "u2", email: "bob@example.com", name: null, status: "invited" }],
};

const personalTask: CalendarEventItem = {
  id: "ev-task",
  kind: "events",
  itemType: "task",
  calendarKind: "fun",
  title: "Dentist appointment",
  description: null,
  startDate: "2026-12-10T00:00:00.000Z",
  dueDate: "2026-12-10T23:59:00.000Z",
  allDay: true,
  completed: true,
  completedAt: "2026-12-10T12:00:00.000Z",
  meetingUrl: null,
  meetingProvider: null,
  location: "Downtown clinic",
  owner: { id: "u2", name: null, email: "bob@example.com" },
  guests: [],
};

const alice = { id: "u1", name: "Alice Ng", email: "alice@example.com" };
const bob = { id: "u2", name: null, email: "bob@example.com" };
const carol = { id: "u3", name: "Carol Ruiz", email: "carol@example.com" };

const epicLaunch = { id: "ep1", title: "Launch", color: "#3b82f6" };
const epicCore = { id: "ep2", title: "Core", color: "#10b981" };
const labelBug = { id: "lb1", title: "Bug", color: "#ef4444" };
const labelUi = { id: "lb2", title: "UI", color: "#8b5cf6" };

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
const archivedTask = task({ id: "arch1", archived: true });
const completedTask = task({ id: "comp1", completed: true });

const assignedTask = task({
  id: "a1",
  people: [alice],
  priority: "urgent",
  quarter: "2026-Q4",
  deadlineKind: "eoq",
  epic: epicLaunch,
  labels: [labelBug, labelUi],
});

const collaboratedTask = task({
  id: "a2",
  people: [bob, carol],
  priority: "low",
  quarter: "2027-Q1",
  deadlineKind: "date",
  epic: epicCore,
  labels: [labelBug],
  list: {
    title: "Doing",
    boardId: "b2",
    board: { id: "b2", title: "Board two", color: "#22c55e" },
  },
});

const ids = (items: CalendarItem[]) => items.map((item) => item.id);

describe("applyCalendarFilters", () => {
  it("leaves active items and busy events untouched by default, and hides archived tickets", () => {
    const items = [workTask, funTask, archivedTask, busyEvent];
    expect(ids(applyCalendarFilters(items, EMPTY_CALENDAR_FILTERS))).toEqual(["w1", "f1", "e1"]);
  });

  it("filters by flavor (work/fun) and treats rows without calendarKind as work", () => {
    const funBusy = { ...busyEvent, id: "e2", calendarKind: "fun" } as CalendarItem;
    const items = [workTask, funTask, legacyTask, busyEvent, funBusy];
    expect(
      ids(applyCalendarFilters(items, { ...EMPTY_CALENDAR_FILTERS, flavor: "fun" })),
    ).toEqual(["f1", "e2"]);
    expect(
      ids(applyCalendarFilters(items, { ...EMPTY_CALENDAR_FILTERS, flavor: "work" })),
    ).toEqual(["w1", "l1", "e1"]);
  });

  it("filters by completion status and drops busy rows when constrained", () => {
    const items = [workTask, completedTask, busyEvent];
    expect(
      ids(applyCalendarFilters(items, { ...EMPTY_CALENDAR_FILTERS, status: "pending" })),
    ).toEqual(["w1"]);
    expect(
      ids(applyCalendarFilters(items, { ...EMPTY_CALENDAR_FILTERS, status: "completed" })),
    ).toEqual(["comp1"]);
  });

  it("filters by archiveStatus (active, archived, all)", () => {
    const items = [workTask, archivedTask, busyEvent];
    expect(
      ids(applyCalendarFilters(items, { ...EMPTY_CALENDAR_FILTERS, archiveStatus: "archived" })),
    ).toEqual(["arch1"]);
    expect(
      ids(applyCalendarFilters(items, { ...EMPTY_CALENDAR_FILTERS, archiveStatus: "all" })),
    ).toEqual(["w1", "arch1", "e1"]);
  });

  it("filters by boardId and drops busy rows", () => {
    const items = [workTask, funTask, busyEvent];
    expect(
      ids(applyCalendarFilters(items, { ...EMPTY_CALENDAR_FILTERS, boardId: "b2" })),
    ).toEqual(["f1"]);
  });

  it("filters by personId including unassigned, and drops busy rows", () => {
    const items = [assignedTask, collaboratedTask, workTask, busyEvent];
    expect(
      ids(applyCalendarFilters(items, { ...EMPTY_CALENDAR_FILTERS, personId: "u3" })),
    ).toEqual(["a2"]);
    expect(
      ids(applyCalendarFilters(items, { ...EMPTY_CALENDAR_FILTERS, personId: "u1" })),
    ).toEqual(["a1"]);
    expect(
      ids(applyCalendarFilters(items, { ...EMPTY_CALENDAR_FILTERS, personId: "unassigned" })),
    ).toEqual(["w1"]);
  });

  it("filters by priority including none", () => {
    const items = [assignedTask, collaboratedTask, workTask, busyEvent];
    expect(
      ids(applyCalendarFilters(items, { ...EMPTY_CALENDAR_FILTERS, priority: "urgent" })),
    ).toEqual(["a1"]);
    expect(
      ids(applyCalendarFilters(items, { ...EMPTY_CALENDAR_FILTERS, priority: "none" })),
    ).toEqual(["w1"]);
  });

  it("filters by quarter and deadlineKind", () => {
    const items = [assignedTask, collaboratedTask, workTask, busyEvent];
    expect(
      ids(applyCalendarFilters(items, { ...EMPTY_CALENDAR_FILTERS, quarter: "2026-Q4" })),
    ).toEqual(["a1"]);
    expect(
      ids(applyCalendarFilters(items, { ...EMPTY_CALENDAR_FILTERS, deadlineKind: "eoq" })),
    ).toEqual(["a1"]);
    expect(
      ids(applyCalendarFilters(items, { ...EMPTY_CALENDAR_FILTERS, deadlineKind: "date" })),
    ).toEqual(["a2", "w1"]);
  });

  it("filters by epicId and requires all selected labelIds", () => {
    const items = [assignedTask, collaboratedTask, workTask, busyEvent];
    expect(
      ids(applyCalendarFilters(items, { ...EMPTY_CALENDAR_FILTERS, epicId: "ep2" })),
    ).toEqual(["a2"]);
    expect(
      ids(applyCalendarFilters(items, { ...EMPTY_CALENDAR_FILTERS, labelIds: ["lb1"] })),
    ).toEqual(["a1", "a2"]);
    expect(
      ids(applyCalendarFilters(items, { ...EMPTY_CALENDAR_FILTERS, labelIds: ["lb1", "lb2"] })),
    ).toEqual(["a1"]);
  });

  it("applies AND within a board and OR across boards when labels from multiple boards are selected", () => {
    const bugBoard1 = { id: "lb-b1-bug", title: "Bug", color: "#ef4444" };
    const uiBoard1 = { id: "lb-b1-ui", title: "UI", color: "#8b5cf6" };
    const bugBoard2 = { id: "lb-b2-bug", title: "Bug", color: "#ef4444" };

    const t1 = task({
      id: "t-b1-bug",
      labels: [bugBoard1],
      list: { title: "Todo", boardId: "b1", board: { id: "b1", title: "Board one", color: "#6366f1" } },
    });
    const t2 = task({
      id: "t-b1-both",
      labels: [bugBoard1, uiBoard1],
      list: { title: "Todo", boardId: "b1", board: { id: "b1", title: "Board one", color: "#6366f1" } },
    });
    const t3 = task({
      id: "t-b2-bug",
      labels: [bugBoard2],
      list: { title: "Doing", boardId: "b2", board: { id: "b2", title: "Board two", color: "#22c55e" } },
    });

    const labelOptions = {
      labels: [
        { ...bugBoard1, boardId: "b1" },
        { ...uiBoard1, boardId: "b1" },
        { ...bugBoard2, boardId: "b2" },
      ],
    };

    // Selecting "Bug" on Board 1 AND "Bug" on Board 2 matches tickets with Bug on either board.
    expect(
      ids(
        applyCalendarFilters(
          [t1, t2, t3],
          { ...EMPTY_CALENDAR_FILTERS, labelIds: ["lb-b1-bug", "lb-b2-bug"] },
          labelOptions,
        ),
      ),
    ).toEqual(["t-b1-bug", "t-b1-both", "t-b2-bug"]);

    // Selecting Bug + UI on Board 1 AND Bug on Board 2 still requires both Bug + UI on Board 1,
    // while keeping Board 2 tickets matching Board 2's selected label.
    expect(
      ids(
        applyCalendarFilters(
          [t1, t2, t3],
          { ...EMPTY_CALENDAR_FILTERS, labelIds: ["lb-b1-bug", "lb-b1-ui", "lb-b2-bug"] },
          labelOptions,
        ),
      ),
    ).toEqual(["t-b1-both", "t-b2-bug"]);
  });

  it("combines multiple filter dimensions with AND", () => {
    const sameBoardOtherPerson = task({
      id: "a3",
      people: [alice],
      priority: "low",
      list: {
        title: "Doing",
        boardId: "b2",
        board: { id: "b2", title: "Board two", color: "#22c55e" },
      },
    });
    const items = [assignedTask, collaboratedTask, sameBoardOtherPerson];
    const filters: CalendarFilters = {
      ...EMPTY_CALENDAR_FILTERS,
      boardId: "b2",
      personId: "u3",
      priority: "low",
    };
    expect(ids(applyCalendarFilters(items, filters))).toEqual(["a2"]);
  });

  it("filters by itemType and handles CalendarEventItem flavor/person/status/board filters", () => {
    const ticket = task({ id: "t1" });
    const items: CalendarItem[] = [ticket, workEvent, personalTask];

    expect(ids(applyCalendarFilters(items, { ...EMPTY_CALENDAR_FILTERS, itemType: "tickets" }))).toEqual([
      "t1",
    ]);
    expect(ids(applyCalendarFilters(items, { ...EMPTY_CALENDAR_FILTERS, itemType: "events" }))).toEqual([
      "ev-work",
    ]);
    expect(ids(applyCalendarFilters(items, { ...EMPTY_CALENDAR_FILTERS, itemType: "tasks" }))).toEqual([
      "ev-task",
    ]);
    expect(ids(applyCalendarFilters(items, { ...EMPTY_CALENDAR_FILTERS, flavor: "fun" }))).toEqual([
      "ev-task",
    ]);
    expect(ids(applyCalendarFilters(items, { ...EMPTY_CALENDAR_FILTERS, personId: "u1" }))).toEqual([
      "ev-work",
    ]);
    expect(ids(applyCalendarFilters(items, { ...EMPTY_CALENDAR_FILTERS, personId: "u2" }))).toEqual([
      "ev-work",
      "ev-task",
    ]);
    expect(ids(applyCalendarFilters(items, { ...EMPTY_CALENDAR_FILTERS, status: "completed" }))).toEqual([
      "ev-task",
    ]);
    expect(ids(applyCalendarFilters(items, { ...EMPTY_CALENDAR_FILTERS, boardId: "b1" }))).toEqual([
      "t1",
    ]);
  });
});

describe("collectCalendarFilterOptions & mergeCalendarFilterOptions", () => {
  it("collects unique sorted boards, people, epics, labels, and quarters from items", () => {
    const items = [task({ id: "x1", people: [bob] }), assignedTask, collaboratedTask, busyEvent];
    expect(collectCalendarFilterOptions(items)).toEqual({
      boards: [
        { id: "b1", title: "Board one", color: "#6366f1" },
        { id: "b2", title: "Board two", color: "#22c55e" },
      ],
      lists: [],
      people: [
        { id: "u1", label: "Alice Ng" },
        { id: "u2", label: "bob@example.com" },
        { id: "u3", label: "Carol Ruiz" },
      ],
      epics: [
        { ...epicCore, boardId: "b2" },
        { ...epicLaunch, boardId: "b1" },
      ],
      labels: [
        { ...labelBug, boardId: "b1" },
        { ...labelUi, boardId: "b1" },
      ],
      quarters: ["2026-Q4", "2027-Q1"],
    });
  });

  it("merges API options, store boards, lists, and event participants", () => {
    const options = mergeCalendarFilterOptions(
      [workEvent],
      [{ id: "b3", title: "Store board", color: null }],
      {
        boards: [{ id: "b1", title: "API board", color: "#6366f1" }],
        lists: [{ id: "li1", title: "To do", boardId: "b1" }],
        people: [alice, bob],
        epics: [{ ...epicLaunch, boardId: "b1" }],
        labels: [{ ...labelBug, boardId: "b1" }],
        quarters: ["2026-Q3"],
      },
    );
    expect(options).toEqual({
      boards: [
        { id: "b1", title: "API board", color: "#6366f1" },
        { id: "b3", title: "Store board", color: null },
      ],
      lists: [{ id: "li1", title: "To do", boardId: "b1" }],
      people: [
        { id: "u1", label: "Alice Ng" },
        { id: "u2", label: "bob@example.com" },
      ],
      epics: [{ ...epicLaunch, boardId: "b1" }],
      labels: [{ ...labelBug, boardId: "b1" }],
      quarters: ["2026-Q3"],
    });
  });
});

describe("activeFilterCount", () => {
  it("counts active filter dimensions (matching BoardFilters)", () => {
    expect(activeFilterCount(EMPTY_CALENDAR_FILTERS)).toBe(0);
    expect(
      activeFilterCount({
        ...EMPTY_CALENDAR_FILTERS,
        itemType: "events",
        flavor: "fun",
        boardId: "b1",
        personId: "u1",
        labelIds: ["lb1", "lb2"],
      }),
    ).toBe(5);
  });
});

describe("normalizeCalendarTask", () => {
  const base = {
    id: "t1",
    title: "Ship it",
    list: { title: "Todo", boardId: "b1", board: { id: "b1", title: "B", color: null } },
  };

  it("returns kind tickets and parses optional fields defensively", () => {
    expect(normalizeCalendarTask(base)).toMatchObject({
      kind: "tickets",
      people: [],
      priority: null,
      archived: false,
      epic: null,
      labels: [],
    });

    const rich = normalizeCalendarTask({
      ...base,
      kind: "tickets",
      priority: "high",
      archived: true,
      epic: epicLaunch,
      labels: [labelBug, { id: "bad" }, null],
      people: [alice, { id: 42 }, null],
    });
    expect(rich).toMatchObject({
      kind: "tickets",
      priority: "high",
      archived: true,
      epic: epicLaunch,
      labels: [labelBug],
      people: [alice],
    });
  });
});
