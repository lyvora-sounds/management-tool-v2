#!/usr/bin/env node
/**
 * Captures CAL-E01 Help screenshots from local HTML fixtures that mirror the
 * shipped calendar / timeline / EoQ UI (no Clerk session required).
 */
import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "public/help");
mkdirSync(outDir, { recursive: true });

const baseCss = `
  * { box-sizing: border-box; }
  body { margin: 0; font-family: "Segoe UI", ui-sans-serif, system-ui, sans-serif; background: #f4f6f8; color: #0f172a; }
  .shell { width: 800px; height: 500px; padding: 24px; background: linear-gradient(160deg, #eef2ff 0%, #f8fafc 40%, #ecfeff 100%); }
  .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 16px; height: 100%; display: flex; flex-direction: column; gap: 12px; }
  h1 { margin: 0; font-size: 22px; }
  .row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
  .pill { font-size: 12px; border: 1px solid #cbd5e1; border-radius: 8px; padding: 6px 10px; background: #fff; }
  .pill.on { background: #0f172a; color: #fff; border-color: #0f172a; }
  .grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 6px; flex: 1; }
  .cell { border: 1px solid #e2e8f0; border-radius: 10px; padding: 6px; min-height: 54px; background: #fafafa; }
  .cell.today { border-color: #6366f1; background: #eef2ff; }
  .chip { font-size: 11px; background: #e0e7ff; color: #3730a3; border-radius: 6px; padding: 2px 4px; margin-top: 4px; }
  .week { display: grid; grid-template-columns: repeat(7, 1fr); gap: 6px; flex: 1; }
  .col { border: 1px solid #e2e8f0; border-radius: 10px; padding: 8px; background: #fff; }
  .muted { color: #64748b; font-size: 12px; }
  .timeline { border-left: 2px solid #e2e8f0; margin-left: 8px; padding-left: 16px; display: flex; flex-direction: column; gap: 14px; }
  .dot { width: 10px; height: 10px; border-radius: 999px; background: #6366f1; position: absolute; left: -21px; top: 4px; }
  .item { position: relative; }
  .tabs { display: flex; gap: 8px; }
  .tab { padding: 8px 12px; border-radius: 8px; border: 1px solid #e2e8f0; font-size: 13px; }
  .tab.on { background: #f1f5f9; font-weight: 600; }
  select, input { width: 100%; padding: 8px; border-radius: 8px; border: 1px solid #cbd5e1; }
`;

const pages = {
  "calendar-month": `
    <div class="shell"><div class="card">
      <div class="row"><h1>Calendar</h1>
        <span class="pill on">Day</span><span class="pill">Week</span><span class="pill on">Month</span>
      </div>
      <div class="row">
        <span class="pill on">Tickets</span><span class="pill">Events</span><span class="pill">Other</span>
      </div>
      <div class="row" style="justify-content:space-between"><span class="muted">‹</span><strong>December 2026</strong><span class="muted">›</span></div>
      <div class="grid">
        ${["6","7","8","9","10","11","12"].map((d,i)=>`<div class="cell${d==="10"?" today":""}"><div>${d}</div>${i===4?'<div class="chip">2 pending</div>':""}${i===2?'<div class="chip">1 done</div>':""}</div>`).join("")}
        ${["13","14","15","16","17","18","19"].map((d)=>`<div class="cell"><div>${d}</div></div>`).join("")}
      </div>
    </div></div>`,
  "calendar-week": `
    <div class="shell"><div class="card">
      <div class="row"><h1>Calendar</h1>
        <span class="pill">Day</span><span class="pill on">Week</span><span class="pill">Month</span>
      </div>
      <div class="row"><span class="pill on">Tickets</span><span class="pill">Events</span><span class="pill">Other</span></div>
      <div class="row" style="justify-content:space-between"><span class="muted">‹</span><strong>7 Dec – 13 Dec 2026</strong><span class="muted">›</span></div>
      <div class="week">
        ${["Mon 7","Tue 8","Wed 9","Thu 10","Fri 11","Sat 12","Sun 13"].map((label,i)=>`
          <div class="col"><div class="muted">${label}</div>
            ${i===3?'<div class="chip">Ship calendar FE</div><div class="chip">Busy</div>':""}
            ${i===1?'<div class="chip">Review API contract</div>':""}
          </div>`).join("")}
      </div>
    </div></div>`,
  "ticket-timeline": `
    <div class="shell"><div class="card">
      <h1>Timeline</h1>
      <div class="timeline">
        <div class="item"><div class="dot"></div><div class="muted">6 Dec 2026 10:00</div><div>Ticket created</div></div>
        <div class="item"><div class="dot" style="background:#f59e0b"></div><div class="muted">31 Mar 2026 23:59</div><div>Deadline: end of 2026-Q1</div></div>
        <div class="item"><div class="dot" style="background:#94a3b8"></div><div class="muted">6 Dec 2026 14:20</div><div>Ana: To do → In progress</div></div>
      </div>
    </div></div>`,
  "ticket-deadline-eoq": `
    <div class="shell"><div class="card" style="max-width:360px">
      <h1>Dates</h1>
      <div class="tabs">
        <div class="tab">Specific date</div>
        <div class="tab on">End of quarter</div>
      </div>
      <label class="muted">Quarter deadline</label>
      <select><option>2026-Q1 · Jan 1 – Mar 31, 2026</option></select>
      <p class="muted">EoQ stores the quarter’s last local day so calendar, My tickets and the roadmap agree.</p>
      <div class="row" style="justify-content:flex-end"><span class="pill">Cancel</span><span class="pill on">Save</span></div>
    </div></div>`,
};

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 800, height: 500 } });

for (const [name, body] of Object.entries(pages)) {
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>${baseCss}</style></head><body>${body}</body></html>`;
  const tmp = join(outDir, `_${name}.html`);
  writeFileSync(tmp, html);
  await page.goto(`file://${tmp}`);
  await page.screenshot({ path: join(outDir, `${name}.jpg`), type: "jpeg", quality: 82 });
  console.log(`wrote ${name}.jpg`);
}

await browser.close();
