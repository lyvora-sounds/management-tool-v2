import { describe, expect, it } from "vitest";
import {
  displayBusyTitle,
  filterByCalendarKind,
  isBusyOnly,
  normalizeCalendarBusyRow,
  toDiscreteCalendarRow,
} from "@/lib/availability/busy";
import { bookingShareUrl, formatPrice, slotOverlaps, validatePriceAmount } from "@/lib/availability/format";

describe("discrete busy (KI-00130)", () => {
  it("redacts title for non-owners", () => {
    const row = toDiscreteCalendarRow({
      id: "b1",
      startAt: "2026-12-10T10:00:00.000Z",
      endAt: "2026-12-10T11:00:00.000Z",
      calendarKind: "work",
      revealDetails: false,
      title: "Secret 1:1",
    });
    expect(isBusyOnly(row)).toBe(true);
    expect(displayBusyTitle(row, "Busy")).toBe("Busy");
    expect(row).not.toHaveProperty("title");
  });

  it("keeps title when details may be revealed", () => {
    const row = toDiscreteCalendarRow({
      id: "b2",
      startAt: "2026-12-10T10:00:00.000Z",
      endAt: "2026-12-10T11:00:00.000Z",
      revealDetails: true,
      title: "Team sync",
    });
    expect(isBusyOnly(row)).toBe(false);
    expect(displayBusyTitle(row, "Busy")).toBe("Team sync");
  });

  it("normalizes API busy-only rows", () => {
    const row = normalizeCalendarBusyRow({
      id: "e1",
      kind: "events",
      busyOnly: true,
      startDate: "2026-12-10T10:00:00.000Z",
      dueDate: "2026-12-10T11:00:00.000Z",
      calendarKind: "fun",
      title: "should-not-matter",
    });
    expect(row?.busyOnly).toBe(true);
    expect(row && isBusyOnly(row) ? row.calendarKind : null).toBe("fun");
  });

  it("filters by fun/work calendar kind", () => {
    const rows = [
      { id: "1", calendarKind: "work" as const },
      { id: "2", calendarKind: "fun" as const },
      { id: "3" },
    ];
    expect(filterByCalendarKind(rows, new Set(["fun"])).map((r) => r.id)).toEqual(["2"]);
    expect(filterByCalendarKind(rows, new Set(["work"])).map((r) => r.id)).toEqual(["1", "3"]);
  });
});

describe("availability format helpers", () => {
  it("validates non-negative prices", () => {
    expect(validatePriceAmount(0)).toBe(0);
    expect(validatePriceAmount("12.5")).toBe(12.5);
    expect(validatePriceAmount(-1)).toBe("invalid");
    expect(validatePriceAmount("")).toBe(null);
  });

  it("formats price and share URLs", () => {
    expect(formatPrice(75, "USD", "en")).toMatch(/75/);
    expect(bookingShareUrl("https://app.example", "tok_abc")).toBe(
      "https://app.example/book/tok_abc",
    );
  });

  it("detects overlapping slots", () => {
    expect(
      slotOverlaps(
        { startAt: "2026-12-10T10:00:00.000Z", endAt: "2026-12-10T11:00:00.000Z" },
        { startAt: "2026-12-10T10:30:00.000Z", endAt: "2026-12-10T11:30:00.000Z" },
      ),
    ).toBe(true);
    expect(
      slotOverlaps(
        { startAt: "2026-12-10T10:00:00.000Z", endAt: "2026-12-10T11:00:00.000Z" },
        { startAt: "2026-12-10T11:00:00.000Z", endAt: "2026-12-10T12:00:00.000Z" },
      ),
    ).toBe(false);
  });
});
