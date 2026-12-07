import { afterEach, describe, expect, it, vi } from "vitest";

const apiFetch = vi.fn();
vi.mock("@/lib/apiClient", () => ({ apiFetch: (...args: unknown[]) => apiFetch(...args) }));

import {
  cancelAvailabilityBooking,
  enableAvailabilityShare,
  fetchAvailabilitySlots,
  updateAvailabilitySettings,
} from "@/lib/availability/client";
import { formatPriceCents, formatSlotRange } from "@/lib/availability/format";

afterEach(() => {
  apiFetch.mockReset();
});

describe("availability format helpers", () => {
  it("guards formatSlotRange against invalid dates and invalid time zones", () => {
    expect(formatSlotRange("not-a-date", "2026-12-10T11:00:00.000Z", "en")).toBe("—");
    const safe = formatSlotRange(
      "2026-12-10T10:00:00.000Z",
      "2026-12-10T11:00:00.000Z",
      "en",
      "Invalid/TimeZone",
    );
    expect(safe).toContain("–");
  });

  it("formats cents cleanly in formatPriceCents", () => {
    expect(formatPriceCents(null, "USD", "en")).toBeNull();
    expect(formatPriceCents(5000, "USD", "en")).toMatch(/50/);
  });
});

describe("availability API client contract", () => {
  it("uses PATCH for settings and POST for share link enable/rotate", async () => {
    apiFetch
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          visibilityMode: "org",
          shareEnabled: false,
          shareToken: null,
          shareUrl: null,
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          visibilityMode: "link",
          shareEnabled: true,
          shareToken: "tok_1",
          shareUrl: "https://app.example/book/tok_1",
        }),
      });

    const patchRes = await updateAvailabilitySettings({ visibilityMode: "org" });
    expect(patchRes.ok).toBe(true);
    expect(apiFetch).toHaveBeenNthCalledWith(
      1,
      "/api/availability/settings",
      expect.objectContaining({ method: "PATCH" }),
    );

    const shareRes = await enableAvailabilityShare({ rotate: true });
    expect(shareRes.ok).toBe(true);
    expect(apiFetch).toHaveBeenNthCalledWith(
      2,
      "/api/availability/settings/share",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ rotate: true }),
      }),
    );
  });

  it("queries slots with status/kind and cancels bookings via POST .../cancel", async () => {
    apiFetch
      .mockResolvedValueOnce({ ok: true, json: async () => [] })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ id: "bk1", status: "cancelled" }),
      });

    await fetchAvailabilitySlots({
      from: "2026-12-01T00:00:00.000Z",
      to: "2026-12-15T00:00:00.000Z",
      kind: "work",
      status: "open",
    });
    expect(apiFetch).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining("kind=work&status=open"),
    );

    const cancelRes = await cancelAvailabilityBooking("bk1");
    expect(cancelRes.ok).toBe(true);
    expect(apiFetch).toHaveBeenNthCalledWith(
      2,
      "/api/availability/bookings/bk1/cancel",
      expect.objectContaining({ method: "POST" }),
    );
  });
});
