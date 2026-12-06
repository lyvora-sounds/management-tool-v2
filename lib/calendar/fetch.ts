import { apiFetch } from "@/lib/apiClient";
import {
  kindsQueryParam,
  normalizeCalendarTask,
  type CalendarItem,
  type CalendarKind,
} from "@/lib/calendar/items";
import {
  rangeForView,
  toIsoDateParam,
  type CalendarView,
} from "@/lib/calendar/range";

export type FetchCalendarOptions = {
  view: CalendarView;
  anchor: Date;
  timeZone: string;
  kinds: CalendarKind[];
};

/**
 * Prefer view+anchor (+timeZone) + kinds per CAL-E01 contract.
 * Falls back to legacy year/month if the range endpoint returns 400
 * (API not deployed yet).
 */
export async function fetchCalendarItems(
  options: FetchCalendarOptions,
): Promise<CalendarItem[]> {
  const { view, anchor, timeZone, kinds } = options;
  const kindsParam = kindsQueryParam(kinds.length > 0 ? kinds : ["tickets"]);

  const rangeParams = new URLSearchParams({
    view,
    anchor: toIsoDateParam(anchor),
    timeZone,
    kinds: kindsParam,
  });

  const ranged = await apiFetch(`/api/calendar?${rangeParams.toString()}`);
  if (ranged.ok) {
    return parseCalendarPayload(await ranged.json());
  }

  // Legacy month path while KI-00119 is not deployed.
  const range = rangeForView(view, anchor);
  const year = range.from.getUTCFullYear();
  const month = range.from.getUTCMonth() + 1;
  const legacy = await apiFetch(`/api/calendar?year=${year}&month=${month}`);
  if (!legacy.ok) return [];
  const items = parseCalendarPayload(await legacy.json());
  // Client-side filter for day/week when only month data is available.
  return items.filter((item) => {
    const start = item.startDate ? new Date(item.startDate) : null;
    const due = item.dueDate ? new Date(item.dueDate) : null;
    const a = start ?? due;
    const b = due ?? start;
    if (!a || !b) return false;
    return a.getTime() <= range.to.getTime() && b.getTime() >= range.from.getTime();
  });
}

function parseCalendarPayload(data: unknown): CalendarItem[] {
  if (!Array.isArray(data)) return [];
  const items: CalendarItem[] = [];
  for (const row of data) {
    if (!row || typeof row !== "object") continue;
    const raw = row as Record<string, unknown>;
    if (raw.kind === "events" || raw.kind === "other") {
      if (
        typeof raw.id === "string" &&
        typeof raw.startDate === "string" &&
        typeof raw.dueDate === "string"
      ) {
        items.push({
          id: raw.id,
          kind: raw.kind,
          busyOnly: true,
          startDate: raw.startDate,
          dueDate: raw.dueDate,
        });
      }
      continue;
    }
    const task = normalizeCalendarTask(raw);
    if (task) items.push(task);
  }
  return items;
}
