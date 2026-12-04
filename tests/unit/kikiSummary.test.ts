import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const store = new Map<string, string>();
let functional = true;

vi.mock("@/lib/cookieConsent", () => ({ isFunctionalStorageAllowed: () => functional }));

beforeEach(() => {
  store.clear();
  functional = true;
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
  vi.stubGlobal("window", { dispatchEvent: () => true });
  vi.stubGlobal("Event", class {});
});
afterEach(async () => {
  (await import("@/lib/kikiSummary")).resetSummaryMemory();
  vi.unstubAllGlobals();
});

describe("Kiki summary preferences", () => {
  it("is on by default and remembers being turned off on this device", async () => {
    const { readSummaryEnabled, writeSummaryEnabled } = await import("@/lib/kikiSummary");
    expect(readSummaryEnabled()).toBe(true);
    writeSummaryEnabled(false);
    expect(readSummaryEnabled()).toBe(false);
    expect(store.get("kiki.summary.off")).toBe("1");
    writeSummaryEnabled(true);
    expect(readSummaryEnabled()).toBe(true);
    expect(store.has("kiki.summary.off")).toBe(false);
  });

  it("keeps a dismissed ticket dismissed, and only that ticket", async () => {
    const { dismissSummary, isSummaryDismissed } = await import("@/lib/kikiSummary");
    expect(isSummaryDismissed("t1")).toBe(false);
    dismissSummary("t1");
    expect(isSummaryDismissed("t1")).toBe(true);
    expect(isSummaryDismissed("t2")).toBe(false);
    expect(JSON.parse(store.get("kiki.summary.dismissed")!)).toEqual(["t1"]);
  });

  it("forgets the oldest dismissed tickets past 200", async () => {
    const { dismissSummary, isSummaryDismissed } = await import("@/lib/kikiSummary");
    for (let i = 0; i < 201; i++) dismissSummary(`t${i}`);
    expect(isSummaryDismissed("t0")).toBe(false);
    expect(isSummaryDismissed("t200")).toBe(true);
  });

  it("writes nothing to storage without functional consent, but remembers for this page", async () => {
    functional = false;
    const { dismissSummary, isSummaryDismissed, readSummaryEnabled, writeSummaryEnabled } = await import("@/lib/kikiSummary");
    writeSummaryEnabled(false);
    dismissSummary("t1");
    expect(store.size).toBe(0);
    expect(readSummaryEnabled()).toBe(false);
    expect(isSummaryDismissed("t1")).toBe(true);
  });

  it("ignores a damaged stored list", async () => {
    store.set("kiki.summary.dismissed", "{not json");
    const { isSummaryDismissed } = await import("@/lib/kikiSummary");
    expect(isSummaryDismissed("t1")).toBe(false);
  });
});
