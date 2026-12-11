#!/usr/bin/env node
/**
 * Older Clerk capture for the platform-admin page. The help guide now documents
 * board-admin impersonation on Settings → Admin. Fresh images are produced by
 * `scripts/capture-board-impersonation-help.mjs` (no Clerk). This script still
 * needs a signed-in allowlisted admin and is not the default capture.
 * Prerequisites: `pnpm dev` on :3000 pointed at mock API :4010, and `node scripts/mock-admin-api.mjs`.
 */
import { chromium } from "@playwright/test";
import { readFileSync, mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = resolve(root, "public/help");
mkdirSync(outDir, { recursive: true });

function envLocal() {
  const raw = readFileSync(resolve(root, ".env.local"), "utf8");
  const out = {};
  for (const line of raw.split("\n")) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) out[m[1]] = m[2];
  }
  return out;
}

async function clerkJson(sk, path, init) {
  const res = await fetch(`https://api.clerk.com${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${sk}`,
      "Content-Type": "application/json",
      ...(init?.headers || {}),
    },
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new Error(`Clerk ${path} ${res.status}: ${text.slice(0, 200)}`);
  return data;
}

async function mark(page, items) {
  await page.evaluate((marks) => {
    document.querySelectorAll("[data-help-mark]").forEach((n) => n.remove());
    const style = document.createElement("style");
    style.setAttribute("data-help-mark", "1");
    style.textContent = `
      [data-help-ring]{outline:3px solid #f97316;outline-offset:3px;border-radius:8px;position:relative;z-index:50}
      .help-mark-badge{position:absolute;z-index:60;width:28px;height:28px;border-radius:9999px;background:#f97316;color:#fff;
        font:700 14px/28px system-ui,sans-serif;text-align:center;box-shadow:0 2px 8px rgba(0,0,0,.25)}
      .help-mark-label{position:absolute;z-index:60;background:#0f172a;color:#fff;font:600 12px/1.2 system-ui,sans-serif;
        padding:6px 8px;border-radius:6px;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,.25)}
    `;
    document.head.appendChild(style);
    for (const m of marks) {
      const el = document.querySelector(m.q);
      if (!el) continue;
      el.setAttribute("data-help-ring", "1");
      const r = el.getBoundingClientRect();
      const badge = document.createElement("div");
      badge.className = "help-mark-badge";
      badge.setAttribute("data-help-mark", "1");
      badge.textContent = String(m.n ?? 1);
      badge.style.left = `${window.scrollX + r.left - 10}px`;
      badge.style.top = `${window.scrollY + r.top - 10}px`;
      document.body.appendChild(badge);
      if (m.label) {
        const lab = document.createElement("div");
        lab.className = "help-mark-label";
        lab.setAttribute("data-help-mark", "1");
        lab.textContent = m.label;
        const dir = m.dir || "right";
        if (dir === "right") {
          lab.style.left = `${window.scrollX + r.right + 12}px`;
          lab.style.top = `${window.scrollY + r.top}px`;
        } else if (dir === "left") {
          lab.style.left = `${window.scrollX + r.left - 12}px`;
          lab.style.top = `${window.scrollY + r.top}px`;
          lab.style.transform = "translateX(-100%)";
        } else {
          lab.style.left = `${window.scrollX + r.left}px`;
          lab.style.top = `${window.scrollY + r.bottom + 10}px`;
        }
        document.body.appendChild(lab);
      }
    }
  }, items);
}

async function dismissChrome(page) {
  const accept = page.getByRole("button", { name: /Accept all/i });
  if (await accept.isVisible().catch(() => false)) {
    await accept.click().catch(() => undefined);
    await page.waitForTimeout(400);
  }
  // Hide Next.js issues badge / tooling overlays / Clerk actor eye if present
  await page.evaluate(() => {
    document
      .querySelectorAll(
        "nextjs-portal, [data-nextjs-toast], [data-next-badge-root], .cl-internal-b3fm6y, [class*='cl-impersonation'], [aria-label*='Impersonat']",
      )
      .forEach((n) => n.remove());
    // Clerk sometimes mounts a floating eye FAB for actor sessions — hide fixed red circles.
    document.querySelectorAll("button, a, div").forEach((el) => {
      const style = window.getComputedStyle(el);
      if (style.position !== "fixed" && style.position !== "sticky") return;
      const r = el.getBoundingClientRect();
      if (r.width > 64 || r.height > 64 || r.width < 28) return;
      if (r.right < window.innerWidth - 120 || r.top > 120) return;
      const bg = style.backgroundColor || "";
      if (/rgb\(\s*2?[0-5]?\d/.test(bg) && /eye|impersonat/i.test(el.outerHTML + (el.getAttribute("aria-label") || ""))) {
        el.remove();
      }
    });
  });
}

async function anon(page) {
  await page.evaluate(() => {
    document.querySelectorAll("[data-testid='impersonation-banner'] span").forEach((n) => {
      if ((n.textContent || "").toLowerCase().includes("impersonat")) {
        n.textContent = "Impersonating teammate@acme.test";
      }
    });
    document.querySelectorAll("aside, [data-sidebar]").forEach((root) => {
      root.querySelectorAll("p, span, div").forEach((el) => {
        const t = el.textContent || "";
        if (t.includes("@") && el.children.length === 0) el.textContent = "maya@acme.test";
        if (/daniel|alvarez|mario|gabriel/i.test(t) && el.children.length === 0) el.textContent = "Maya Rivera";
      });
    });
  });
}

async function shot(page, name) {
  const path = resolve(outDir, `${name}.jpg`);
  await page.setViewportSize({ width: 1120, height: 700 });
  await page.screenshot({ path, type: "jpeg", quality: 84 });
  console.log("wrote", path);
}

async function signInTicket(page, ticket) {
  await page.goto("http://localhost:3000/sign-in", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1500);
  await page.evaluate(async (ticket) => {
    for (let i = 0; i < 60; i++) {
      if (window.Clerk?.loaded) break;
      await new Promise((r) => setTimeout(r, 200));
    }
    const signIn = await window.Clerk.client.signIn.create({ strategy: "ticket", ticket });
    await window.Clerk.setActive({ session: signIn.createdSessionId });
    for (let i = 0; i < 40; i++) {
      if (window.Clerk?.session) break;
      await new Promise((r) => setTimeout(r, 200));
    }
  }, ticket);
  // Let Clerk persist __session cookie before RSC navigations.
  await page.waitForTimeout(1500);
}

async function main() {
  const env = envLocal();
  const sk = env.CLERK_SECRET_KEY;
  if (!sk) throw new Error("CLERK_SECRET_KEY missing");

  const adminId = "user_3IBSwk7LuhVMsPStHjptGj1D1xP";
  const targetId = "user_3BOGXEDMSTYvZQMCTvXug5F4HmD";

  const sit = await clerkJson(sk, "/v1/sign_in_tokens", {
    method: "POST",
    body: JSON.stringify({ user_id: adminId }),
  });

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1120, height: 700 } });
  const page = await context.newPage();

  console.log("Sign in as admin…");
  await signInTicket(page, sit.token);
  await page.goto("http://localhost:3000/dashboard/admin", { waitUntil: "domcontentloaded" });
  await page.waitForSelector("[data-testid='admin-impersonation']", { timeout: 30000 });
  await dismissChrome(page);
  await anon(page);

  await page.getByTestId("admin-user-search").fill("tea");
  await page.getByTestId("admin-user-search-submit").click();
  await page.waitForSelector("[data-testid='admin-user-results']", { timeout: 15000 });
  await anon(page);

  await mark(page, [
    { q: "[data-testid='admin-user-search']", n: 1, label: "Search", dir: "bottom" },
    { q: "[data-testid='admin-user-search-submit']", n: 2, label: "Search", dir: "left" },
  ]);
  await shot(page, "admin-find-user");

  await mark(page, [
    { q: "[data-testid='admin-user-results'] button", n: 1, label: "Impersonate", dir: "left" },
  ]);
  await shot(page, "admin-start-impersonation");

  console.log("Creating actor token for banner…");
  const actor = await clerkJson(sk, "/v1/actor_tokens", {
    method: "POST",
    body: JSON.stringify({
      user_id: targetId,
      actor: { sub: adminId },
      expires_in_seconds: 600,
      session_max_duration_in_seconds: 1800,
    }),
  });

  await context.clearCookies();
  const page2 = await context.newPage();
  await signInTicket(page2, actor.token);
  await page2.goto("http://localhost:3000/dashboard/settings?tab=appearance", {
    waitUntil: "domcontentloaded",
  });
  await page2.waitForSelector("[data-testid='impersonation-banner']", { timeout: 30000 });
  await dismissChrome(page2);
  await anon(page2);

  await mark(page2, [{ q: "[data-testid='impersonation-banner']", n: 1, label: "Banner", dir: "bottom" }]);
  await shot(page2, "admin-impersonation-banner");

  await mark(page2, [{ q: "[data-testid='impersonation-return']", n: 1, label: "Return", dir: "bottom" }]);
  await shot(page2, "admin-end-impersonation");

  // Account tab: account-security locks + short explanation (KQ-00005 follow-up).
  await page2.goto("http://localhost:3000/dashboard/settings?tab=account", {
    waitUntil: "domcontentloaded",
  });
  await page2.waitForSelector("[data-testid='settings-account-security-locked']", {
    timeout: 30000,
  });
  await dismissChrome(page2);
  await anon(page2);
  // Bring Clerk UserProfile into view so the shot shows security chrome is gone.
  await page2.evaluate(() => {
    const profile = document.querySelector(".cl-rootBox, .cl-cardBox, [class*='cl-userProfile']");
    profile?.scrollIntoView({ block: "center" });
  });
  // Taller frame so notice + MFA lock + Clerk profile (security chrome hidden) fit.
  await page2.setViewportSize({ width: 1120, height: 980 });
  await page2.evaluate(() => {
    const notice = document.querySelector("[data-testid='settings-account-security-locked']");
    notice?.scrollIntoView({ block: "start" });
  });
  await page2.waitForTimeout(500);
  const hasClerk = await page2.locator(".cl-rootBox, .cl-cardBox").count();
  const marks = [
    {
      q: "[data-testid='settings-account-security-locked']",
      n: 1,
      label: "Locked",
      dir: "bottom",
    },
    {
      q: "[data-testid='settings-mfa-impersonation-locked']",
      n: 2,
      label: "2FA locked",
      dir: "right",
    },
  ];
  if (hasClerk) {
    marks.push({
      q: ".cl-rootBox, .cl-cardBox",
      n: 3,
      label: "Clerk (no Security)",
      dir: "bottom",
    });
  }
  await mark(page2, marks);
  await shot(page2, "admin-account-security-locked");

  await browser.close();
  console.log("done");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
