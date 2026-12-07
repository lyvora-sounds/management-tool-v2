import { afterEach, describe, expect, it, vi } from "vitest";

const apiFetch = vi.fn();
vi.mock("@/lib/apiClient", () => ({ apiFetch: (...args: unknown[]) => apiFetch(...args) }));

import { fetchCalendarFilterOptions, fetchCalendarItems } from "@/lib/calendar/fetch";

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
        quarters: ["2026-Q4", "", 99],
      }),
    });

    const opts = await fetchCalendarFilterOptions();
    expect(apiFetch).toHaveBeenCalledWith("/api/calendar/options");
    expect(opts).toEqual({
      boards: [{ id: "b1", title: "Alpha", color: "#6366f1" }],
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
