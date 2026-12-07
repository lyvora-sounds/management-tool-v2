import { describe, expect, it } from "vitest";
import { normalizeCalendarEvent, normalizeCalendarTask } from "@/lib/calendar/items";
import {
  formatHourColumnInZone,
  formatRangeInZone,
  formatTimeInZone,
  getZoneAbbreviation,
  getZoneOffsetMinutes,
  layoutTimedEventsForDay,
  listCommonTimeZones,
  splitDayItems,
} from "@/lib/calendar/timeZones";

describe("timeZones helpers", () => {
  it("lists curated valid IANA time zones including extras", () => {
    const zones = listCommonTimeZones(["Pacific/Honolulu", "Invalid/Zone"]);
    expect(zones).toContain("UTC");
    expect(zones).toContain("America/New_York");
    expect(zones).toContain("Asia/Dubai");
    expect(zones).toContain("Pacific/Honolulu");
    expect(zones).not.toContain("Invalid/Zone");
  });

  it("computes DST-aware offsets and zone abbreviations", () => {
    // Winter (EST = UTC-5 = -300) vs Summer (EDT = UTC-4 = -240)
    const winter = new Date("2026-01-15T12:00:00.000Z");
    const summer = new Date("2026-07-15T12:00:00.000Z");

    expect(getZoneOffsetMinutes(winter, "America/New_York")).toBe(-300);
    expect(getZoneOffsetMinutes(summer, "America/New_York")).toBe(-240);
    expect(getZoneOffsetMinutes(winter, "Asia/Kolkata")).toBe(330);

    expect(getZoneAbbreviation(winter, "America/New_York")).toBe("EST");
    expect(getZoneAbbreviation(summer, "America/New_York")).toBe("EDT");
  });

  it("formats times and detects +1d / -1d day shifts across time zones", () => {
    const start = "2026-12-10T22:00:00.000Z";
    const end = "2026-12-10T23:00:00.000Z";

    expect(formatTimeInZone(start, "UTC", true)).toBe("22:00");
    expect(formatTimeInZone(start, "Asia/Dubai", true)).toBe("02:00");

    const dubaiRange = formatRangeInZone(start, end, "Asia/Dubai", {
      use24h: true,
      referenceTimeZone: "UTC",
    });
    expect(dubaiRange).toEqual({
      label: "02:00 – 03:00",
      dateKey: "2026-12-11",
      dayShift: 1,
    });

    const nyRange = formatRangeInZone("2026-12-11T01:00:00.000Z", "2026-12-11T02:00:00.000Z", "America/New_York", {
      use24h: true,
      referenceTimeZone: "UTC",
    });
    expect(nyRange).toEqual({
      label: "20:00 – 21:00",
      dateKey: "2026-12-10",
      dayShift: -1,
    });

    const col = formatHourColumnInZone(new Date(2026, 11, 10), 22, "UTC", "Asia/Dubai", true);
    expect(col).toEqual({ label: "02:00", dayShift: 1 });
  });

  it("splits all-day / multi-day / board tickets from single-day timed events", () => {
    const ticket = normalizeCalendarTask({
      id: "t1",
      title: "Ticket",
      startDate: "2026-12-10T09:00:00.000Z",
      dueDate: "2026-12-10T17:00:00.000Z",
      list: { title: "Todo", boardId: "b1", board: { id: "b1", title: "B", color: null } },
    })!;
    const allDayEvent = normalizeCalendarEvent({
      id: "ev-all",
      itemType: "event",
      calendarKind: "work",
      title: "Offsite",
      startsAt: "2026-12-10T00:00:00.000Z",
      endsAt: "2026-12-10T23:59:00.000Z",
      allDay: true,
      owner: { id: "u1", name: "Ana", email: "ana@example.com" },
      guests: [],
    })!;
    const multiDayTimed = normalizeCalendarEvent({
      id: "ev-multi",
      itemType: "event",
      calendarKind: "fun",
      title: "Weekend trip",
      startsAt: "2026-12-11T18:00:00.000Z",
      endsAt: "2026-12-13T12:00:00.000Z",
      allDay: false,
      owner: { id: "u1", name: "Ana", email: "ana@example.com" },
      guests: [],
    })!;
    const timedMeeting = normalizeCalendarEvent({
      id: "ev-timed",
      itemType: "event",
      calendarKind: "work",
      title: "Sync",
      startsAt: "2026-12-10T10:00:00.000Z",
      endsAt: "2026-12-10T11:00:00.000Z",
      allDay: false,
      owner: { id: "u1", name: "Ana", email: "ana@example.com", timeZone: "Europe/London" },
      guests: [{ id: "g1", userId: "u2", email: "bob@example.com", name: "Bob", status: "invited", timeZone: "Asia/Tokyo" }],
    })!;

    expect(timedMeeting.owner.timeZone).toBe("Europe/London");
    expect(timedMeeting.guests[0]?.timeZone).toBe("Asia/Tokyo");

    const split = splitDayItems([ticket, allDayEvent, multiDayTimed, timedMeeting], "UTC");
    expect(split.allDay.map((i) => i.id)).toEqual(["t1", "ev-all", "ev-multi"]);
    expect(split.timed.map((i) => i.id)).toEqual(["ev-timed"]);
  });

  it("computes non-overlapping columns for timed events", () => {
    const mk = (id: string, start: string, end: string) =>
      normalizeCalendarEvent({
        id,
        itemType: "event",
        calendarKind: "work",
        title: id,
        startsAt: start,
        endsAt: end,
        allDay: false,
        owner: { id: "u1", name: "Ana", email: "ana@example.com" },
        guests: [],
      })!;

    const a = mk("a", "2026-12-10T09:00:00.000Z", "2026-12-10T11:00:00.000Z");
    const b = mk("b", "2026-12-10T09:30:00.000Z", "2026-12-10T10:00:00.000Z");
    const c = mk("c", "2026-12-10T10:15:00.000Z", "2026-12-10T10:45:00.000Z");
    const d = mk("d", "2026-12-10T12:00:00.000Z", "2026-12-10T13:00:00.000Z");

    const laidOut = layoutTimedEventsForDay([a, b, c, d], "UTC", "2026-12-10");
    expect(laidOut).toHaveLength(4);
    expect(laidOut[0]).toMatchObject({ item: { id: "a" }, col: 0, totalCols: 2, topPct: (540 / 1440) * 100 });
    expect(laidOut[1]).toMatchObject({ item: { id: "b" }, col: 1, totalCols: 2 });
    expect(laidOut[2]).toMatchObject({ item: { id: "c" }, col: 1, totalCols: 2 });
    expect(laidOut[3]).toMatchObject({ item: { id: "d" }, col: 0, totalCols: 1, topPct: 50 });
  });
});
