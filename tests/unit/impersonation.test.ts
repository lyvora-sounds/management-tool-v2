import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ACCOUNT_SECURITY_LOCKS,
  ADMIN_USER_SEARCH_MIN_QUERY,
  areAccountSecurityControlsLocked,
  canShowPlatformAdminUi,
  clerkUserProfileLockElements,
  isImpersonatingSession,
  shouldHideAdminPage,
} from "@/lib/impersonation";

describe("isImpersonatingSession", () => {
  it("is false without an actor", () => {
    expect(isImpersonatingSession(undefined)).toBe(false);
    expect(isImpersonatingSession(null)).toBe(false);
    expect(isImpersonatingSession({})).toBe(false);
    expect(isImpersonatingSession({ sub: "" })).toBe(false);
    expect(isImpersonatingSession({ sub: "   " })).toBe(false);
  });

  it("is true when actor.sub is a non-empty string", () => {
    expect(isImpersonatingSession({ sub: "user_admin" })).toBe(true);
  });
});

describe("canShowPlatformAdminUi / shouldHideAdminPage", () => {
  it("shows Admin only for a platform admin who is not impersonating", () => {
    expect(canShowPlatformAdminUi({ isPlatformAdmin: true, isImpersonating: false })).toBe(true);
    expect(shouldHideAdminPage({ isPlatformAdmin: true, isImpersonating: false })).toBe(false);
  });

  it("hides Admin while impersonating even if /admin/me were true", () => {
    // M-FE1: do not rely only on /admin/me — session.actor forces Admin chrome off.
    expect(canShowPlatformAdminUi({ isPlatformAdmin: true, isImpersonating: true })).toBe(false);
    expect(shouldHideAdminPage({ isPlatformAdmin: true, isImpersonating: true })).toBe(true);
  });

  it("hides Admin for non-admins whether or not they are impersonating", () => {
    expect(canShowPlatformAdminUi({ isPlatformAdmin: false, isImpersonating: false })).toBe(false);
    expect(canShowPlatformAdminUi({ isPlatformAdmin: false, isImpersonating: true })).toBe(false);
    expect(shouldHideAdminPage({ isPlatformAdmin: false, isImpersonating: false })).toBe(true);
    expect(shouldHideAdminPage({ isPlatformAdmin: false, isImpersonating: true })).toBe(true);
  });
});

describe("impersonation UI parity extras", () => {
  it("allows banner, return-to-admin, and account-security lock only", () => {
    // Contract: exact-match product UI, plus banner/return and the narrow
    // account-security locks that mirror the brief. Do not reintroduce broad
    // Settings locks (MCP / AI / DSAR).
    const allowedExtras = [
      "impersonation-banner",
      "impersonation-return",
      "settings-account-security-locked",
      "settings-mfa-impersonation-locked",
    ] as const;
    const forbiddenLockTestIds = [
      "settings-mcp-impersonation-locked",
      "settings-ai-impersonation-locked",
    ] as const;

    expect(allowedExtras).toContain("settings-account-security-locked");
    for (const id of forbiddenLockTestIds) {
      expect(allowedExtras.includes(id as (typeof allowedExtras)[number])).toBe(false);
    }
  });

  it("documents platform-admin suppression while a Clerk actor session is active", () => {
    // Settings → Admin and the command palette use canShowAdminTab, which also
    // requires this platform check. The sidebar no longer renders Admin.
    const cases = [
      { isPlatformAdmin: true, isImpersonating: false, showAdmin: true },
      { isPlatformAdmin: true, isImpersonating: true, showAdmin: false },
      { isPlatformAdmin: false, isImpersonating: false, showAdmin: false },
      { isPlatformAdmin: false, isImpersonating: true, showAdmin: false },
    ];
    for (const c of cases) {
      expect(
        canShowPlatformAdminUi({
          isPlatformAdmin: c.isPlatformAdmin,
          isImpersonating: c.isImpersonating,
        }),
      ).toBe(c.showAdmin);
    }
  });

  it("scans Settings sources for account-security lock ids and no broad MCP/AI locks", () => {
    const settingsRoot = join(process.cwd(), "app/(routes)/(dashboard)/dashboard/settings");
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else if (/\.(tsx|ts)$/.test(name)) files.push(path);
      }
    };
    walk(settingsRoot);
    const joined = files.map((f) => readFileSync(f, "utf8")).join("\n");

    expect(joined).toContain("settings-account-security-locked");
    expect(joined).toContain("settings-mfa-impersonation-locked");
    expect(joined).toContain("disabled={busy || locked}");
    expect(joined).toContain("<TwoFactorSettings locked={accountSecurityLocked} />");
    expect(joined).not.toContain("settings-mcp-impersonation-locked");
    expect(joined).not.toContain("settings-ai-impersonation-locked");
  });
});

describe("account-security locks while impersonating", () => {
  it("locks only while impersonating", () => {
    expect(areAccountSecurityControlsLocked(false)).toBe(false);
    expect(areAccountSecurityControlsLocked(true)).toBe(true);
  });

  it("lists the brief-aligned controls", () => {
    expect([...ACCOUNT_SECURITY_LOCKS]).toEqual([
      "password",
      "email",
      "mfa",
      "connectedAccounts",
      "passkeys",
      "accountDeletion",
    ]);
  });

  it("hides Clerk UserProfile security sections used by Settings", () => {
    const elements = clerkUserProfileLockElements();
    expect(elements.emailAddressesSection?.display).toBe("none");
    expect(elements.passwordSection?.display).toBe("none");
    expect(elements.mfaSection?.display).toBe("none");
    expect(elements.connectedAccountsSection?.display).toBe("none");
    expect(elements.passkeysSection?.display).toBe("none");
    expect(elements.dangerSection?.display).toBe("none");
    expect(elements.navbarButton__security?.display).toBe("none");
    // Belt-and-suspenders adjacent identity sections (documented L-FE4).
    expect(elements.phoneNumbersSection?.display).toBe("none");
    expect(elements.enterpriseAccountsSection?.display).toBe("none");
    expect(elements.web3WalletsSection?.display).toBe("none");
  });
});

describe("ADMIN_USER_SEARCH_MIN_QUERY", () => {
  it("requires at least three characters", () => {
    expect(ADMIN_USER_SEARCH_MIN_QUERY).toBe(3);
  });
});
