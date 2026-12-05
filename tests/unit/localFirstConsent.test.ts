import "fake-indexeddb/auto";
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
import {
  assertLocalFirstStorageAllowed,
  clearLocalFirstDb,
  createLocalFirstDb,
} from "@/lib/local-first/db";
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

  it("flushOutbox still drains an explicit db after consent is revoked", async () => {
    const db = createLocalFirstDb(`consent-revoke-flush-${crypto.randomUUID()}`);
    await db.open();
    await db.outbox.put({
      id: "pending-1",
      method: "PATCH",
      path: "/api/tasks/updateOrder",
      body: JSON.stringify({ items: [] }),
      createdAt: Date.now(),
      attempts: 0,
    });

    const fetchImpl = vi.fn(async () => new Response(null, { status: 200 }));
    const result = await flushOutbox(fetchImpl as never, db);

    expect(result).toEqual({ sent: 1, failed: 0 });
    expect(fetchImpl).toHaveBeenCalledOnce();
    expect(await db.outbox.count()).toBe(0);
    await db.delete();
  });
});

describe("clearLocalFirstDb on functional consent opt-out", () => {
  beforeEach(() => {
    vi.mocked(isFunctionalStorageAllowed).mockReset();
    // CookieBanner writes functional=false before clearOptionalFunctionalStorage runs.
    vi.mocked(isFunctionalStorageAllowed).mockReturnValue(false);
  });

  it("flushes pending outbox mutations before wiping IndexedDB", async () => {
    const seed = createLocalFirstDb();
    await seed.open();
    await seed.outbox.put({
      id: "pending-clear-1",
      method: "PATCH",
      path: "/api/tasks/updateOrder",
      body: JSON.stringify({ items: [{ id: "t1", order: 1 }] }),
      createdAt: Date.now(),
      attempts: 0,
    });
    seed.close();

    const fetchImpl = vi.fn(async () => new Response(null, { status: 200 }));
    await clearLocalFirstDb(fetchImpl as never);

    expect(fetchImpl).toHaveBeenCalledOnce();
    expect(fetchImpl).toHaveBeenCalledWith(
      "/api/tasks/updateOrder",
      expect.objectContaining({
        method: "PATCH",
        body: JSON.stringify({ items: [{ id: "t1", order: 1 }] }),
      }),
    );

    const after = createLocalFirstDb();
    await after.open();
    expect(await after.outbox.count()).toBe(0);
    await after.delete();
  });
});