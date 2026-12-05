import { describe, expect, it } from "vitest";
import { LEGAL_DOC_VERSIONS } from "@/lib/cookieConsent";
import {
  COOKIE_CONSENT_SYNCED_KEY,
  clearCookieConsentSyncedAt,
  cookiePrefsToConsentItem,
  pendingSignUpToConsentItems,
  readCookieConsentSyncedAt,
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
