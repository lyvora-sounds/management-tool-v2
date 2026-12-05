import { describe, expect, it, vi } from "vitest";
import {
  COOKIE_CONSENT_STORAGE_KEY,
  LEGAL_DOC_VERSIONS,
  PENDING_SIGNUP_CONSENT_KEY,
  buildConsentPreferences,
  savePendingSignUpConsent,
} from "@/lib/cookieConsent";
import {
  COOKIE_CONSENT_SYNCED_KEY,
  clearCookieConsentSyncedAt,
  cookiePrefsToConsentItem,
  flushPendingSignUpConsent,
  pendingSignUpToConsentItems,
  readCookieConsentSyncedAt,
  recordLegalConsents,
  syncCookieConsentIfNeeded,
  writeCookieConsentSyncedAt,
  type LegalConsentItem,
} from "@/lib/legalConsents";
import type {
  CookieConsentPreferences,
  PendingSignUpConsentRecord,
  StorageLike,
} from "@/lib/cookieConsent";

function createMemoryStorage(initial: Record<string, string> = {}): StorageLike {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

const pending: PendingSignUpConsentRecord = {
  terms: {
    accepted: true,
    version: LEGAL_DOC_VERSIONS.terms,
    checkboxText: "I have read and accept the Terms of Service",
  },
  privacy: {
    accepted: true,
    version: LEGAL_DOC_VERSIONS.privacy,
    checkboxText: "I have read and accept the Privacy Policy",
  },
  marketingEmail: {
    accepted: false,
    checkboxText:
      "I agree to receive occasional product updates and marketing emails from KikiBoard",
  },
  capturedAt: "2026-11-24T15:30:00.000Z",
};

describe("pendingSignUpToConsentItems", () => {
  it("maps terms, privacy, and marketing_email with source sign_up", () => {
    const items = pendingSignUpToConsentItems(pending);
    expect(items).toEqual<LegalConsentItem[]>([
      {
        consentType: "terms",
        granted: true,
        documentVersion: LEGAL_DOC_VERSIONS.terms,
        checkboxText: "I have read and accept the Terms of Service",
        source: "sign_up",
      },
      {
        consentType: "privacy",
        granted: true,
        documentVersion: LEGAL_DOC_VERSIONS.privacy,
        checkboxText: "I have read and accept the Privacy Policy",
        source: "sign_up",
      },
      {
        consentType: "marketing_email",
        granted: false,
        documentVersion: LEGAL_DOC_VERSIONS.privacy,
        checkboxText:
          "I agree to receive occasional product updates and marketing emails from KikiBoard",
        source: "sign_up",
      },
    ]);
  });

  it("sets marketing_email granted true when accepted", () => {
    const items = pendingSignUpToConsentItems({
      ...pending,
      marketingEmail: { ...pending.marketingEmail, accepted: true },
    });
    expect(items.find((i) => i.consentType === "marketing_email")?.granted).toBe(
      true,
    );
  });
});

describe("cookiePrefsToConsentItem", () => {
  it("maps functional preference to a single cookies consent row", () => {
    const prefs: CookieConsentPreferences = {
      necessary: true,
      functional: true,
      analytics: false,
      marketing: false,
      version: LEGAL_DOC_VERSIONS.cookies,
      updatedAt: "2026-11-24T12:00:00.000Z",
      gpcApplied: false,
    };
    expect(
      cookiePrefsToConsentItem(
        prefs,
        "Cookie & storage preferences: necessary=always; functional=on; analytics=off; marketing=off",
      ),
    ).toEqual({
      consentType: "cookies",
      granted: true,
      documentVersion: LEGAL_DOC_VERSIONS.cookies,
      checkboxText:
        "Cookie & storage preferences: necessary=always; functional=on; analytics=off; marketing=off",
      source: "cookie_banner",
    });
  });

  it("sets granted false when functional is rejected", () => {
    const prefs: CookieConsentPreferences = {
      necessary: true,
      functional: false,
      analytics: false,
      marketing: false,
      version: LEGAL_DOC_VERSIONS.cookies,
      updatedAt: "2026-11-24T12:00:00.000Z",
      gpcApplied: true,
    };
    expect(cookiePrefsToConsentItem(prefs, "proof").granted).toBe(false);
  });
});

describe("cookie consent synced marker", () => {
  it("reads, writes, and clears the synced updatedAt marker", () => {
    const storage = createMemoryStorage();
    expect(readCookieConsentSyncedAt(storage)).toBeNull();
    writeCookieConsentSyncedAt("2026-11-24T12:00:00.000Z", storage);
    expect(storage.getItem(COOKIE_CONSENT_SYNCED_KEY)).toBe(
      "2026-11-24T12:00:00.000Z",
    );
    expect(readCookieConsentSyncedAt(storage)).toBe("2026-11-24T12:00:00.000Z");
    clearCookieConsentSyncedAt(storage);
    expect(readCookieConsentSyncedAt(storage)).toBeNull();
  });
});

describe("recordLegalConsents", () => {
  it("POSTs consents JSON and treats only 201 as success", async () => {
    const fetchImpl = vi.fn(async () => new Response("{}", { status: 201 }));
    const result = await recordLegalConsents(fetchImpl, [
      {
        consentType: "terms",
        granted: true,
        documentVersion: "2026-11-24",
        checkboxText: "I accept",
        source: "sign_up",
      },
    ]);
    expect(result).toEqual({ ok: true, status: 201 });
    expect(fetchImpl).toHaveBeenCalledWith("/api/legal/consents", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        consents: [
          {
            consentType: "terms",
            granted: true,
            documentVersion: "2026-11-24",
            checkboxText: "I accept",
            source: "sign_up",
          },
        ],
      }),
    });

    const unauthorized = vi.fn(async () => new Response("{}", { status: 401 }));
    expect(
      await recordLegalConsents(unauthorized, [
        {
          consentType: "cookies",
          granted: false,
          documentVersion: "2026-11-24",
          checkboxText: "proof",
          source: "cookie_banner",
        },
      ]),
    ).toEqual({ ok: false, status: 401 });
  });
});

describe("flushPendingSignUpConsent", () => {
  it("returns empty when nothing is pending", async () => {
    const session = createMemoryStorage();
    const fetchImpl = vi.fn();
    expect(
      await flushPendingSignUpConsent({ fetchImpl, sessionStorage: session }),
    ).toBe("empty");
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("POSTs mapped items and clears sessionStorage only on 201", async () => {
    const session = createMemoryStorage();
    savePendingSignUpConsent(pending, session);
    const fetchImpl = vi.fn(async () => new Response("{}", { status: 201 }));
    expect(
      await flushPendingSignUpConsent({ fetchImpl, sessionStorage: session }),
    ).toBe("flushed");
    expect(session.getItem(PENDING_SIGNUP_CONSENT_KEY)).toBeNull();
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("keeps pending payload when the API rejects", async () => {
    const session = createMemoryStorage();
    savePendingSignUpConsent(pending, session);
    const fetchImpl = vi.fn(async () => new Response("{}", { status: 401 }));
    expect(
      await flushPendingSignUpConsent({ fetchImpl, sessionStorage: session }),
    ).toBe("failed");
    expect(session.getItem(PENDING_SIGNUP_CONSENT_KEY)).not.toBeNull();
  });
});

describe("syncCookieConsentIfNeeded", () => {
  it("skips when there is no local cookie consent", async () => {
    const local = createMemoryStorage();
    const fetchImpl = vi.fn();
    expect(
      await syncCookieConsentIfNeeded({
        fetchImpl,
        checkboxText: "proof",
        localStorage: local,
      }),
    ).toBe("skipped");
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("skips when synced marker already matches prefs.updatedAt", async () => {
    const prefs = buildConsentPreferences(
      { mode: "accept_all" },
      false,
      new Date("2026-11-24T12:00:00.000Z"),
    );
    const local = createMemoryStorage({
      [COOKIE_CONSENT_STORAGE_KEY]: JSON.stringify(prefs),
      [COOKIE_CONSENT_SYNCED_KEY]: prefs.updatedAt,
    });
    const fetchImpl = vi.fn();
    expect(
      await syncCookieConsentIfNeeded({
        fetchImpl,
        checkboxText: "proof",
        localStorage: local,
      }),
    ).toBe("skipped");
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("POSTs and writes synced marker on 201", async () => {
    const prefs = buildConsentPreferences(
      { mode: "reject_non_essential" },
      true,
      new Date("2026-11-24T12:00:00.000Z"),
    );
    const local = createMemoryStorage({
      [COOKIE_CONSENT_STORAGE_KEY]: JSON.stringify(prefs),
    });
    const fetchImpl = vi.fn(async () => new Response("{}", { status: 201 }));
    expect(
      await syncCookieConsentIfNeeded({
        fetchImpl,
        checkboxText: "proof-off",
        localStorage: local,
      }),
    ).toBe("synced");
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(local.getItem(COOKIE_CONSENT_SYNCED_KEY)).toBe(prefs.updatedAt);
  });

  it("does not write synced marker on failure", async () => {
    const prefs = buildConsentPreferences(
      { mode: "accept_all" },
      false,
      new Date("2026-11-24T12:00:00.000Z"),
    );
    const local = createMemoryStorage({
      [COOKIE_CONSENT_STORAGE_KEY]: JSON.stringify(prefs),
    });
    const fetchImpl = vi.fn(async () => new Response("{}", { status: 500 }));
    expect(
      await syncCookieConsentIfNeeded({
        fetchImpl,
        checkboxText: "proof",
        localStorage: local,
      }),
    ).toBe("failed");
    expect(local.getItem(COOKIE_CONSENT_SYNCED_KEY)).toBeNull();
  });
});
