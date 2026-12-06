#!/usr/bin/env node
/**
 * Captures CAL-E02 Help screenshots from local HTML fixtures that mirror the
 * shipped Availability settings / public book / notify UX (no Clerk session).
 */
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "public/help");
mkdirSync(outDir, { recursive: true });

const baseCss = `
  * { box-sizing: border-box; }
  body { margin: 0; font-family: "Segoe UI", ui-sans-serif, system-ui, sans-serif; background: #f4f6f8; color: #0f172a; }
  .shell { width: 800px; height: 500px; padding: 24px; background: linear-gradient(160deg, #ecfeff 0%, #f8fafc 45%, #eef2ff 100%); }
  .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 16px; height: 100%; display: flex; flex-direction: column; gap: 12px; }
  h1 { margin: 0; font-size: 22px; }
  h2 { margin: 0; font-size: 15px; }
  .row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
  .pill { font-size: 12px; border: 1px solid #cbd5e1; border-radius: 8px; padding: 6px 10px; background: #fff; }
  .pill.on { background: #0f172a; color: #fff; border-color: #0f172a; }
  .muted { color: #64748b; font-size: 12px; }
  .field { display: flex; flex-direction: column; gap: 4px; font-size: 12px; }
  input, select { padding: 8px; border-radius: 8px; border: 1px solid #cbd5e1; }
  .list { border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; }
  .item { padding: 10px 12px; border-top: 1px solid #e2e8f0; font-size: 13px; }
  .item:first-child { border-top: 0; }
  .btn { display: inline-flex; align-items: center; gap: 6px; background: #0f172a; color: #fff; border-radius: 8px; padding: 8px 12px; font-size: 13px; }
  .btn.secondary { background: #fff; color: #0f172a; border: 1px solid #cbd5e1; }
  .badge { font-size: 11px; background: #e0e7ff; color: #3730a3; border-radius: 6px; padding: 2px 6px; }
  .toast { align-self: flex-start; background: #ecfdf5; border: 1px solid #a7f3d0; color: #065f46; border-radius: 10px; padding: 10px 12px; font-size: 13px; }
`;

const pages = {
  "availability-settings": `
    <div class="shell"><div class="card">
      <div class="row"><h1>Settings</h1><span class="pill">Account</span><span class="pill">AI</span><span class="pill on">Availability</span></div>
      <h2>Who can see bookable slots</h2>
      <div class="row">
        <div class="field" style="flex:1"><span class="muted">Visibility</span>
          <select><option>Anyone with the share link</option></select>
        </div>
        <div class="field" style="flex:1"><span class="muted">Default calendar kind</span>
          <select><option>Work</option></select>
        </div>
      </div>
      <div class="row">
        <div class="field" style="flex:1"><span class="muted">Allow list</span><input value="user_ana" readonly /></div>
        <div class="field" style="flex:1"><span class="muted">Block list</span><input placeholder="user id" readonly /></div>
      </div>
      <p class="muted">Block list always wins. Discrete busy times never show titles to other people.</p>
    </div></div>`,
  "availability-slots": `
    <div class="shell"><div class="card">
      <div class="row"><h1>Open slots</h1><span class="pill on">Work</span><span class="pill">Fun</span></div>
      <div class="row">
        <div class="field" style="flex:1"><span class="muted">Starts</span><input value="2026-12-10T10:00" readonly /></div>
        <div class="field" style="flex:1"><span class="muted">Ends</span><input value="2026-12-10T10:45" readonly /></div>
      </div>
      <div class="row">
        <div class="field" style="flex:1"><span class="muted">Location</span><input value="Zoom / Office 3" readonly /></div>
        <div class="field" style="flex:1"><span class="muted">Price</span><input value="75 USD" readonly /></div>
      </div>
      <div class="row"><span class="btn">Add slot</span><span class="btn secondary">Copy booking link</span></div>
      <div class="list">
        <div class="item"><strong>Wed 10 Dec · 10:00 – 10:45</strong><div class="muted"><span class="badge">Work</span> Zoom / Office 3 · $75.00</div></div>
        <div class="item"><strong>Fri 12 Dec · 16:00 – 17:00</strong><div class="muted"><span class="badge">Fun</span> Café · Free</div></div>
      </div>
    </div></div>`,
  "availability-book": `
    <div class="shell"><div class="card">
      <div class="row"><h1>Book a time</h1><span class="pill">Public booking</span></div>
      <p class="muted">With Alex Rivera · Private time shows as Busy only</p>
      <div class="row"><span class="pill on">All</span><span class="pill">Work</span><span class="pill">Fun</span></div>
      <div class="list">
        <div class="item" style="background:#eef2ff;border-left:3px solid #4f46e5"><strong>Wed 10 Dec · 10:00 – 10:45</strong><div class="muted">Work · Zoom / Office 3 · $75.00</div></div>
        <div class="item"><strong>Fri 12 Dec · 16:00 – 17:00</strong><div class="muted">Fun · Café · Free</div></div>
      </div>
      <div class="row"><span class="btn">Confirm booking</span><span class="muted">Both you and the host will be notified.</span></div>
    </div></div>`,
  "availability-notify": `
    <div class="shell"><div class="card">
      <div class="row"><h1>Notifications</h1><span class="pill on">2 unread</span></div>
      <div class="list">
        <div class="item"><strong>Alex booked Wed 10 Dec 10:00 with you</strong><div class="muted">Just now · Host and guest notified</div></div>
        <div class="item"><strong>Sam cancelled the booking for Fri 12 Dec 16:00</strong><div class="muted">1h ago</div></div>
      </div>
      <div class="toast">Booking confirmed. Both sides were notified.</div>
      <div class="row" style="margin-top:auto">
        <div class="field" style="flex:1">
          <h2>Calendar</h2>
          <div class="row"><span class="pill on">Work</span><span class="pill on">Fun</span><span class="muted">Details stay private</span></div>
          <div class="item" style="margin-top:8px;border:1px dashed #cbd5e1;border-radius:10px"><strong>Busy</strong><div class="muted">Work · Details stay private</div></div>
        </div>
      </div>
    </div></div>`,
};

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 800, height: 500 } });
for (const [name, html] of Object.entries(pages)) {
  await page.setContent(`<!doctype html><html><head><style>${baseCss}</style></head><body>${html}</body></html>`, {
    waitUntil: "load",
  });
  await page.screenshot({ path: join(outDir, `${name}.jpg`), type: "jpeg", quality: 82 });
  console.log("wrote", name);
}
await browser.close();
