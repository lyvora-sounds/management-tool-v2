import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/cookieConsent", async () => {
  const actual = await vi.importActual<typeof import("@/lib/cookieConsent")>(
    "@/lib/cookieConsent",
  );
  return {
    ...actual,
    isFunctionalStorageAllowed: vi.fn(),
  };
});

import { isFunctionalStorageAllowed } from "@/lib/cookieConsent";
import { assertLocalFirstStorageAllowed } from "@/lib/local-first/db";
import { enqueueAndSend, flushOutbox } from "@/lib/local-first/outbox";

describe("assertLocalFirstStorageAllowed", () => {
  beforeEach(() => {
    vi.mocked(isFunctionalStorageAllowed).mockReset();
  });

  it("throws when functional consent is off", () => {
    vi.mocked(isFunctionalStorageAllowed).mockReturnValue(false);
    expect(() => assertLocalFirstStorageAllowed()).toThrow(/functional/i);
  });

  it("returns when functional consent is on", () => {
    vi.mocked(isFunctionalStorageAllowed).mockReturnValue(true);
    expect(() => assertLocalFirstStorageAllowed()).not.toThrow();
  });
});

describe("outbox without functional consent", () => {
  beforeEach(() => {
    vi.mocked(isFunctionalStorageAllowed).mockReset();
    vi.mocked(isFunctionalStorageAllowed).mockReturnValue(false);
  });

  it("enqueueAndSend uses direct fetch and does not open IndexedDB", async () => {
    const fetchImpl = vi.fn(async () => new Response(null, { status: 200 }));
    const res = await enqueueAndSend(
      { method: "PATCH", path: "/api/tasks/updateOrder", body: { items: [] } },
      fetchImpl as never,
    );
    expect(res?.status).toBe(200);
    expect(fetchImpl).toHaveBeenCalledOnce();
    expect(fetchImpl).toHaveBeenCalledWith(
      "/api/tasks/updateOrder",
      expect.objectContaining({ method: "PATCH" }),
    );
  });

  it("flushOutbox is a no-op without IndexedDB", async () => {
    const fetchImpl = vi.fn();
    const result = await flushOutbox(fetchImpl as never);
    expect(result).toEqual({ sent: 0, failed: 0 });
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});