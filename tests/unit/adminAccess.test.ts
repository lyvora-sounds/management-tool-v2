import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ADMIN_SETTINGS_HREF,
  adminCommandMatches,
  adminPageDecision,
  canShowAdminTab,
  resolveSettingsTab,
  visibleSettingsTabs,
} from "@/lib/adminAccess";

describe("Settings → Admin visibility", () => {
  it("shows the tab for a board admin or a platform admin who is not impersonating", () => {
    expect(
      canShowAdminTab({
        isPlatformAdmin: false,
        isBoardAdmin: true,
        isPlatformImpersonating: false,
        isBoardImpersonating: false,
      }),
    ).toBe(true);
    expect(
      canShowAdminTab({
        isPlatformAdmin: true,
        isBoardAdmin: false,
        isPlatformImpersonating: false,
        isBoardImpersonating: false,
      }),
    ).toBe(true);
  });

  it("hides the tab while either impersonation is active, and for everyone else", () => {
    expect(
      canShowAdminTab({
        isPlatformAdmin: true,
        isBoardAdmin: true,
        isPlatformImpersonating: true,
        isBoardImpersonating: false,
      }),
    ).toBe(false);
    expect(
      canShowAdminTab({
        isPlatformAdmin: true,
        isBoardAdmin: true,
        isPlatformImpersonating: false,
        isBoardImpersonating: true,
      }),
    ).toBe(false);
    expect(
      canShowAdminTab({
        isPlatformAdmin: false,
        isBoardAdmin: false,
        isPlatformImpersonating: false,
        isBoardImpersonating: false,
      }),
    ).toBe(false);
  });

  it("adds the Admin tab only when it should show, and falls back when access is denied", () => {
    expect(visibleSettingsTabs(false)).not.toContain("admin");
    expect(visibleSettingsTabs(true).at(-1)).toBe("admin");
    expect(resolveSettingsTab("admin", { showAdmin: true, accessLoaded: true })).toBe("admin");
    expect(resolveSettingsTab("admin", { showAdmin: false, accessLoaded: true })).toBe("account");
    // AI and MCP became one tab: old links, guides and bookmarks still land there.
    expect(resolveSettingsTab("ai", { showAdmin: false, accessLoaded: true })).toBe("kiki");
    expect(resolveSettingsTab("mcp", { showAdmin: false, accessLoaded: true })).toBe("kiki");
    expect(resolveSettingsTab("kiki", { showAdmin: false, accessLoaded: true })).toBe("kiki");
    expect(resolveSettingsTab("admin", { showAdmin: false, accessLoaded: false })).toBe("admin");
    expect(resolveSettingsTab("appearance", { showAdmin: false, accessLoaded: true })).toBe("appearance");
    expect(resolveSettingsTab(null, { showAdmin: true, accessLoaded: true })).toBe("account");
  });

  it("matches the command palette query", () => {
    expect(adminCommandMatches("", "Admin")).toBe(true);
    expect(adminCommandMatches("admin", "Admin")).toBe(true);
    expect(adminCommandMatches("impersonation", "Admin")).toBe(true);
    expect(adminCommandMatches("roadmap", "Admin")).toBe(false);
  });
});

describe("/dashboard/admin decision", () => {
  it("redirects eligible admins and 404s everyone else, including a Clerk actor session", () => {
    expect(
      adminPageDecision({ isPlatformAdmin: true, isBoardAdmin: false, isPlatformImpersonating: false }),
    ).toBe("redirect");
    expect(
      adminPageDecision({ isPlatformAdmin: false, isBoardAdmin: true, isPlatformImpersonating: false }),
    ).toBe("redirect");
    expect(
      adminPageDecision({ isPlatformAdmin: true, isBoardAdmin: true, isPlatformImpersonating: true }),
    ).toBe("not-found");
    expect(
      adminPageDecision({ isPlatformAdmin: false, isBoardAdmin: false, isPlatformImpersonating: false }),
    ).toBe("not-found");
    expect(ADMIN_SETTINGS_HREF).toBe("/dashboard/settings?tab=admin");
  });

  it("keeps Admin out of the main sidebar and redirects the old page", () => {
    const root = process.cwd();
    const sidebar = readFileSync(
      join(root, "app/(routes)/(dashboard)/dashboard/components/SidebarRoutes/SidebarRoutes.tsx"),
      "utf8",
    );
    const page = readFileSync(join(root, "app/(routes)/(dashboard)/dashboard/admin/page.tsx"), "utf8");
    const bookmark = readFileSync(join(root, "app/(routes)/(dashboard)/dashboard/admin/AdminBookmark.tsx"), "utf8");
    const runtime = readFileSync(
      join(root, "components/Shared/BoardImpersonationRuntime/BoardImpersonationRuntime.tsx"),
      "utf8",
    );
    expect(sidebar).not.toContain("/dashboard/admin");
    expect(sidebar).not.toContain('t("admin")');
    expect(sidebar).toContain('data-admin-nav="hidden"');
    expect(page).toContain("notFound()");
    expect(page).toContain("adminPageDecision");
    expect(page).toContain("<AdminBookmark");
    expect(page).not.toContain("redirect(ADMIN_SETTINGS_HREF)");
    expect(bookmark).toContain("notFound()");
    expect(bookmark).toContain("useBoardImpersonation");
    expect(runtime).toContain('pathname === "/dashboard/admin"');
    expect(runtime).toContain("user?.id");
  });
});
