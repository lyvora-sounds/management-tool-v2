import { describe, expect, it } from "vitest";
import {
  intervalIntersectsRange,
  rangeForView,
  shiftAnchor,
  startOfWeekMonday,
} from "@/lib/calendar/range";
import { hasMandatoryTimeline, resolveEoqDeadline } from "@/lib/calendar/eoq";
import {
  displayTitle,
  filterByKinds,
  isBusyOnly,
  normalizeCalendarTask,
  type CalendarItem,
} from "@/lib/calendar/items";

describe("calendar range helpers", () => {
  it("builds Mon-first week ranges", () => {
    // 2026-12-09 is a Wednesday
    const anchor = new Date(2026, 11, 9, 15, 0, 0);
    const week = rangeForView("week", anchor);
    expect(startOfWeekMonday(anchor).getDay()).toBe(1);
    expect(week.from.getDate()).toBe(7);
    expect(week.to.getDate()).toBe(13);
  });

  it("shifts month anchors by calendar month", () => {
    const jan = new Date(2026, 0, 15);
    const feb = shiftAnchor("month", jan, 1);
    expect(feb.getMonth()).toBe(1);
    expect(feb.getDate()).toBe(1);
  });

  it("matches start/due intervals against a day range", () => {
    const day = rangeForView("day", new Date(2026, 11, 10));
    expect(
      intervalIntersectsRange(
        new Date(2026, 11, 8),
        new Date(2026, 11, 12),
        day,
      ),
    ).toBe(true);
    expect(
      intervalIntersectsRange(null, new Date(2026, 11, 10, 18), day),
    ).toBe(true);
    expect(
      intervalIntersectsRange(new Date(2026, 11, 1), new Date(2026, 11, 2), day),
    ).toBe(false);
  });
});

describe("EoQ deadline", () => {
  it("resolves to local end-of-day of the quarter end calendar date", () => {
    const due = resolveEoqDeadline({
      key: "2026-Q1",
      startDate: new Date("2026-01-01T00:00:00.000Z"),
      endDate: new Date("2026-03-31T23:59:59.999Z"),
    });
    expect(due.getFullYear()).toBe(2026);
    expect(due.getMonth()).toBe(2);
    expect(due.getDate()).toBe(31);
    expect(due.getHours()).toBe(23);
    expect(due.getMinutes()).toBe(59);
  });

  it("requires dueDate or quarter/EoQ for mandatory timeline", () => {
    expect(hasMandatoryTimeline({ dueDate: new Date() })).toBe(true);
    expect(hasMandatoryTimeline({ deadlineKind: "eoq", quarter: "2026-Q2" })).toBe(true);
    expect(hasMandatoryTimeline({ quarter: "2026-Q2" })).toBe(true);
    expect(hasMandatoryTimeline({})).toBe(false);
  });
});

describe("calendar items + discrete busy", () => {
  it("normalizes legacy month rows without startDate/deadlineKind", () => {
    const item = normalizeCalendarTask({
      id: "t1",
      title: "Ship",
      completed: false,
      dueDate: "2026-12-10T12:00:00.000Z",
      list: {
        title: "Todo",
        boardId: "b1",
        board: { id: "b1", title: "Board", color: null },
      },
    });
    expect(item?.kind).toBe("tickets");
    expect(item?.deadlineKind).toBe("date");
    expect(item?.startDate).toBeNull();
  });

  it("filters by kinds and redacts busy titles", () => {
    const items: CalendarItem[] = [
      {
        id: "t1",
        title: "Visible",
        completed: false,
        startDate: null,
        dueDate: "2026-12-10T12:00:00.000Z",
        deadlineKind: "date",
        quarter: null,
        createdAt: "2026-12-01T00:00:00.000Z",
        kind: "tickets",
        list: {
          title: "Todo",
          boardId: "b1",
          board: { id: "b1", title: "Board", color: null },
        },
      },
      {
        id: "e1",
        kind: "events",
        busyOnly: true,
        startDate: "2026-12-10T10:00:00.000Z",
        dueDate: "2026-12-10T11:00:00.000Z",
      },
    ];
    expect(filterByKinds(items, new Set(["tickets"]))).toHaveLength(1);
    expect(isBusyOnly(items[1]!)).toBe(true);
    expect(displayTitle(items[1]!, "Busy")).toBe("Busy");
  });
});
