#!/usr/bin/env node
/**
 * Help screenshots for board-admin impersonation.
 * Draws the signed-in shell (no Admin item in the sidebar) and the Settings → Admin
 * controls, with the same orange numbered pointers the help center uses.
 * Run: node scripts/capture-board-impersonation-help.mjs
 */
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = resolve(root, "public/help");
mkdirSync(outDir, { recursive: true });

const css = `
  * { box-sizing: border-box; }
  html, body { margin: 0; height: 100%; font-family: ui-sans-serif, system-ui, sans-serif; color: #0f172a; background: #f4f5f7; }
  .app { display: flex; height: 100vh; }
  aside { width: 248px; background: #f8fafc; border-right: 1px solid #e5e7eb; display: flex; flex-direction: column; padding: 12px; }
  .brand { display: flex; align-items: center; gap: 8px; font-weight: 700; padding: 8px; }
  .logo { width: 22px; height: 22px; border-radius: 6px; background: #111827; color: #fff; display: grid; place-items: center; font-size: 12px; }
  nav { display: flex; flex-direction: column; gap: 2px; margin-top: 8px; }
  .nav { display: flex; align-items: center; gap: 8px; padding: 8px 10px; border-radius: 8px; color: #475569; font-size: 14px; text-decoration: none; }
  .nav.on { background: #e8eefc; color: #1e293b; font-weight: 600; }
  .group { margin-top: 10px; font-size: 11px; letter-spacing: .04em; color: #94a3b8; padding: 0 10px; }
  .board { display: flex; align-items: center; gap: 8px; padding: 6px 10px 6px 18px; font-size: 13px; color: #64748b; }
  .dot { width: 8px; height: 8px; border-radius: 99px; background: #6366f1; }
  .spacer { flex: 1; }
  .foot { border-top: 1px solid #e5e7eb; padding-top: 8px; }
  .user { display: flex; align-items: center; gap: 8px; padding: 8px; font-size: 13px; }
  .avatar { width: 28px; height: 28px; border-radius: 99px; background: #e2e8f0; }
  main { flex: 1; display: flex; flex-direction: column; min-width: 0; }
  header { height: 56px; display: flex; align-items: center; justify-content: center; gap: 12px; border-bottom: 1px solid #e5e7eb; background: #fff; position: relative; }
  .search { width: 280px; border: 1px solid #e5e7eb; border-radius: 999px; padding: 6px 12px; color: #64748b; font-size: 14px; background: #fff; display: flex; justify-content: space-between; }
  .kbd { border: 1px solid #e5e7eb; border-radius: 4px; padding: 0 4px; font-size: 11px; }
  .content { padding: 28px 36px; overflow: auto; }
  h1 { font-size: 28px; margin: 0 0 16px; }
  .tabs { display: flex; gap: 4px; border-bottom: 1px solid #e5e7eb; margin-bottom: 22px; }
  .tab { padding: 10px 14px; font-size: 14px; font-weight: 600; color: #64748b; }
  .tab.on { color: #2563eb; border-bottom: 2px solid #2563eb; }
  h2 { font-size: 18px; margin: 0 0 6px; }
  p.muted { color: #64748b; font-size: 14px; margin: 0 0 16px; line-height: 1.45; }
  .row { display: flex; gap: 16px; }
  label { display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px; }
  select, .field { height: 36px; border: 1px solid #e5e7eb; border-radius: 8px; padding: 0 10px; background: #fff; min-width: 240px; font-size: 14px; }
  button.go { margin-top: 16px; background: #111827; color: #fff; border: 0; border-radius: 8px; padding: 8px 14px; font-weight: 600; }
  table { width: 100%; border-collapse: collapse; background: #fff; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden; font-size: 12px; }
  th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid #e5e7eb; }
  th { color: #64748b; font-weight: 600; }
  .banner { background: #fef3c7; border-bottom: 1px solid #d97706; padding: 10px 16px; display: flex; justify-content: center; align-items: center; gap: 12px; font-size: 14px; }
  .banner button { background: #fff; border: 1px solid #d6d3d1; border-radius: 8px; padding: 4px 10px; font-weight: 600; }
  .cols { display: flex; gap: 12px; padding: 16px; }
  .col { flex: 1; background: #fff; border: 1px solid #e5e7eb; border-radius: 12px; padding: 10px; min-height: 420px; }
  .col h3 { margin: 0 0 8px; font-size: 13px; color: #64748b; }
  .card { background: #fff; border: 1px solid #e5e7eb; border-radius: 8px; padding: 10px; font-size: 14px; margin-bottom: 8px; }
  .palette { position: absolute; top: 64px; left: 50%; transform: translateX(-50%); width: 420px; background: #fff; border: 1px solid #e5e7eb; border-radius: 12px; box-shadow: 0 12px 40px rgba(15,23,42,.12); z-index: 5; }
  .palette .q { padding: 12px 14px; border-bottom: 1px solid #e5e7eb; color: #94a3b8; }
  .hit { padding: 10px 14px; font-size: 14px; background: #f1f5f9; }
  [data-help-ring]{outline:3px solid #f97316;outline-offset:3px;border-radius:8px}
`;

function shell({ settings = false, board = false, banner = "", body, palette = false }) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>
  <div class="app">
    <aside>
      <div class="brand"><span class="logo">K</span> Kiki</div>
      <nav>
        <a class="nav" href="#">Dashboard</a>
        <a class="nav" href="#">My tickets</a>
        <a class="nav" href="#">Calendar</a>
        <a class="nav" href="#">Organizations</a>
        <div class="group">BOARDS</div>
        <div class="board"><span class="dot"></span> Website relaunch</div>
        ${board ? `<div class="board" id="side-board" style="background:#e8eefc;border-radius:8px;color:#0f172a;font-weight:600"><span class="dot"></span> Roadmap</div>` : `<div class="board"><span class="dot" style="background:#94a3b8"></span> Roadmap</div>`}
      </nav>
      <div class="spacer"></div>
      <div class="foot">
        <a class="nav" href="#">Help</a>
        <a class="nav ${settings ? "on" : ""}" id="side-settings" href="#">Settings</a>
        <div class="user"><span class="avatar"></span><div><strong>Maya Rivera</strong><div style="color:#64748b;font-size:12px">maya@acme.test</div></div></div>
      </div>
    </aside>
    <main>
      <header>
        <div class="search" id="search">Search… <span class="kbd">⌘K</span></div>
      </header>
      ${banner}
      <div class="content">${body}</div>
      ${palette ? `<div class="palette" id="palette" style="position:static;transform:none;left:auto;margin:0 36px 16px"><div class="q">Search boards and tickets…</div><div class="hit" id="cmd-admin">Admin</div></div>` : ""}
    </main>
  </div>
  </body></html>`;
}

const shots = [
  {
    name: "settings-admin-tab",
    html: shell({
      settings: true,
      body: `<h1>Settings</h1>
        <div class="tabs">
          <div class="tab">Account</div><div class="tab">Appearance</div><div class="tab">Artificial intelligence</div>
          <div class="tab">Custom fields</div><div class="tab">MCP</div><div class="tab">Availability</div>
          <div class="tab on" id="tab-admin">Admin</div>
        </div>
        <div class="palette" id="palette" style="position:relative;top:0;left:0;transform:none;margin:0 0 18px">
          <div class="q">Search boards and tickets…</div>
          <div class="hit" id="cmd-admin">Admin</div>
        </div>
        <h2>Board impersonation</h2>
        <p class="muted">Sign in as a member of a board you administer. The session lasts 30 minutes and covers that board only.</p>`,
    }),
    marks: [
      { q: "#tab-admin", n: 1, label: "Admin tab", dir: "bottom" },
      { q: "#cmd-admin", n: 2, label: "Cmd/Ctrl+K", dir: "right" },
    ],
  },
  {
    name: "settings-admin-impersonate",
    html: shell({
      settings: true,
      body: `<h1>Settings</h1>
        <div class="tabs"><div class="tab">Account</div><div class="tab">Appearance</div><div class="tab on">Admin</div></div>
        <h2>Board impersonation</h2>
        <p class="muted">Pick a board you administer, then a member of that board.</p>
        <div class="row">
          <div><label>Board</label><select id="board"><option>Roadmap · Acme</option></select></div>
          <div><label>Member</label><select id="member"><option>Bob (Member)</option></select></div>
        </div>
        <button class="go" id="go">Impersonate</button>`,
    }),
    marks: [
      { q: "#board", n: 1, label: "Board", dir: "left" },
      { q: "#member", n: 2, label: "Member", dir: "right" },
      { q: "#go", n: 3 },
    ],
  },
  {
    name: "board-impersonation-banner",
    html: shell({
      board: true,
      banner: `<div class="banner" id="banner"><span>Viewing <strong>Roadmap</strong> as <strong>Bob</strong></span><button id="exit">Exit impersonation</button></div>`,
      body: `<div class="cols">
        <div class="col"><h3>To do</h3><div class="card">Draft the launch note</div><div class="card">Review copy</div></div>
        <div class="col"><h3>Doing</h3><div class="card">Homepage hero</div></div>
        <div class="col"><h3>Done</h3><div class="card">Color palette</div></div>
      </div>`,
    }),
    marks: [{ q: "#banner", n: 1, label: "This board only", dir: "bottom" }],
  },
  {
    name: "board-impersonation-audit",
    html: shell({
      settings: true,
      body: `<h1>Settings</h1>
        <div class="tabs"><div class="tab">Account</div><div class="tab on">Admin</div></div>
        <h2>Impersonation audit log</h2>
        <p class="muted">Newest events for Roadmap. Filter by action, actor, or dates.</p>
        <table id="audit"><thead><tr><th>When</th><th>Action</th><th>Actor</th><th>Member</th><th>Detail</th><th>IP address</th></tr></thead>
        <tbody><tr><td>2026-12-11 15:04:00 UTC</td><td>IMPERSONATION_STARTED</td><td>maya@acme.test</td><td>bob@acme.test</td><td>board</td><td>203.0.113.8</td></tr>
        <tr><td>2026-12-11 15:21:00 UTC</td><td>IMPERSONATION_ENDED</td><td>maya@acme.test</td><td>bob@acme.test</td><td>ended</td><td>203.0.113.8</td></tr></tbody></table>`,
    }),
    marks: [{ q: "#audit", n: 1, label: "Audit log", dir: "bottom" }],
  },
  {
    name: "board-impersonation-exit",
    html: shell({
      board: true,
      banner: `<div class="banner" id="banner"><span>Viewing <strong>Roadmap</strong> as <strong>Bob</strong></span><button id="exit">Exit impersonation</button></div>`,
      body: `<div class="cols"><div class="col"><h3>To do</h3><div class="card">Draft the launch note</div></div><div class="col"><h3>Doing</h3><div class="card">Homepage hero</div></div><div class="col"><h3>Done</h3><div class="card">Color palette</div></div></div>`,
    }),
    marks: [{ q: "#exit", n: 1, label: "Exit", dir: "bottom" }],
  },
];

async function mark(page, items) {
  await page.evaluate((marks) => {
    document.querySelectorAll("[data-help-mark]").forEach((n) => n.remove());
    for (const m of marks) {
      const el = document.querySelector(m.q);
      if (!el) continue;
      el.setAttribute("data-help-ring", "1");
      const r = el.getBoundingClientRect();
      const badge = document.createElement("div");
      badge.setAttribute("data-help-mark", "1");
      badge.textContent = String(m.n);
      Object.assign(badge.style, {
        position: "absolute", zIndex: "60", width: "28px", height: "28px", borderRadius: "999px",
        background: "#f97316", color: "#fff", font: "700 14px/28px system-ui", textAlign: "center",
        left: `${r.left - 10}px`, top: `${r.top - 10}px`,
      });
      document.body.appendChild(badge);
      if (m.label) {
        const lab = document.createElement("div");
        lab.setAttribute("data-help-mark", "1");
        lab.textContent = m.label;
        const below = m.dir === "bottom";
        Object.assign(lab.style, {
          position: "absolute", zIndex: "60", background: "#0f172a", color: "#fff",
          font: "600 12px/1.2 system-ui", padding: "6px 8px", borderRadius: "6px", whiteSpace: "nowrap",
          left: `${below ? r.left : m.dir === "left" ? r.left - 12 : r.right + 12}px`,
          top: `${below ? r.bottom + 8 : r.top}px`,
          transform: m.dir === "left" ? "translateX(-100%)" : "none",
        });
        document.body.appendChild(lab);
      }
    }
  }, items);
}

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1120, height: 700 } });
for (const shot of shots) {
  await page.setContent(shot.html, { waitUntil: "domcontentloaded" });
  await mark(page, shot.marks);
  const path = resolve(outDir, `${shot.name}.jpg`);
  await page.screenshot({ path, type: "jpeg", quality: 84 });
  console.log("wrote", path);
}
await browser.close();
