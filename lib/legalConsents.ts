import {
  LEGAL_DOC_VERSIONS,
  clearPendingSignUpConsent,
  readCookieConsent,
  readPendingSignUpConsent,
  savePendingSignUpConsent,
  type CookieConsentPreferences,
  type PendingSignUpConsentRecord,
  type StorageLike,
} from "@/lib/cookieConsent";

export const COOKIE_CONSENT_SYNCED_KEY = "kiki_cookie_consent_synced_v2";

export type LegalConsentItem = {
  consentType: "terms" | "privacy" | "marketing_email" | "cookies";
  granted: boolean;
  documentVersion: string;
  checkboxText: string;
  source: "sign_up" | "cookie_banner" | "settings" | "oauth_onboarding";
};

export function pendingSignUpToConsentItems(
  record: PendingSignUpConsentRecord,
): LegalConsentItem[] {
  return [
    {
      consentType: "terms",
      granted: record.terms.accepted,
      documentVersion: record.terms.version,
      checkboxText: record.terms.checkboxText,
      source: "sign_up",
    },
    {
      consentType: "privacy",
      granted: record.privacy.accepted,
      documentVersion: record.privacy.version,
      checkboxText: record.privacy.checkboxText,
      source: "sign_up",
    },
    {
      consentType: "marketing_email",
      granted: record.marketingEmail.accepted,
      // Pending payload has no dedicated marketing doc version; reuse privacy/legal doc version.
      documentVersion: LEGAL_DOC_VERSIONS.privacy,
      checkboxText: record.marketingEmail.checkboxText,
      source: "sign_up",
    },
  ];
}

export function cookiePrefsToConsentItem(
  prefs: CookieConsentPreferences,
  checkboxText: string,
): LegalConsentItem {
  return {
    consentType: "cookies",
    granted: prefs.functional,
    documentVersion: prefs.version,
    checkboxText,
    source: "cookie_banner",
  };
}

function resolveLocalStorage(storage?: StorageLike | null): StorageLike | null {
  if (storage !== undefined) return storage;
  if (typeof window === "undefined") return null;
  return window.localStorage;
}

export function readCookieConsentSyncedAt(
  storage?: StorageLike | null,
): string | null {
  const store = resolveLocalStorage(storage);
  if (!store) return null;
  try {
    return store.getItem(COOKIE_CONSENT_SYNCED_KEY);
  } catch {
    return null;
  }
}

export function writeCookieConsentSyncedAt(
  updatedAt: string,
  storage?: StorageLike | null,
): void {
  const store = resolveLocalStorage(storage);
  if (!store) return;
  try {
    store.setItem(COOKIE_CONSENT_SYNCED_KEY, updatedAt);
  } catch {
    // Storage unavailable
  }
}

export function clearCookieConsentSyncedAt(
  storage?: StorageLike | null,
): void {
  const store = resolveLocalStorage(storage);
  if (!store) return;
  try {
    store.removeItem(COOKIE_CONSENT_SYNCED_KEY);
  } catch {
    // Storage unavailable
  }
}

export type RecordConsentsFetch = (
  path: string,
  init?: RequestInit,
) => Promise<Response>;

export async function recordLegalConsents(
  fetchImpl: RecordConsentsFetch,
  consents: LegalConsentItem[],
): Promise<{ ok: true; status: 201 } | { ok: false; status: number }> {
  const res = await fetchImpl("/api/legal/consents", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ consents }),
  });
  if (res.status === 201) return { ok: true, status: 201 };
  return { ok: false, status: res.status };
}

export async function flushPendingSignUpConsent(opts: {
  fetchImpl: RecordConsentsFetch;
  sessionStorage?: StorageLike | null;
}): Promise<"flushed" | "empty" | "failed"> {
  const pending = readPendingSignUpConsent(opts.sessionStorage);
  if (!pending) return "empty";

  // Claim before await so a concurrent Strict Mode remount / effect re-run
  // cannot double-POST the same append-only sign-up proof.
  clearPendingSignUpConsent(opts.sessionStorage);

  const result = await recordLegalConsents(
    opts.fetchImpl,
    pendingSignUpToConsentItems(pending),
  );
  if (!result.ok) {
    savePendingSignUpConsent(pending, opts.sessionStorage);
    return "failed";
  }
  return "flushed";
}

export async function syncCookieConsentIfNeeded(opts: {
  fetchImpl: RecordConsentsFetch;
  checkboxText: string;
  localStorage?: StorageLike | null;
}): Promise<"synced" | "skipped" | "failed"> {
  const prefs = readCookieConsent(opts.localStorage);
  if (!prefs) return "skipped";

  const syncedAt = readCookieConsentSyncedAt(opts.localStorage);
  if (syncedAt === prefs.updatedAt) return "skipped";

  const result = await recordLegalConsents(opts.fetchImpl, [
    cookiePrefsToConsentItem(prefs, opts.checkboxText),
  ]);
  if (!result.ok) return "failed";
  writeCookieConsentSyncedAt(prefs.updatedAt, opts.localStorage);
  return "synced";
}

/** Cap in-session retries after transient auth/API failures (e.g. 401 before user row). */
export const CONSENT_FLUSH_MAX_ATTEMPTS = 5;
export const CONSENT_FLUSH_RETRY_MS = 1500;

/**
 * Delay before the next flush pass after `attemptsSoFar` tries.
 * Returns null once the attempt budget is exhausted.
 */
export function consentFlushRetryDelayMs(attemptsSoFar: number): number | null {
  if (attemptsSoFar >= CONSENT_FLUSH_MAX_ATTEMPTS) return null;
  return CONSENT_FLUSH_RETRY_MS;
}

/**
 * One authenticated flush+sync pass. Returns `"complete"` only when neither
 * step failed (empty/skipped/synced/flushed are success); `"retry"` when
 * signup flush or cookie sync returned `"failed"` or threw.
 */
export async function runConsentFlushPass(opts: {
  fetchImpl: RecordConsentsFetch;
  cookieProofText: string;
  sessionStorage?: StorageLike | null;
  localStorage?: StorageLike | null;
}): Promise<"complete" | "retry"> {
  let needsRetry = false;

  try {
    const flush = await flushPendingSignUpConsent({
      fetchImpl: opts.fetchImpl,
      sessionStorage: opts.sessionStorage,
    });
    if (flush === "failed") needsRetry = true;
  } catch {
    needsRetry = true;
  }

  try {
    const sync = await syncCookieConsentIfNeeded({
      fetchImpl: opts.fetchImpl,
      checkboxText: opts.cookieProofText,
      localStorage: opts.localStorage,
    });
    if (sync === "failed") needsRetry = true;
  } catch {
    needsRetry = true;
  }

  return needsRetry ? "retry" : "complete";
}
