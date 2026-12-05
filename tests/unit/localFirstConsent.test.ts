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