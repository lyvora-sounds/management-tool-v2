import { afterEach, describe, expect, it, vi } from "vitest";

const apiFetch = vi.fn();
vi.mock("@/lib/apiClient", () => ({ apiFetch: (...args: unknown[]) => apiFetch(...args) }));

import {
  CALENDAR_COLOR_PALETTE,
  DEFAULT_CALENDAR_COLORS,
  contrastTextOnHex,
  fetchCalendarColorPrefs,
  resolveCalendarItemColor,
  saveCalendarColorPrefs,
  type CalendarColorPrefs,
} from "@/lib/calendar/colors";
import { normalizeCalendarEvent, normalizeCalendarTask } from "@/lib/calendar/items";

afterEach(() => {
  apiFetch.mockReset();
});

const CUSTOM_PREFS: CalendarColorPrefs = {
  tasks: "#8b5cf6",
  work: "#06b6d4",
  afterHours: "#f59e0b",
  timeZone: "America/New_York",
  secondaryTimeZone: "Europe/London",
};

describe("calendar color palette & defaults", () => {
  it("provides an 8-swatch palette including defaults", () => {
    expect(CALENDAR_COLOR_PALETTE).toHaveLength(8);
    const hexes = CALENDAR_COLOR_PALETTE.map((s) => s.hex);
    expect(hexes).toContain(DEFAULT_CALENDAR_COLORS.tasks);
    expect(hexes).toContain(DEFAULT_CALENDAR_COLORS.work);
    expect(hexes).toContain(DEFAULT_CALENDAR_COLORS.afterHours);
  });

  it("picks accessible contrast text for dark and bright swatches", () => {
    expect(contrastTextOnHex("#2563eb")).toBe("#ffffff");
    expect(contrastTextOnHex("#10b981")).toBe("#09090b");
    expect(contrastTextOnHex("#f59e0b")).toBe("#09090b");
  });
});

describe("resolveCalendarItemColor", () => {
  it("uses category defaults for board tickets, personal tasks, work events, and after-hours events", () => {
    const ticket = normalizeCalendarTask({
      id: "t1",
      title: "Ticket",
      list: { title: "Todo", boardId: "b1", board: { id: "b1", title: "B", color: null } },
    })!;
    expect(resolveCalendarItemColor(ticket, CUSTOM_PREFS)).toMatchObject({
      hex: "#8b5cf6",
      isCustom: false,
      textColor: "var(--foreground)",
    });

    const personalTask = normalizeCalendarEvent({
      id: "pt1",
      itemType: "task",
      calendarKind: "fun",
      title: "Groceries",
      startsAt: "2026-12-10T00:00:00.000Z",
      endsAt: "2026-12-10T23:59:00.000Z",
      allDay: true,
      owner: { id: "u1", name: "Ana", email: "ana@example.com" },
      guests: [],
    })!;
    expect(resolveCalendarItemColor(personalTask, CUSTOM_PREFS)).toMatchObject({
      hex: "#8b5cf6",
      isCustom: false,
    });

    const workEvent = normalizeCalendarEvent({
      id: "ev1",
      itemType: "event",
      calendarKind: "work",
      title: "Standup",
      startsAt: "2026-12-10T09:00:00.000Z",
      endsAt: "2026-12-10T09:30:00.000Z",
      owner: { id: "u1", name: "Ana", email: "ana@example.com" },
      guests: [],
    })!;
    expect(resolveCalendarItemColor(workEvent, CUSTOM_PREFS)).toMatchObject({
      hex: "#06b6d4",
      isCustom: false,
    });

    const afterHoursEvent = normalizeCalendarEvent({
      id: "ev2",
      itemType: "event",
      calendarKind: "fun",
      title: "Dinner",
      startsAt: "2026-12-10T19:00:00.000Z",
      endsAt: "2026-12-10T21:00:00.000Z",
      owner: { id: "u1", name: "Ana", email: "ana@example.com" },
      guests: [],
    })!;
    expect(resolveCalendarItemColor(afterHoursEvent, CUSTOM_PREFS)).toMatchObject({
      hex: "#f59e0b",
      isCustom: false,
    });
  });

  it("prefers valid per-item color overrides over category defaults", () => {
    const coloredTicket = normalizeCalendarTask({
      id: "t2",
      title: "Colored ticket",
      calendarColor: "#EC4899",
      list: { title: "Todo", boardId: "b1", board: { id: "b1", title: "B", color: null } },
    })!;
    expect(resolveCalendarItemColor(coloredTicket, CUSTOM_PREFS)).toMatchObject({
      hex: "#ec4899",
      accentColor: "#ec4899",
      surfaceBg: "rgba(236, 72, 153, 0.14)",
      borderColor: "rgba(236, 72, 153, 0.45)",
      isCustom: true,
    });

    const coloredEvent = normalizeCalendarEvent({
      id: "ev3",
      itemType: "event",
      calendarKind: "work",
      color: "#ef4444",
      title: "Incident review",
      startsAt: "2026-12-10T14:00:00.000Z",
      endsAt: "2026-12-10T15:00:00.000Z",
      owner: { id: "u1", name: "Ana", email: "ana@example.com" },
      guests: [],
    })!;
    expect(resolveCalendarItemColor(coloredEvent, CUSTOM_PREFS)).toMatchObject({
      hex: "#ef4444",
      isCustom: true,
    });

    // Invalid hex falls back cleanly to category default.
    const invalidOverride = normalizeCalendarTask({
      id: "t3",
      title: "Bad color",
      calendarColor: "not-a-hex",
      list: { title: "Todo", boardId: "b1", board: { id: "b1", title: "B", color: null } },
    })!;
    expect(resolveCalendarItemColor(invalidOverride, CUSTOM_PREFS)).toMatchObject({
      hex: "#8b5cf6",
      isCustom: false,
    });
  });
});

describe("fetchCalendarColorPrefs & saveCalendarColorPrefs", () => {
  it("fetches and normalizes calendar color preferences", async () => {
    apiFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        tasks: "#8B5CF6",
        work: "invalid",
        afterHours: "#10b981",
        timeZone: "Asia/Dubai",
        secondaryTimeZone: "America/New_York",
      }),
    });

    const prefs = await fetchCalendarColorPrefs();
    expect(apiFetch).toHaveBeenCalledWith("/api/calendar/colors", { cache: "no-store" });
    expect(prefs).toEqual({
      tasks: "#8b5cf6",
      work: DEFAULT_CALENDAR_COLORS.work,
      afterHours: "#10b981",
      timeZone: "Asia/Dubai",
      secondaryTimeZone: "America/New_York",
    });
  });

  it("saves calendar color preferences and surfaces API errors", async () => {
    apiFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        tasks: "#ec4899",
        work: "#2563eb",
        afterHours: "#10b981",
        timeZone: "UTC",
        secondaryTimeZone: null,
      }),
    });

    const okRes = await saveCalendarColorPrefs({ tasks: "#ec4899" });
    expect(apiFetch).toHaveBeenCalledWith(
      "/api/calendar/colors",
      expect.objectContaining({ method: "PUT" }),
    );
    expect(okRes).toEqual({
      ok: true,
      data: {
        tasks: "#ec4899",
        work: "#2563eb",
        afterHours: "#10b981",
        timeZone: "UTC",
        secondaryTimeZone: null,
      },
    });

    apiFetch.mockResolvedValueOnce({
      ok: false,
      status: 400,
      json: async () => ({ message: "Invalid color" }),
    });
    const errRes = await saveCalendarColorPrefs({ tasks: "bad" });
    expect(errRes).toEqual({ ok: false, error: "Invalid color" });
  });

  it("updates resolved color immediately when custom color is set, changed, or cleared", () => {
    const initial = normalizeCalendarEvent({
      id: "ev-color",
      itemType: "event",
      calendarKind: "work",
      color: null,
      title: "Sync",
      startsAt: "2026-12-10T10:00:00.000Z",
      endsAt: "2026-12-10T11:00:00.000Z",
      owner: { id: "u1", name: "Ana", email: "ana@example.com" },
      guests: [],
    })!;
    expect(resolveCalendarItemColor(initial, CUSTOM_PREFS)).toMatchObject({
      hex: "#06b6d4",
      isCustom: false,
    });

    const updated = { ...initial, color: "#ec4899" };
    expect(resolveCalendarItemColor(updated, CUSTOM_PREFS)).toMatchObject({
      hex: "#ec4899",
      accentColor: "#ec4899",
      surfaceBg: "rgba(236, 72, 153, 0.14)",
      isCustom: true,
    });

    const cleared = { ...updated, color: null };
    expect(resolveCalendarItemColor(cleared, CUSTOM_PREFS)).toMatchObject({
      hex: "#06b6d4",
      isCustom: false,
    });
  });
});
