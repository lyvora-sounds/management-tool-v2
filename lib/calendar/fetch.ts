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

export type CalendarFilterApiOptions = {
  boards: { id: string; title: string; color: string | null }[];
  people: { id: string; name: string | null; email: string }[];
  epics: { id: string; title: string; color: string; boardId: string }[];
  labels: { id: string; title: string; color: string; boardId: string }[];
  quarters: string[];
};

export async function fetchCalendarFilterOptions(): Promise<CalendarFilterApiOptions | null> {
  try {
    const res = await apiFetch("/api/calendar/options");
    if (!res.ok) return null;
    const raw = (await res.json()) as Record<string, unknown> | null;
    if (!raw || typeof raw !== "object") return null;

    const boards: CalendarFilterApiOptions["boards"] = [];
    if (Array.isArray(raw.boards)) {
      for (const b of raw.boards) {
        if (!b || typeof b !== "object") continue;
        const row = b as Record<string, unknown>;
        if (typeof row.id !== "string" || typeof row.title !== "string") continue;
        boards.push({
          id: row.id,
          title: row.title,
          color: typeof row.color === "string" ? row.color : null,
        });
      }
    }

    const people: CalendarFilterApiOptions["people"] = [];
    if (Array.isArray(raw.people)) {
      for (const p of raw.people) {
        if (!p || typeof p !== "object") continue;
        const row = p as Record<string, unknown>;
        if (typeof row.id !== "string" || typeof row.email !== "string") continue;
        people.push({
          id: row.id,
          name: typeof row.name === "string" ? row.name : null,
          email: row.email,
        });
      }
    }

    const epics: CalendarFilterApiOptions["epics"] = [];
    if (Array.isArray(raw.epics)) {
      for (const e of raw.epics) {
        if (!e || typeof e !== "object") continue;
        const row = e as Record<string, unknown>;
        if (
          typeof row.id !== "string" ||
          typeof row.title !== "string" ||
          typeof row.color !== "string" ||
          typeof row.boardId !== "string"
        ) {
          continue;
        }
        epics.push({ id: row.id, title: row.title, color: row.color, boardId: row.boardId });
      }
    }

    const labels: CalendarFilterApiOptions["labels"] = [];
    if (Array.isArray(raw.labels)) {
      for (const l of raw.labels) {
        if (!l || typeof l !== "object") continue;
        const row = l as Record<string, unknown>;
        if (
          typeof row.id !== "string" ||
          typeof row.title !== "string" ||
          typeof row.color !== "string" ||
          typeof row.boardId !== "string"
        ) {
          continue;
        }
        labels.push({ id: row.id, title: row.title, color: row.color, boardId: row.boardId });
      }
    }

    const quarters: string[] = Array.isArray(raw.quarters)
      ? raw.quarters.filter((q): q is string => typeof q === "string" && q.length > 0)
      : [];

    return { boards, people, epics, labels, quarters };
  } catch {
    return null;
  }
}
