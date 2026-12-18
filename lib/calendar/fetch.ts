import { apiFetch } from "@/lib/apiClient";
import {
  filterByKinds,
  kindsQueryParam,
  normalizeCalendarEvent,
  normalizeGoogleEvent,
  normalizeCalendarTask,
  type CalendarEventItem,
  type CalendarItem,
  type CalendarKind,
} from "@/lib/calendar/items";
import type { WorkingHoursWarning } from "@/lib/calendar/workingHours";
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

  const ranged = await apiFetch(`/api/calendar?${rangeParams.toString()}`, { cache: "no-store" });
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
  lists?: { id: string; title: string; boardId: string }[];
  people: { id: string; name: string | null; email: string; timeZone?: string | null }[];
  epics: { id: string; title: string; color: string; boardId: string }[];
  labels: { id: string; title: string; color: string; boardId: string }[];
  quarters: string[];
};

export async function fetchCalendarEvents(options: {
  view: CalendarView;
  anchor: Date;
  timeZone: string;
}): Promise<CalendarEventItem[]> {
  try {
    const params = new URLSearchParams({
      view: options.view,
      anchor: toIsoDateParam(options.anchor),
      timeZone: options.timeZone,
    });
    const res = await apiFetch(`/api/calendar/events?${params.toString()}`, { cache: "no-store" });
    if (!res.ok) return [];
    const data = await res.json();
    if (!Array.isArray(data)) return [];
    const out: CalendarEventItem[] = [];
    for (const row of data) {
      if (!row || typeof row !== "object") continue;
      const item = normalizeCalendarEvent(row as Record<string, unknown>);
      if (item) out.push(item);
    }
    return out;
  } catch {
    return [];
  }
}

/**
 * The person's own Google events in [from, to], when they opted in (the caller checks `readEvents` first). Anything
 * that goes wrong, Google down included, leaves the calendar as it was: it only adds items.
 */
export async function fetchGoogleCalendarEvents(range: { from: Date; to: Date }): Promise<CalendarEventItem[]> {
  try {
    const params = new URLSearchParams({ from: range.from.toISOString(), to: range.to.toISOString() });
    const res = await apiFetch(`/api/integrations/google-calendar/events?${params.toString()}`, { cache: "no-store" });
    if (!res.ok) return [];
    const data = await res.json();
    if (!Array.isArray(data)) return [];
    const out: CalendarEventItem[] = [];
    for (const row of data) {
      if (!row || typeof row !== "object") continue;
      const item = normalizeGoogleEvent(row as Record<string, unknown>);
      if (item) out.push(item);
    }
    return out;
  } catch {
    return [];
  }
}

export type CreateCalendarEventInput = {
  itemType: "event" | "task";
  calendarKind: "work" | "fun";
  color?: string | null;
  title: string;
  description?: string | null;
  startsAt: string;
  endsAt: string;
  allDay?: boolean;
  meetingUrl?: string | null;
  location?: string | null;
  guestUserIds?: string[];
  guestEmails?: string[];
};

export type UpdateCalendarEventInput = Partial<Omit<CreateCalendarEventInput, "itemType">> & {
  completed?: boolean;
  rsvpStatus?: "accepted" | "declined";
};

export type EventMutationResult =
  | { ok: true; event: CalendarEventItem; workingHoursWarnings: WorkingHoursWarning[] }
  | { ok: false; error: string };

async function parseMutationResponse(res: Response): Promise<EventMutationResult> {
  const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!res.ok || !body) {
    const msg =
      (typeof body?.message === "string" && body.message) ||
      (typeof body?.error === "string" && body.error) ||
      `http_${res.status}`;
    return { ok: false, error: msg };
  }
  const event =
    body.event && typeof body.event === "object"
      ? normalizeCalendarEvent(body.event as Record<string, unknown>)
      : null;
  if (!event) return { ok: false, error: "invalid_response" };
  const warnings = Array.isArray(body.workingHoursWarnings)
    ? (body.workingHoursWarnings as WorkingHoursWarning[])
    : [];
  return { ok: true, event, workingHoursWarnings: warnings };
}

export async function createCalendarEvent(
  input: CreateCalendarEventInput,
): Promise<EventMutationResult> {
  try {
    const res = await apiFetch("/api/calendar/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    return parseMutationResponse(res);
  } catch {
    return { ok: false, error: "connection_error" };
  }
}

export async function updateCalendarEvent(
  eventId: string,
  input: UpdateCalendarEventInput,
): Promise<EventMutationResult> {
  try {
    const res = await apiFetch(`/api/calendar/events/${encodeURIComponent(eventId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    return parseMutationResponse(res);
  } catch {
    return { ok: false, error: "connection_error" };
  }
}

export async function deleteCalendarEvent(
  eventId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const res = await apiFetch(`/api/calendar/events/${encodeURIComponent(eventId)}`, {
      method: "DELETE",
    });
    if (res.ok) return { ok: true };
    const body = (await res.json().catch(() => null)) as { message?: string; error?: string } | null;
    return { ok: false, error: body?.message || body?.error || `http_${res.status}` };
  } catch {
    return { ok: false, error: "connection_error" };
  }
}

export async function fetchCalendarFilterOptions(): Promise<CalendarFilterApiOptions | null> {
  try {
    const res = await apiFetch("/api/calendar/options", { cache: "no-store" });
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

    const lists: NonNullable<CalendarFilterApiOptions["lists"]> = [];
    if (Array.isArray(raw.lists)) {
      for (const l of raw.lists) {
        if (!l || typeof l !== "object") continue;
        const row = l as Record<string, unknown>;
        if (
          typeof row.id !== "string" ||
          typeof row.title !== "string" ||
          typeof row.boardId !== "string"
        ) {
          continue;
        }
        lists.push({ id: row.id, title: row.title, boardId: row.boardId });
      }
    }

    const people: CalendarFilterApiOptions["people"] = [];
    if (Array.isArray(raw.people)) {
      for (const p of raw.people) {
        if (!p || typeof p !== "object") continue;
        const row = p as Record<string, unknown>;
        if (typeof row.id !== "string" || typeof row.email !== "string") continue;
        const person: CalendarFilterApiOptions["people"][number] = {
          id: row.id,
          name: typeof row.name === "string" ? row.name : null,
          email: row.email,
        };
        if ("timeZone" in row) {
          person.timeZone = typeof row.timeZone === "string" ? row.timeZone : null;
        }
        people.push(person);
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

    return { boards, lists, people, epics, labels, quarters };
  } catch {
    return null;
  }
}

export type CalendarTicketPerson = {
  id: string;
  name: string | null;
  email: string;
  timeZone?: string | null;
};

export type CalendarBoardTicketOption = {
  id: string;
  title: string;
  completed: boolean;
  listId: string;
  listTitle: string;
  ticketKey: string | null;
  priority: string | null;
  assignee: CalendarTicketPerson | null;
  qa: CalendarTicketPerson | null;
  reporter: CalendarTicketPerson | null;
  epic: { id: string; title: string; color: string } | null;
  labels: { id: string; title: string; color: string }[];
  startDate: string | null;
  dueDate: string | null;
  deadlineKind: "date" | "eoq";
  quarter: string | null;
};

function parseTicketPerson(raw: unknown): CalendarTicketPerson | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  if (typeof row.id !== "string" || typeof row.email !== "string") return null;
  const person: CalendarTicketPerson = {
    id: row.id,
    name: typeof row.name === "string" ? row.name : null,
    email: row.email,
  };
  if ("timeZone" in row) {
    person.timeZone = typeof row.timeZone === "string" ? row.timeZone : null;
  }
  return person;
}

export function ticketHasExistingDates(
  ticket: Pick<CalendarBoardTicketOption, "startDate" | "dueDate" | "deadlineKind">,
): boolean {
  return Boolean(ticket.startDate || ticket.dueDate || ticket.deadlineKind === "eoq");
}

export async function fetchBoardTicketsForCalendar(
  boardId: string,
): Promise<CalendarBoardTicketOption[]> {
  if (!boardId) return [];
  try {
    const res = await apiFetch(`/api/boards/${encodeURIComponent(boardId)}/tasks`);
    if (!res.ok) return [];
    const raw = (await res.json()) as { tasks?: unknown } | null;
    if (!raw || !Array.isArray(raw.tasks)) return [];

    const out: CalendarBoardTicketOption[] = [];
    for (const entry of raw.tasks) {
      if (!entry || typeof entry !== "object") continue;
      const row = entry as Record<string, unknown>;
      if (
        typeof row.id !== "string" ||
        typeof row.title !== "string" ||
        typeof row.listTitle !== "string"
      ) {
        continue;
      }

      const epicRaw = row.epic as Record<string, unknown> | null | undefined;
      const epic =
        epicRaw &&
        typeof epicRaw.id === "string" &&
        typeof epicRaw.title === "string" &&
        typeof epicRaw.color === "string"
          ? { id: epicRaw.id, title: epicRaw.title, color: epicRaw.color }
          : null;

      const labels: { id: string; title: string; color: string }[] = [];
      if (Array.isArray(row.labels)) {
        for (const item of row.labels) {
          if (!item || typeof item !== "object") continue;
          const lbl = item as Record<string, unknown>;
          if (
            typeof lbl.id === "string" &&
            typeof lbl.title === "string" &&
            typeof lbl.color === "string"
          ) {
            labels.push({ id: lbl.id, title: lbl.title, color: lbl.color });
          }
        }
      }

      out.push({
        id: row.id,
        title: row.title,
        completed: Boolean(row.completed),
        listId: typeof row.listId === "string" ? row.listId : "",
        listTitle: row.listTitle,
        ticketKey: typeof row.ticketKey === "string" ? row.ticketKey : null,
        priority: typeof row.priority === "string" && row.priority ? row.priority : null,
        assignee: parseTicketPerson(row.assignee),
        qa: parseTicketPerson(row.qa),
        reporter: parseTicketPerson(row.reporter),
        epic,
        labels,
        startDate: typeof row.startDate === "string" ? row.startDate : null,
        dueDate: typeof row.dueDate === "string" ? row.dueDate : null,
        deadlineKind: row.deadlineKind === "eoq" ? "eoq" : "date",
        quarter: typeof row.quarter === "string" ? row.quarter : null,
      });
    }
    return out;
  } catch {
    return [];
  }
}
