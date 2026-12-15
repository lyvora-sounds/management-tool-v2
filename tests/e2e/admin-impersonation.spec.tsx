import { expect, test } from "@playwright/experimental-ct-react";
import {
  AdminBookmarkStory,
  BoardImpersonationBannerStory,
  BoardImpersonationSettingsStory,
  BoardSessionUserStory,
  ExpiringBoardSessionStory,
  GlobalSearchStory,
  ImpersonationAuditStory,
  ScopedBoardFrameStory,
} from "./stories";

const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "*",
  "access-control-allow-methods": "GET,POST,OPTIONS",
};

function fulfill(route: { request: () => { method: () => string }; fulfill: (opts: object) => Promise<void> }, body: unknown) {
  if (route.request().method() === "OPTIONS") {
    return route.fulfill({ status: 204, headers: cors });
  }
  return route.fulfill({ json: body, headers: cors });
}

test("Cmd/Ctrl+K shows Admin only for an admin who is not impersonating", async ({ mount, page }) => {
  await page.route("https://api.test/v1/admin/me", (route) => fulfill(route, { isPlatformAdmin: false }));
  await page.route("https://api.test/v1/board-impersonation/boards", (route) =>
    fulfill(route, { isBoardAdmin: true, boardsTruncated: false, boards: [] }),
  );
  await page.route("https://api.test/v1/search**", (route) => fulfill(route, { boards: [], tasks: [] }));

  await mount(<GlobalSearchStory />);
  await page.getByRole("button", { name: /Search/ }).click();
  await expect(page.getByTestId("command-admin")).toHaveText("Admin");
  await page.getByPlaceholder("Search organizations, boards and tickets...").press("Enter");
  await expect
    .poll(() => page.getByRole("button", { name: /Search/ }).evaluate(() => (window as Window & { __nav?: string }).__nav))
    .toBe("/dashboard/settings?tab=admin");
});

test("Cmd/Ctrl+K hides Admin while a platform impersonation session is active", async ({ mount, page }) => {
  await mount(<GlobalSearchStory actor="user_admin" />);
  await page.getByRole("button", { name: /Search/ }).click();
  await expect(page.getByTestId("command-admin")).toHaveCount(0);
});

test("the board banner exits without signing out and sends the header", async ({ mount, page }) => {
  let header: string | undefined;
  await page.route("https://api.test/v1/board-impersonation/end", async (route) => {
    if (route.request().method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers: cors });
      return;
    }
    header = route.request().headers()["x-kiki-board-impersonation"];
    await route.fulfill({ json: { ok: true }, headers: cors });
  });
  await mount(<BoardImpersonationBannerStory />);
  const banner = page.getByTestId("impersonation-banner");
  await expect(banner).toContainText("Roadmap");
  await expect(banner).toContainText("Bob");
  await page.getByTestId("impersonation-exit").click();
  const root = page.getByTestId("banner-root");
  await expect.poll(() => root.evaluate(() => (window as Window & { __nav?: string }).__nav)).toBe("/dashboard");
  expect(header).toBe("secret-token");
  expect(await root.evaluate(() => sessionStorage.getItem("kiki.boardImpersonation"))).toBeNull();
});

test("the audit log renders rows from the board audit route", async ({ mount, page }) => {
  await page.route("https://api.test/v1/boards/board_1/impersonation/audit**", (route) => {
    const url = new URL(route.request().url());
    expect(url.searchParams.get("limit")).toBe("100");
    return fulfill(route, {
      boardId: "board_1",
      auditLogs: [
        {
          id: "log_1",
          boardId: "board_1",
          organizationId: "org_1",
          actorId: "user_1",
          actorEmail: "ada@example.com",
          ipAddress: "203.0.113.8",
          userAgent: "ua",
          action: "IMPERSONATION_STARTED",
          entityType: "USER",
          entityId: "user_2",
          beforeState: null,
          afterState: { mode: "board", targetEmail: "bob@example.com" },
          createdAt: "2026-12-11T15:00:00.000Z",
        },
      ],
    });
  });
  await mount(<ImpersonationAuditStory />);
  const row = page.getByTestId("board-impersonation-audit-row");
  await expect(row).toContainText("IMPERSONATION_STARTED");
  await expect(row).toContainText("ada@example.com");
  await expect(row).toContainText("bob@example.com");
  await expect(row).toContainText("board");
});

test("starting board impersonation stores the token and does not send the header", async ({ mount, page }) => {
  const boards = {
    isBoardAdmin: true,
    boardsTruncated: false,
    boards: [
      {
        boardId: "board_1",
        title: "Roadmap",
        organizationId: "org_1",
        organizationName: "Acme",
        role: "admin",
        membersTruncated: false,
        members: [{ id: "user_2", email: "bob@example.com", name: "Bob", role: "member" }],
      },
    ],
  };
  await page.route("https://api.test/v1/board-impersonation/boards", (route) => fulfill(route, boards));
  await page.route("https://api.test/v1/boards/board_1/impersonation/audit**", (route) =>
    fulfill(route, { boardId: "board_1", auditLogs: [] }),
  );
  let startHeader: string | undefined;
  let startBody: { targetUserId?: string; boardId?: string } | null = null;
  await page.route("https://api.test/v1/board-impersonation", async (route) => {
    if (route.request().method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers: cors });
      return;
    }
    startHeader = route.request().headers()["x-kiki-board-impersonation"];
    startBody = route.request().postDataJSON() as { targetUserId?: string; boardId?: string };
    await route.fulfill({
      json: {
        sessionToken: "minted-token",
        header: "X-Kiki-Board-Impersonation",
        expiresAt: "2099-01-01T00:00:00.000Z",
        expiresInSeconds: 1800,
        board: { id: "board_1", title: "Roadmap", organizationId: "org_1" },
        target: { id: "user_2", email: "bob@example.com", name: "Bob" },
      },
      headers: cors,
    });
  });

  await mount(<BoardImpersonationSettingsStory />);
  await page.getByRole("combobox", { name: "Board" }).click();
  await page.getByRole("option", { name: "Roadmap · Acme" }).click();
  await page.getByRole("combobox", { name: "Member" }).click();
  await page.getByRole("option", { name: "Bob (Member)" }).click();
  await expect(page.getByTestId("board-impersonation-audit-empty")).toBeVisible();
  await page.getByTestId("board-impersonation-start").click();
  await expect.poll(() => startBody).toEqual({ targetUserId: "user_2", boardId: "board_1" });
  expect(startHeader).toBeUndefined();
  await expect(page.getByText("Viewing Roadmap as Bob")).toBeVisible();
  const stored = await page
    .getByTestId("board-impersonation")
    .evaluate(() => sessionStorage.getItem("kiki.boardImpersonation"));
  expect(stored).toContain("minted-token");
  expect(await page.getByTestId("board-impersonation").evaluate(() => localStorage.getItem("kiki.boardImpersonation"))).toBeNull();
});

const view = {
  board: {
    id: "board_1",
    title: "Roadmap",
    links: [],
    memberCanAssign: false,
    key: "RM",
    nextTicketNumber: 1,
  },
  people: [],
  lists: [],
  isOwner: false,
  canManage: false,
  canEdit: false,
  role: "viewer",
  tourSeen: true,
};

test("the impersonated board view shows an error with retry, then polls with the header", async ({ mount, page }) => {
  await page.clock.install();
  let calls = 0;
  await page.route("https://api.test/v1/boards/board_1/view**", async (route) => {
    if (route.request().method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers: cors });
      return;
    }
    calls += 1;
    expect(route.request().headers()["x-kiki-board-impersonation"]).toBe("secret-token");
    if (calls === 1) {
      await route.fulfill({ status: 500, json: { message: "unavailable" }, headers: cors });
      return;
    }
    await route.fulfill({ json: view, headers: cors });
  });
  await mount(<ScopedBoardFrameStory />);
  await expect(page.getByTestId("board-impersonation-error")).toBeVisible();
  await page.getByTestId("board-impersonation-retry").click();
  await expect(page.getByRole("heading", { name: "Roadmap" })).toBeVisible();
  const afterRetry = calls;
  await page.clock.fastForward(25_000);
  await expect.poll(() => calls).toBeGreaterThan(afterRetry);
});

test("an expired board session is cleared and the admin returns to the dashboard", async ({ mount, page }) => {
  await page.clock.install({ time: new Date("2026-12-11T12:00:00.000Z") });
  await mount(<ExpiringBoardSessionStory />);
  await page.clock.fastForward(16_000);
  await expect(page.getByText("The board session ended. You are back to your own view.")).toBeVisible();
  const root = page.getByTestId("runtime-root");
  await expect.poll(() => root.evaluate(() => (window as Window & { __nav?: string }).__nav)).toBe("/dashboard");
  expect(await root.evaluate(() => sessionStorage.getItem("kiki.boardImpersonation"))).toBeNull();
});

test("changing the signed-in Clerk user clears the board session", async ({ mount, page }) => {
  await mount(<BoardSessionUserStory />);
  await expect
    .poll(() => page.getByTestId("user-root").evaluate(() => sessionStorage.getItem("kiki.boardImpersonation")))
    .toContain("secret-token");
  await page.getByRole("button", { name: "Switch user" }).click();
  await expect
    .poll(() => page.getByTestId("user-root").evaluate(() => sessionStorage.getItem("kiki.boardImpersonation")))
    .toBeNull();
});

test("an active board session makes /dashboard/admin render not found", async ({ mount, page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await mount(<AdminBookmarkStory />);
  await expect.poll(() => errors.join("\n")).toContain("NEXT_NOT_FOUND");
});
