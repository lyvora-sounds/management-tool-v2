import { apiFetch } from "@/lib/apiClient";
import {
  filterByKinds,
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
 * Falls back to legacy year/month only when the range query is rejected (400)
 * because the API is not deployed yet — not on auth/server errors.
 */
export async function fetchCalendarItems(
  options: FetchCalendarOptions,
): Promise<CalendarItem[]> {
  const { view, anchor, timeZone, kinds } = options;
  const selectedKinds = kinds.length > 0 ? kinds : (["tickets"] as CalendarKind[]);
  const kindsParam = kindsQueryParam(selectedKinds);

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

  // Only treat 400 as "range params unsupported" (pre-KI-00119). Other errors fail closed.
  if (ranged.status !== 400) {
    return [];
  }

  // Legacy month path while KI-00119 is not deployed.
  // Use local calendar year/month of the view window (not UTC getters on a local Date).
  const range = rangeForView(view, anchor);
  const year = range.from.getFullYear();
  const month = range.from.getMonth() + 1;
  const legacy = await apiFetch(`/api/calendar?year=${year}&month=${month}`);
  if (!legacy.ok) return [];
  const items = parseCalendarPayload(await legacy.json());
  const kindFiltered = filterByKinds(items, new Set(selectedKinds));
  // Client-side filter for day/week when only month data is available.
  return kindFiltered.filter((item) => {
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
          calendarKind:
            raw.calendarKind === "fun"
              ? "fun"
              : raw.calendarKind === "work"
                ? "work"
                : undefined,
        });
      }
      continue;
    }
    const task = normalizeCalendarTask(raw);
    if (task) items.push(task);
  }
  return items;
}
