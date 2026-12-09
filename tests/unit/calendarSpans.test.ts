import { describe, expect, it } from "vitest";
import { normalizeCalendarEvent, normalizeCalendarTask, type CalendarItem } from "@/lib/calendar/items";
import { buildWeekSpanLayout } from "@/lib/calendar/spans";

function makeWeek(startYear: number, startMonthZeroIndexed: number, startDay: number): Date[] {
  return Array.from({ length: 7 }, (_, i) => new Date(startYear, startMonthZeroIndexed, startDay + i));
}

function makeTask(id: string, startDate: string | null, dueDate: string | null): CalendarItem {
  return normalizeCalendarTask({
    id,
    title: `Task ${id}`,
    startDate,
    dueDate,
    list: { title: "In Progress", boardId: "b1", board: { id: "b1", title: "Core", color: null } },
  })!;
}

function makeTimedEvent(id: string, startDate: string, dueDate: string): CalendarItem {
  return normalizeCalendarEvent({
    id,
    itemType: "event",
    calendarKind: "work",
    title: `Event ${id}`,
    startsAt: startDate,
    endsAt: dueDate,
    allDay: false,
    owner: { id: "u1", name: "Ana", email: "ana@example.com" },
    guests: [],
  })!;
}

describe("buildWeekSpanLayout", () => {
  it("renders a multi-day ticket as one continuous bar across its days with stable lanes", () => {
    const week = makeWeek(2026, 11, 7); // Mon Dec 7 – Sun Dec 13, 2026
    const multi = makeTask("m1", "2026-12-08T00:00:00", "2026-12-11T23:59:00");
    const singleTue = makeTask("s1", null, "2026-12-08T12:00:00");
    const singleThu = makeTask("s2", null, "2026-12-10T12:00:00");

    const layout = buildWeekSpanLayout(week, [singleTue, singleThu, multi]);

    expect(layout.bars).toHaveLength(3);
    const multiBar = layout.bars.find((b) => b.item.id === "m1")!;
    expect(multiBar).toMatchObject({
      colStart: 1, // Tue Dec 8
      colSpan: 4, // Tue..Fri
      lane: 0,
      isStartClipped: false,
      isEndClipped: false,
    });

    const tueBar = layout.bars.find((b) => b.item.id === "s1")!;
    const thuBar = layout.bars.find((b) => b.item.id === "s2")!;
    // Single-day items pack into lane 1 under the continuous bar without overlapping it or each other.
    expect(tueBar).toMatchObject({ colStart: 1, colSpan: 1, lane: 1 });
    expect(thuBar).toMatchObject({ colStart: 3, colSpan: 1, lane: 1 });
  });

  it("clips start and end flags cleanly when spans cross week boundaries", () => {
    const week1 = makeWeek(2026, 10, 30); // Nov 30 – Dec 6
    const week2 = makeWeek(2026, 11, 7); // Dec 7 – Dec 13
    const crossMonth = makeTask("cross", "2026-12-04T00:00:00", "2026-12-10T23:59:00");

    const l1 = buildWeekSpanLayout(week1, [crossMonth]);
    expect(l1.bars[0]).toMatchObject({
      colStart: 4, // Fri Dec 4
      colSpan: 3, // Fri, Sat, Sun
      isStartClipped: false,
      isEndClipped: true,
    });

    const l2 = buildWeekSpanLayout(week2, [crossMonth]);
    expect(l2.bars[0]).toMatchObject({
      colStart: 0, // Mon Dec 7
      colSpan: 4, // Mon..Thu Dec 10
      isStartClipped: true,
      isEndClipped: false,
    });
  });

  it("enforces maxLanes and reports per-day overflowCount accurately", () => {
    const week = makeWeek(2026, 11, 7);
    const items = [
      makeTask("a", "2026-12-07T00:00:00", "2026-12-09T23:59:00"),
      makeTask("b", "2026-12-07T00:00:00", "2026-12-08T23:59:00"),
      makeTask("c", "2026-12-08T00:00:00", "2026-12-08T23:59:00"),
      makeTask("d", "2026-12-08T00:00:00", "2026-12-08T23:59:00"),
    ];

    const layout = buildWeekSpanLayout(week, items, 2);
    expect(layout.bars).toHaveLength(2);
    expect(layout.allBars).toHaveLength(4);
    expect(layout.visibleLaneCount).toBe(2);
    expect(layout.totalLaneCount).toBe(4);
    expect(layout.overflowByDay[0]).toBe(0); // Mon has only 2 items
    expect(layout.overflowByDay[1]).toBe(2); // Tue has 4 items, 2 hidden
    expect(layout.dayItems[1]).toHaveLength(4);
  });

  it("handles null padding cells in month grid rows and single-day timed events", () => {
    const partialWeek: (Date | null)[] = [
      null,
      new Date(2026, 11, 1),
      new Date(2026, 11, 2),
      new Date(2026, 11, 3),
      new Date(2026, 11, 4),
      new Date(2026, 11, 5),
      new Date(2026, 11, 6),
    ];
    const clipped = makeTask("clip", "2026-11-29T00:00:00", "2026-12-02T23:59:00");
    const timed = makeTimedEvent("e1", "2026-12-01T10:00:00", "2026-12-01T11:00:00");

    const layout = buildWeekSpanLayout(partialWeek, [timed, clipped]);
    expect(layout.bars).toHaveLength(2);
    expect(layout.bars[0]).toMatchObject({
      item: { id: "clip" },
      colStart: 1,
      colSpan: 2,
      lane: 0,
      isStartClipped: true,
      isEndClipped: false,
    });
    expect(layout.bars[1]).toMatchObject({
      item: { id: "e1" },
      colStart: 1,
      colSpan: 1,
      lane: 1,
    });
  });
});
