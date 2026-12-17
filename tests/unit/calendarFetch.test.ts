import { afterEach, describe, expect, it, vi } from "vitest";

const apiFetch = vi.fn();
vi.mock("@/lib/apiClient", () => ({ apiFetch: (...args: unknown[]) => apiFetch(...args) }));

import {
  createCalendarEvent,
  fetchBoardTicketsForCalendar,
  fetchCalendarEvents,
  fetchCalendarFilterOptions,
  fetchCalendarItems,
  fetchGoogleCalendarEvents,
  ticketHasExistingDates,
  updateCalendarEvent,
} from "@/lib/calendar/fetch";

afterEach(() => {
  apiFetch.mockReset();
});

describe("fetchCalendarItems", () => {
  it("uses local year/month on legacy fallback and filters by kinds", async () => {
    apiFetch
      .mockResolvedValueOnce({ ok: false, status: 400 })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => [
          {
            id: "t1",
            title: "Ship",
            completed: false,
            dueDate: "2026-12-10T12:00:00.000Z",
            list: {
              title: "Todo",
              boardId: "b1",
              board: { id: "b1", title: "Board", color: null },
            },
          },
          {
            id: "e1",
            kind: "events",
            startDate: "2026-12-10T10:00:00.000Z",
            dueDate: "2026-12-10T11:00:00.000Z",
          },
        ],
      });

    // Local Dec 2026 — must not use UTC getters that shift to November in UTC+4.
    const items = await fetchCalendarItems({
      view: "month",
      anchor: new Date(2026, 11, 6, 0, 0, 0),
      timeZone: "Asia/Dubai",
      kinds: ["tickets"],
    });

    expect(apiFetch).toHaveBeenNthCalledWith(
      2,
      expect.stringMatching(/\/api\/calendar\?year=2026&month=12$/),
    );
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ id: "t1", kind: "tickets" });
  });

  it("does not fall back to legacy on non-400 range failures", async () => {
    apiFetch.mockResolvedValueOnce({ ok: false, status: 500 });
    const items = await fetchCalendarItems({
      view: "week",
      anchor: new Date(2026, 11, 9),
      timeZone: "UTC",
      kinds: ["tickets"],
    });
    expect(items).toEqual([]);
    expect(apiFetch).toHaveBeenCalledTimes(1);
  });
});

describe("fetchCalendarFilterOptions", () => {
  it("parses valid options and drops malformed entries", async () => {
    apiFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        boards: [
          { id: "b1", title: "Alpha", color: "#6366f1" },
          { id: 123, title: "Bad" },
        ],
        people: [
          { id: "u1", name: "Ana", email: "ana@example.com" },
          { id: "u2", email: 42 },
        ],
        epics: [
          { id: "e1", title: "Core", color: "#10b981", boardId: "b1" },
          { id: "e2", title: "NoBoard", color: "#10b981" },
        ],
        labels: [
          { id: "l1", title: "Bug", color: "#ef4444", boardId: "b1" },
          null,
        ],
        lists: [
          { id: "li1", title: "To do", boardId: "b1" },
          { id: "li2", title: 123, boardId: "b1" },
        ],
        quarters: ["2026-Q4", "", 99],
      }),
    });

    const opts = await fetchCalendarFilterOptions();
    expect(apiFetch).toHaveBeenCalledWith("/api/calendar/options", { cache: "no-store" });
    expect(opts).toEqual({
      boards: [{ id: "b1", title: "Alpha", color: "#6366f1" }],
      lists: [{ id: "li1", title: "To do", boardId: "b1" }],
      people: [{ id: "u1", name: "Ana", email: "ana@example.com" }],
      epics: [{ id: "e1", title: "Core", color: "#10b981", boardId: "b1" }],
      labels: [{ id: "l1", title: "Bug", color: "#ef4444", boardId: "b1" }],
      quarters: ["2026-Q4"],
    });
  });

  it("returns null on non-ok response or fetch error", async () => {
    apiFetch.mockResolvedValueOnce({ ok: false, status: 404 });
    expect(await fetchCalendarFilterOptions()).toBeNull();

    apiFetch.mockRejectedValueOnce(new Error("network"));
    expect(await fetchCalendarFilterOptions()).toBeNull();
  });
});

describe("calendar events API helpers", () => {
  it("fetches and normalizes calendar events", async () => {
    apiFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => [
        {
          id: "ev1",
          itemType: "event",
          calendarKind: "work",
          title: "Design review",
          startsAt: "2026-12-10T10:00:00.000Z",
          endsAt: "2026-12-10T11:00:00.000Z",
          allDay: false,
          completed: false,
          meetingUrl: "https://meet.google.com/abc-defg-hij",
          meetingProvider: "google_meet",
          owner: { id: "u1", name: "Ana", email: "ana@example.com" },
          guests: [],
        },
      ],
    });

    const events = await fetchCalendarEvents({
      view: "week",
      anchor: new Date(2026, 11, 10),
      timeZone: "UTC",
    });

    expect(apiFetch).toHaveBeenCalledWith(
      expect.stringMatching(/^\/api\/calendar\/events\?view=week&anchor=.*&timeZone=UTC$/),
      { cache: "no-store" },
    );
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      id: "ev1",
      kind: "events",
      itemType: "event",
      meetingProvider: "google_meet",
    });
  });

  it("returns working-hours warnings when creating an event", async () => {
    apiFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        event: {
          id: "ev2",
          itemType: "event",
          calendarKind: "work",
          title: "Late sync",
          startsAt: "2026-12-10T22:00:00.000Z",
          endsAt: "2026-12-10T23:00:00.000Z",
          allDay: false,
          completed: false,
          owner: { id: "u1", name: "Ana", email: "ana@example.com" },
          guests: [{ id: "g1", userId: "u2", email: "bob@example.com", name: "Bob", status: "invited" }],
        },
        workingHoursWarnings: [
          {
            userId: "u2",
            name: "Bob",
            email: "bob@example.com",
            timeZone: "UTC",
            dayWindow: "09:00-17:00",
          },
        ],
      }),
    });

    const res = await createCalendarEvent({
      itemType: "event",
      calendarKind: "work",
      title: "Late sync",
      startsAt: "2026-12-10T22:00:00.000Z",
      endsAt: "2026-12-10T23:00:00.000Z",
      guestUserIds: ["u2"],
    });

    expect(apiFetch).toHaveBeenCalledWith(
      "/api/calendar/events",
      expect.objectContaining({ method: "POST" }),
    );
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.workingHoursWarnings).toHaveLength(1);
      expect(res.event.id).toBe("ev2");
    }
  });

  it("updates event completion or RSVP and surfaces errors", async () => {
    apiFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        event: {
          id: "ev3",
          itemType: "task",
          calendarKind: "fun",
          title: "Buy groceries",
          startsAt: "2026-12-10T00:00:00.000Z",
          endsAt: "2026-12-10T23:59:00.000Z",
          allDay: true,
          completed: true,
          owner: { id: "u1", name: "Ana", email: "ana@example.com" },
          guests: [],
        },
        workingHoursWarnings: [],
      }),
    });

    const okRes = await updateCalendarEvent("ev3", { completed: true });
    expect(apiFetch).toHaveBeenCalledWith(
      "/api/calendar/events/ev3",
      expect.objectContaining({ method: "PATCH" }),
    );
    expect(okRes).toMatchObject({ ok: true, event: { id: "ev3", completed: true } });

    apiFetch.mockResolvedValueOnce({
      ok: false,
      status: 403,
      json: async () => ({ message: "Forbidden" }),
    });
    const errRes = await updateCalendarEvent("ev3", { title: "Hijack" });
    expect(errRes).toEqual({ ok: false, error: "Forbidden" });
  });
});

describe("board ticket picker helpers", () => {
  it("fetches board tickets with picker metadata, schedule fields, and graceful fallbacks", async () => {
    apiFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        tasks: [
          {
            id: "t1",
            title: "Dated ticket",
            completed: false,
            listId: "l1",
            listTitle: "To do",
            ticketKey: "KI-00012",
            priority: "high",
            assignee: { id: "u1", name: "Ana", email: "ana@example.com" },
            qa: { id: "u2", name: "Luis", email: "luis@example.com" },
            reporter: null,
            epic: { id: "e1", title: "Cloud Run", color: "#6366f1" },
            labels: [{ id: "lb1", title: "Bug", color: "#ef4444" }],
            startDate: "2026-12-10T00:00:00.000Z",
            dueDate: "2026-12-12T23:59:00.000Z",
            deadlineKind: "date",
            quarter: null,
          },
          {
            id: "t2",
            title: "EoQ ticket",
            completed: false,
            listTitle: "Backlog",
            startDate: null,
            dueDate: null,
            deadlineKind: "eoq",
            quarter: "2026-Q4",
          },
          {
            id: "t3",
            title: "Undated ticket",
            completed: false,
            listTitle: "Backlog",
            startDate: null,
            dueDate: null,
            deadlineKind: "date",
            quarter: null,
          },
          { id: 99, title: "Malformed" },
        ],
      }),
    });

    const tickets = await fetchBoardTicketsForCalendar("b1");
    expect(apiFetch).toHaveBeenCalledWith("/api/boards/b1/tasks");
    expect(tickets).toHaveLength(3);
    expect(tickets[0]).toMatchObject({
      id: "t1",
      listId: "l1",
      ticketKey: "KI-00012",
      priority: "high",
      assignee: { id: "u1", name: "Ana", email: "ana@example.com" },
      qa: { id: "u2", name: "Luis", email: "luis@example.com" },
      epic: { id: "e1", title: "Cloud Run", color: "#6366f1" },
      labels: [{ id: "lb1", title: "Bug", color: "#ef4444" }],
    });
    expect(tickets[1]).toMatchObject({
      id: "t2",
      listId: "",
      ticketKey: null,
      priority: null,
      assignee: null,
      qa: null,
      epic: null,
      labels: [],
    });
    expect(ticketHasExistingDates(tickets[0]!)).toBe(true);
    expect(ticketHasExistingDates(tickets[1]!)).toBe(true);
    expect(ticketHasExistingDates(tickets[2]!)).toBe(false);
  });

  it("returns empty array when board tickets fetch fails", async () => {
    apiFetch.mockResolvedValueOnce({ ok: false, status: 403 });
    expect(await fetchBoardTicketsForCalendar("b1")).toEqual([]);
  });
});

describe("fetchGoogleCalendarEvents", () => {
  const range = { from: new Date("2026-12-01T00:00:00Z"), to: new Date("2026-12-31T00:00:00Z") };

  it("asks for the range and turns each Google event into a read-only calendar item", async () => {
    apiFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => [
        { id: "e1", calendarId: "me@gmail.com", title: "Standup", start: "2026-12-10T09:00:00Z", end: "2026-12-10T09:30:00Z", allDay: false, url: "https://www.google.com/calendar/event?eid=x" },
        { id: "e2", calendarId: "me@gmail.com", title: "Holiday", start: "2026-12-24", end: "2026-12-26", allDay: true, url: null },
        { id: "bad", calendarId: "me@gmail.com", title: "No times" },
      ],
    });
    const items = await fetchGoogleCalendarEvents(range);
    expect(apiFetch.mock.calls[0]?.[0]).toBe(
      `/api/integrations/google-calendar/events?from=${encodeURIComponent("2026-12-01T00:00:00.000Z")}&to=${encodeURIComponent("2026-12-31T00:00:00.000Z")}`,
    );
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({ id: "google:me@gmail.com:e1", kind: "events", source: "google", title: "Standup", allDay: false, guests: [], externalUrl: "https://www.google.com/calendar/event?eid=x" });
    // Google's end day is exclusive: a holiday on the 24th and 25th ends on the 25th at 23:59 (local).
    const holiday = items[1]!;
    expect(holiday).toMatchObject({ allDay: true, externalUrl: null });
    expect(new Date(holiday.startDate).getDate()).toBe(24);
    expect(new Date(holiday.dueDate).getDate()).toBe(25);
    expect(new Date(holiday.dueDate).getHours()).toBe(23);
  });

  it.each([
    ["Google refuses (not opted in, needs reconnect, down)", { ok: false, status: 403 }],
    ["the answer is not a list", { ok: true, json: async () => ({}) }],
  ])("adds nothing when %s", async (_name, response) => {
    apiFetch.mockResolvedValueOnce(response);
    expect(await fetchGoogleCalendarEvents(range)).toEqual([]);
  });

  it("adds nothing when the request fails", async () => {
    apiFetch.mockRejectedValueOnce(new Error("offline"));
    expect(await fetchGoogleCalendarEvents(range)).toEqual([]);
  });
});
