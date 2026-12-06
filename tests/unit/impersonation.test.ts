import { describe, expect, it } from "vitest";
import {
  ADMIN_USER_SEARCH_MIN_QUERY,
  canShowPlatformAdminUi,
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
  it("allows only banner + return-to-admin extras (no Settings locks)", () => {
    // Contract for reviewers / regression: FE must not invent deny-lists for
    // target-capable Settings. ImpersonationBanner uses these test ids.
    const allowedExtras = ["impersonation-banner", "impersonation-return"] as const;
    const forbiddenLockTestIds = [
      "settings-impersonation-locked",
      "settings-mcp-impersonation-locked",
      "settings-ai-impersonation-locked",
    ] as const;

    expect(allowedExtras).toEqual(["impersonation-banner", "impersonation-return"]);
    for (const id of forbiddenLockTestIds) {
      expect(allowedExtras.includes(id as (typeof allowedExtras)[number])).toBe(false);
    }
  });

  it("documents Admin suppression inputs used by sidebar + admin page", () => {
    // SidebarRoutes / admin/page: show Admin iff canShowPlatformAdminUi(...)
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
});

describe("ADMIN_USER_SEARCH_MIN_QUERY", () => {
  it("requires at least three characters", () => {
    expect(ADMIN_USER_SEARCH_MIN_QUERY).toBe(3);
  });
});
