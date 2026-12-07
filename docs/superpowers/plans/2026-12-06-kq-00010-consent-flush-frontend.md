# KQ-00010 — Consent Flush Frontend (management-tool-v2 leftover) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Persist client-captured legal consent proof to the already-shipped `POST /v1/legal/consents` API by flushing `kiki_pending_signup_consent` on first authenticated load and recording cookie-banner preference changes.

**Architecture:** Keep capture in existing `lib/cookieConsent.ts` / `SignUpConsentGate` / `CookieBanner`. Add a small pure mapper + `recordLegalConsents` client helper that posts through `apiFetch` → `lib/apiRoutes.ts` → `kiki-api`. Mount a root `ConsentFlush` client component that runs once per signed-in session: flush pending signup rows (clear `sessionStorage` only on `201`), then sync unsynced cookie prefs. Cookie banner continues to write `localStorage` first; server POST is best-effort and never blocks UX.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, Clerk (`useAuth`), next-intl, Vitest, `apiFetch` / `lib/apiRoutes.ts`. Schema types already exist in `lib/api/schema.d.ts` for `/v1/legal/consents`.

## Global Constraints

- Repo: `management-tool-v2` only. Branch from `origin/dev` as `KQ-00010-management-tool-v2-consent-flush` (or `cursor/kq-00010-consent-flush-c283` if running as a Cloud Agent). Never push to `main`.
- Do **not** re-implement `LegalConsentLog`, DB triggers, or `POST /v1/legal/consents` — those shipped in `kiki-api` via KQ-00012 / PR #67.
- Do not add handlers under `app/api/**`; wire only via `apiFetch` + `lib/apiRoutes.ts`.
- Shipped API **requires** an authenticated user row (`401` otherwise). Anonymous cookie-banner choices stay local until the user is signed in; then `ConsentFlush` syncs them. Do not invent an anonymous POST path in this frontend plan.
- Append-only log: never re-POST the same cookie choice on every page load. Use a local “synced at” marker keyed to `CookieConsentPreferences.updatedAt`.
- Clear `sessionStorage` pending signup consent **only** after HTTP `201`. Keep the payload on network/`4xx`/`5xx` so a later load can retry.
- Locales: any new user-facing (or proof) string in `messages/en.json`, `messages/es.json`, `messages/tl.json`; run `pnpm i18n:check`.
- Prefer TDD for pure mappers / flush helpers / route map. Commit after each task.
- Out of scope: DSAR UI (KQ-00011), settings consent history UI, API changes to allow anonymous consents, Prisma/schema work.

## Sibling status

| Slice | Status | Notes |
|---|---|---|
| `LegalConsentLog` + append-only trigger + `POST/GET /v1/legal/consents` | **Done** (`kiki-api` KQ-00012 / PR #67) | Consume only |
| Sign-up gate + cookie banner + `kiki_pending_signup_consent` capture | **Done** (KQ-00009) | Do not re-plan capture UX |
| Frontend flush + cookie-banner server POST | **This plan** | Remaining KQ-00010 AC |
| DSAR UI / storage gating / legal sign-off | Separate | `2026-12-06-kq-00011-dsar-ui-storage-and-legal-signoff.md` |

## File map

| File | Responsibility |
|---|---|
| `lib/apiRoutes.ts` | Map `POST /api/legal/consents` → `/v1/legal/consents` |
| `tests/unit/apiRoutes.legalConsents.test.ts` | Prove the route map |
| `lib/legalConsents.ts` | Pure mappers + `recordLegalConsents` / flush / cookie-sync helpers (injectable fetch) |
| `tests/unit/legalConsents.test.ts` | TDD for mappers + flush/sync behavior |
| `lib/cookieConsent.ts` | Export synced-marker key helper (or leave marker constants in `legalConsents.ts`) |
| `components/ConsentFlush.tsx` | Client: on signed-in, flush pending signup + sync cookie prefs once |
| `components/CookieBanner.tsx` | After local `writeCookieConsent`, fire-and-forget server record |
| `app/layout.tsx` | Mount `<ConsentFlush />` next to `<CookieBanner />` |
| `messages/{en,es,tl}.json` | `cookie.consentProofText` (exact checkboxText sent to API) |
| `docs/legal-compliance.md` | Mark Ticket 3 frontend wiring done; note auth-required API |
| `tests/unit/cookieConsent.test.ts` | Only if marker helpers land in `cookieConsent.ts` |

## Open questions (decide before or during Task 3)

1. **Anonymous cookie POST:** Shipped `POST /v1/legal/consents` returns `401` without a user (`kiki-api/src/routes/legal.ts`). This plan **queues** anonymous banner choices locally and syncs on first auth. If product requires true anonymous rows (`userId`/`email` null), that is a **new `kiki-api` ticket** — do not hack around it here.
2. **Duplicate prevention:** Use `localStorage` key `kiki_cookie_consent_synced_v2` storing the last successfully synced `updatedAt`. Signup flush has no marker beyond clearing `kiki_pending_signup_consent`.
3. **`pnpm api:types`:** `lib/api/schema.d.ts` already contains `/v1/legal/consents`. Skip regeneration unless the local schema is missing or stale vs deployed OpenAPI.
4. **GET consents:** Not required for flush AC — map **POST only** (YAGNI). Settings history UI can add GET later.

---

### Task 1: Map `POST /api/legal/consents` in `apiRoutes`

**Files:**
- Modify: `lib/apiRoutes.ts`
- Create: `tests/unit/apiRoutes.legalConsents.test.ts`

**Interfaces:**
- Consumes: existing `apiPathFor(method, path)` / `MIGRATED` / `sameUnderV1`
- Produces: `apiPathFor("POST", "/api/legal/consents") === "/v1/legal/consents"`

- [ ] **Step 1: Write the failing test**

```typescript
import { describe, expect, it } from "vitest";
import { apiPathFor } from "@/lib/apiRoutes";

describe("apiPathFor legal consents", () => {
  it("maps POST /api/legal/consents to /v1/legal/consents", () => {
    expect(apiPathFor("POST", "/api/legal/consents")).toBe("/v1/legal/consents");
  });

  it("does not map GET /api/legal/consents (YAGNI until a UI needs it)", () => {
    expect(apiPathFor("GET", "/api/legal/consents")).toBeNull();
  });

  it("does not map PUT /api/legal/consents", () => {
    expect(apiPathFor("PUT", "/api/legal/consents")).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm exec vitest run tests/unit/apiRoutes.legalConsents.test.ts`

Expected: FAIL — `expected null to be '/v1/legal/consents'` (or equivalent)

- [ ] **Step 3: Write minimal implementation**

In `lib/apiRoutes.ts`, inside `MIGRATED` (after Onboarding / before GitHub block is fine; keep legal routes together if a DSAR GET map already exists from a sibling plan):

```typescript
  // Legal consent proof (KQ-00010) — API lives in kiki-api; UI uses the old /api path name
  { method: "POST", pattern: /^\/api\/legal\/consents$/, to: sameUnderV1 },
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm exec vitest run tests/unit/apiRoutes.legalConsents.test.ts`

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add lib/apiRoutes.ts tests/unit/apiRoutes.legalConsents.test.ts
git commit -m "$(cat <<'EOF'
feat(KQ-00010): map POST /api/legal/consents to kiki-api

EOF
)"
```

---

### Task 2: Pure consent payload mappers

**Files:**
- Create: `lib/legalConsents.ts`
- Create: `tests/unit/legalConsents.test.ts`
- Modify: `messages/en.json`, `messages/es.json`, `messages/tl.json` (proof string used by callers; mappers take the string as an argument)

**Interfaces:**
- Consumes: `PendingSignUpConsentRecord`, `CookieConsentPreferences`, `LEGAL_DOC_VERSIONS` from `@/lib/cookieConsent`
- Produces:
  - `export type LegalConsentItem = { consentType: "terms" | "privacy" | "marketing_email" | "cookies"; granted: boolean; documentVersion: string; checkboxText: string; source: "sign_up" | "cookie_banner" | "settings" | "oauth_onboarding"; }`
  - `export function pendingSignUpToConsentItems(record: PendingSignUpConsentRecord): LegalConsentItem[]`
  - `export function cookiePrefsToConsentItem(prefs: CookieConsentPreferences, checkboxText: string): LegalConsentItem`
  - `export const COOKIE_CONSENT_SYNCED_KEY = "kiki_cookie_consent_synced_v2"`
  - `export function readCookieConsentSyncedAt(storage?: StorageLike | null): string | null`
  - `export function writeCookieConsentSyncedAt(updatedAt: string, storage?: StorageLike | null): void`
  - `export function clearCookieConsentSyncedAt(storage?: StorageLike | null): void`

- [ ] **Step 1: Write the failing tests**

```typescript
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
import type { CookieConsentPreferences, PendingSignUpConsentRecord, StorageLike } from "@/lib/cookieConsent";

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
    checkboxText: "I agree to receive occasional product updates and marketing emails from KikiBoard",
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
    expect(items.find((i) => i.consentType === "marketing_email")?.granted).toBe(true);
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
    expect(storage.getItem(COOKIE_CONSENT_SYNCED_KEY)).toBe("2026-11-24T12:00:00.000Z");
    expect(readCookieConsentSyncedAt(storage)).toBe("2026-11-24T12:00:00.000Z");
    clearCookieConsentSyncedAt(storage);
    expect(readCookieConsentSyncedAt(storage)).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm exec vitest run tests/unit/legalConsents.test.ts`

Expected: FAIL — module `@/lib/legalConsents` not found (or exports missing)

- [ ] **Step 3: Write minimal implementation**

Create `lib/legalConsents.ts`:

```typescript
import {
  LEGAL_DOC_VERSIONS,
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
```

Add locale proof strings under `"cookie"` in all three message files:

English (`messages/en.json`):

```json
"consentProofText": "Cookie & storage preferences: necessary=always; functional={functional}; analytics=off; marketing=off"
```

Spanish (`messages/es.json`):

```json
"consentProofText": "Preferencias de cookies y almacenamiento: necesarias=siempre; funcionales={functional}; analítica=off; marketing=off"
```

Tagalog (`messages/tl.json`):

```json
"consentProofText": "Mga setting ng cookie at storage: necessary=always; functional={functional}; analytics=off; marketing=off"
```

Callers pass `functional: prefs.functional ? "on" : "off"` into `t("consentProofText", { functional: ... })`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm exec vitest run tests/unit/legalConsents.test.ts`

Expected: PASS

Also run: `pnpm i18n:check`

Expected: PASS (all three locales have `cookie.consentProofText`)

- [ ] **Step 5: Commit**

```bash
git add lib/legalConsents.ts tests/unit/legalConsents.test.ts messages/en.json messages/es.json messages/tl.json
git commit -m "$(cat <<'EOF'
feat(KQ-00010): add legal consent payload mappers and sync marker

EOF
)"
```

---

### Task 3: `recordLegalConsents`, signup flush, and cookie sync helpers

**Files:**
- Modify: `lib/legalConsents.ts`
- Modify: `tests/unit/legalConsents.test.ts`

**Interfaces:**
- Consumes: Task 2 mappers; `readPendingSignUpConsent` / `clearPendingSignUpConsent` / `readCookieConsent` from `@/lib/cookieConsent`
- Produces:
  - `export type RecordConsentsFetch = (path: string, init?: RequestInit) => Promise<Response>`
  - `export async function recordLegalConsents(fetchImpl: RecordConsentsFetch, consents: LegalConsentItem[]): Promise<{ ok: true; status: 201 } | { ok: false; status: number }>`
  - `export async function flushPendingSignUpConsent(opts: { fetchImpl: RecordConsentsFetch; sessionStorage?: StorageLike | null }): Promise<"flushed" | "empty" | "failed">`
  - `export async function syncCookieConsentIfNeeded(opts: { fetchImpl: RecordConsentsFetch; checkboxText: string; localStorage?: StorageLike | null }): Promise<"synced" | "skipped" | "failed">`

- [ ] **Step 1: Append failing tests to `tests/unit/legalConsents.test.ts`**

```typescript
import {
  // ...existing imports...
  flushPendingSignUpConsent,
  recordLegalConsents,
  syncCookieConsentIfNeeded,
} from "@/lib/legalConsents";
import {
  COOKIE_CONSENT_STORAGE_KEY,
  PENDING_SIGNUP_CONSENT_KEY,
  buildConsentPreferences,
  savePendingSignUpConsent,
} from "@/lib/cookieConsent";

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
    expect(await recordLegalConsents(unauthorized, [
      {
        consentType: "cookies",
        granted: false,
        documentVersion: "2026-11-24",
        checkboxText: "proof",
        source: "cookie_banner",
      },
    ])).toEqual({ ok: false, status: 401 });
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
```

Add at top of the test file if missing: `import { vi } from "vitest";`

- [ ] **Step 2: Run test to verify new cases fail**

Run: `pnpm exec vitest run tests/unit/legalConsents.test.ts`

Expected: FAIL — `recordLegalConsents` / flush / sync not exported

- [ ] **Step 3: Implement helpers in `lib/legalConsents.ts`**

Append:

```typescript
import {
  clearPendingSignUpConsent,
  readCookieConsent,
  readPendingSignUpConsent,
} from "@/lib/cookieConsent";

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

  const result = await recordLegalConsents(
    opts.fetchImpl,
    pendingSignUpToConsentItems(pending),
  );
  if (!result.ok) return "failed";
  clearPendingSignUpConsent(opts.sessionStorage);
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
```

Keep imports consolidated at the top of the file (merge with Task 2 imports; do not duplicate).

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm exec vitest run tests/unit/legalConsents.test.ts`

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add lib/legalConsents.ts tests/unit/legalConsents.test.ts
git commit -m "$(cat <<'EOF'
feat(KQ-00010): add record/flush/sync helpers for legal consents

EOF
)"
```

---

### Task 4: `ConsentFlush` client component + root mount

**Files:**
- Create: `components/ConsentFlush.tsx`
- Modify: `app/layout.tsx`
- Create: `tests/unit/consentFlush.test.ts` (logic covered via helpers; component test optional — prefer a thin mount smoke that mocks `useAuth` + helpers if the suite already mocks Clerk; otherwise rely on Task 3 unit coverage and skip a brittle component test)

**Interfaces:**
- Consumes: `useAuth` from `@clerk/nextjs`; `apiFetch` from `@/lib/apiClient`; `flushPendingSignUpConsent`, `syncCookieConsentIfNeeded` from `@/lib/legalConsents`; `useTranslations("cookie")` for proof text
- Produces: Side-effect-only component that returns `null`

- [ ] **Step 1: Implement `components/ConsentFlush.tsx`**

```tsx
"use client";

import { useEffect, useRef } from "react";
import { useAuth } from "@clerk/nextjs";
import { useTranslations } from "next-intl";
import { apiFetch } from "@/lib/apiClient";
import { readCookieConsent } from "@/lib/cookieConsent";
import {
  flushPendingSignUpConsent,
  syncCookieConsentIfNeeded,
} from "@/lib/legalConsents";

/**
 * After Clerk reports a signed-in session, flush any pending sign-up consent
 * proof from sessionStorage and sync unsynced cookie preferences once.
 * Failures leave local proof intact for a later retry.
 */
export function ConsentFlush() {
  const { isLoaded, isSignedIn } = useAuth();
  const t = useTranslations("cookie");
  const ranForSession = useRef(false);

  useEffect(() => {
    if (!isLoaded || !isSignedIn) {
      ranForSession.current = false;
      return;
    }
    if (ranForSession.current) return;
    ranForSession.current = true;

    let cancelled = false;

    (async () => {
      try {
        await flushPendingSignUpConsent({ fetchImpl: apiFetch });
      } catch {
        // Network / unexpected — keep pending payload for retry
      }
      if (cancelled) return;

      const prefs = readCookieConsent();
      const proof = t("consentProofText", {
        functional: prefs?.functional ? "on" : "off",
      });
      try {
        await syncCookieConsentIfNeeded({
          fetchImpl: apiFetch,
          checkboxText: proof,
        });
      } catch {
        // Keep unsynced marker absent so a later load retries
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isLoaded, isSignedIn, t]);

  return null;
}
```

- [ ] **Step 2: Mount in `app/layout.tsx`**

Import and place next to the existing banner inside `NextIntlClientProvider`:

```tsx
import { CookieBanner } from "@/components/CookieBanner";
import { ConsentFlush } from "@/components/ConsentFlush";
```

```tsx
            {children}
            <Toaster richColors closeButton position="bottom-right" />
            <ConsentFlush />
            <CookieBanner />
```

- [ ] **Step 3: Manual sanity (no automated browser required)**

Confirm TypeScript accepts the component:

Run: `pnpm exec tsc --noEmit -p tsconfig.json`  
(or the repo’s usual typecheck if different; if `tsc` is heavy, at least open the file and ensure imports resolve)

Expected: no errors in the new files.

- [ ] **Step 4: Commit**

```bash
git add components/ConsentFlush.tsx app/layout.tsx
git commit -m "$(cat <<'EOF'
feat(KQ-00010): flush pending signup consent on authenticated load

EOF
)"
```

---

### Task 5: Wire `CookieBanner` to POST consent changes

**Files:**
- Modify: `components/CookieBanner.tsx`
- Modify: `lib/cookieConsent.ts` only if `writeCookieConsent` should clear the synced marker (preferred: clear marker inside banner after local write so Task 3’s sync path re-posts)

**Interfaces:**
- Consumes: `apiFetch`, `cookiePrefsToConsentItem`, `clearCookieConsentSyncedAt`, `recordLegalConsents`, `writeCookieConsentSyncedAt`, `useTranslations("cookie")`
- Produces: Local write always; server POST when possible; synced marker updated only on `201`

- [ ] **Step 1: Update `persist` in `components/CookieBanner.tsx`**

Replace the existing `persist` function and add imports:

```tsx
import { apiFetch } from "@/lib/apiClient";
import {
  COOKIE_PREFERENCES_EVENT,
  buildConsentPreferences,
  clearOptionalFunctionalStorage,
  isGlobalPrivacyControlEnabled,
  readCookieConsent,
  writeCookieConsent,
} from "@/lib/cookieConsent";
import {
  clearCookieConsentSyncedAt,
  cookiePrefsToConsentItem,
  recordLegalConsents,
  writeCookieConsentSyncedAt,
} from "@/lib/legalConsents";
```

```tsx
  const persist = (choice: Parameters<typeof buildConsentPreferences>[0]) => {
    const prefs = buildConsentPreferences(choice, gpcDetected);
    writeCookieConsent(prefs);
    // Force a future ConsentFlush retry if this POST fails or the user is anonymous.
    clearCookieConsentSyncedAt();
    if (!prefs.functional) {
      clearOptionalFunctionalStorage();
    }
    setFunctionalEnabled(prefs.functional);
    setBannerVisible(false);
    setCustomizeOpen(false);

    const checkboxText = t("consentProofText", {
      functional: prefs.functional ? "on" : "off",
    });
    void recordLegalConsents(apiFetch, [
      cookiePrefsToConsentItem(prefs, checkboxText),
    ])
      .then((result) => {
        if (result.ok) writeCookieConsentSyncedAt(prefs.updatedAt);
      })
      .catch(() => {
        // Local consent already saved; ConsentFlush retries after sign-in.
      });
  };
```

Also update the GPC auto-reject path in the first `useEffect` so server proof is attempted when a session already exists:

After `writeCookieConsent(prefs)` / `clearOptionalFunctionalStorage()` in the GPC branch, add the same clear-marker + fire-and-forget POST pattern (extract a tiny local helper inside the component if duplication is noisy):

```tsx
        const prefs = buildConsentPreferences({ mode: "reject_non_essential" }, true);
        writeCookieConsent(prefs);
        clearCookieConsentSyncedAt();
        clearOptionalFunctionalStorage();
        setFunctionalEnabled(false);
        setBannerVisible(false);
        const checkboxText = t("consentProofText", { functional: "off" });
        void recordLegalConsents(apiFetch, [
          cookiePrefsToConsentItem(prefs, checkboxText),
        ])
          .then((result) => {
            if (result.ok) writeCookieConsentSyncedAt(prefs.updatedAt);
          })
          .catch(() => {});
```

Note: `t` is stable enough for this effect; if the linter complains about missing deps, wrap the POST in a nested function called from both places, or disable the line with a one-line comment matching nearby patterns — do **not** expand scope into a preferences refactor.

- [ ] **Step 2: Extend unit coverage for marker clearing on write path (optional but preferred)**

If you want a pure test without mounting the banner, add to `tests/unit/legalConsents.test.ts` (already covered) and rely on code review for the banner wiring. No new i18n keys beyond Task 2.

- [ ] **Step 3: Run focused tests + locale check**

Run:

```bash
pnpm exec vitest run tests/unit/legalConsents.test.ts tests/unit/apiRoutes.legalConsents.test.ts tests/unit/cookieConsent.test.ts
pnpm i18n:check
```

Expected: all PASS

- [ ] **Step 4: Commit**

```bash
git add components/CookieBanner.tsx
git commit -m "$(cat <<'EOF'
feat(KQ-00010): post cookie banner consent changes to legal consents API

EOF
)"
```

---

### Task 6: Docs checklist + verification sweep

**Files:**
- Modify: `docs/legal-compliance.md`

**Interfaces:**
- Consumes: none
- Produces: Accurate Ticket 3 status reflecting frontend wiring + auth-required API note

- [ ] **Step 1: Update `docs/legal-compliance.md`**

In §5 API contract / frontend wiring bullet, replace the “once Ticket 3 ships” / unchecked Ticket 3 language with:

```markdown
- Frontend wiring (`management-tool-v2`, KQ-00010): `ConsentFlush` on authenticated load reads `sessionStorage` key `kiki_pending_signup_consent`, `POST`s via `/api/legal/consents` → `/v1/legal/consents`, and clears the key only on `201`. `CookieBanner` records each preference change the same way; anonymous visits keep local consent and sync after sign-in because the shipped API requires an authenticated user row.
```

In §9 “In Docs but NOT Yet in Code”, mark the LegalConsentLog / Ticket 3 item done (or move it to Compliant) and note the anonymous-POST limitation if still relevant:

```markdown
- [x] **Server-side `LegalConsentLog` persistence (`Ticket 3`):** `kiki-api` model/trigger + `POST /v1/legal/consents` (KQ-00012); frontend flush + cookie-banner POST (KQ-00010). Anonymous cookie choices sync after authentication (API returns 401 without a user row).
```

Remove or rewrite the Urgent Fix bullet that still says “Ship Ticket 3 …” so it no longer claims the flush is missing.

- [ ] **Step 2: Full verification**

```bash
pnpm exec vitest run tests/unit/legalConsents.test.ts tests/unit/apiRoutes.legalConsents.test.ts tests/unit/cookieConsent.test.ts
pnpm i18n:check
pnpm lint
```

Expected: PASS (fix any lint issues introduced by this branch only)

- [ ] **Step 3: Commit**

```bash
git add docs/legal-compliance.md
git commit -m "$(cat <<'EOF'
docs(KQ-00010): mark consent flush frontend wiring complete

EOF
)"
```

- [ ] **Step 4: Push and open PR**

```bash
git push -u origin HEAD
```

Open a PR against `dev` with title/body roughly:

**Title:** `feat(KQ-00010): flush signup + cookie consent to /v1/legal/consents`

**Body:**

```markdown
## Summary
- Maps `POST /api/legal/consents` → shipped `kiki-api` route
- Flushes `kiki_pending_signup_consent` on first authenticated load (`ConsentFlush`)
- Records cookie-banner preference changes; queues sync until signed in (API is auth-required)
- Clears pending signup storage only on HTTP 201; de-dupes cookie posts via synced `updatedAt` marker

## Test plan
- [ ] `pnpm exec vitest run tests/unit/legalConsents.test.ts tests/unit/apiRoutes.legalConsents.test.ts`
- [ ] `pnpm i18n:check`
- [ ] Manual: complete sign-up gate → land in dashboard → confirm pending key cleared and API receives 3 consent rows
- [ ] Manual: change cookie prefs while signed in → one `cookies` row with `source=cookie_banner`
- [ ] Manual: set cookie prefs while signed out → sign in → one sync POST, no spam on reload
```

---

## Self-review

1. **Spec coverage:** Signup flush, cookie-banner POST, apiRoutes map, tests, i18n proof string, docs — each has a task. API/DB already shipped — excluded. Anonymous API gap documented as open question + implemented queue-until-auth.
2. **Placeholders:** None; helpers and component code are complete.
3. **Type consistency:** `LegalConsentItem`, `recordLegalConsents`, `flushPendingSignUpConsent`, `syncCookieConsentIfNeeded`, `COOKIE_CONSENT_SYNCED_KEY` used consistently across Tasks 2–5.
)
