import { intervalIntersectsRange, type DateRange } from "@/lib/calendar/range";
import type { CalendarKind as CalendarFlavor } from "@/lib/availability/types";
import { detectMeetingProvider, type MeetingProvider } from "@/lib/calendar/meetingUrl";

/** Calendar filter kinds (CAL-E01 + future booking layers). */
export type CalendarKind = "tickets" | "events" | "other";

export type DeadlineKind = "date" | "eoq";

/** Stub-compatible CalendarTask shape from GET /v1/calendar (additive vs legacy). */
export type CalendarTaskItem = {
  id: string;
  title: string;
  completed: boolean;
  startDate: string | null;
  dueDate: string | null;
  deadlineKind: DeadlineKind;
  quarter: string | null;
  createdAt: string;
  kind: "tickets";
  /** Work / fun calendar (CAL-E02). Missing = work. */
  calendarKind?: CalendarFlavor;
  /** Optional per-item hex color override. */
  calendarColor?: string | null;
  list: {
    title: string;
    boardId: string;
    board: { id: string; title: string; color: string | null };
  };
  /**
   * People attached to the ticket (assignee, QA, reporter, code reviewer,
   * collaborators — de-duped by the API). Missing = none.
   */
  people?: { id: string; name: string | null; email: string; timeZone?: string | null }[];
  priority?: string | null;
  archived?: boolean;
  epic?: { id: string; title: string; color: string } | null;
  labels?: { id: string; title: string; color: string }[];
};

/**
 * Discrete busy block for kinds the viewer may not read in detail (KI-00130).
 * Until CAL-E02 the API returns no events/other rows; FE still filters by kind.
 */
export type CalendarBusyItem = {
  id: string;
  kind: "events" | "other";
  /** Always true for discrete busy — title/details must not be shown. */
  busyOnly: true;
  startDate: string;
  dueDate: string;
  /** Work / fun calendar this block belongs to (CAL-E02). Missing = work. */
  calendarKind?: CalendarFlavor;
};

export type CalendarEventGuest = {
  id: string;
  userId: string | null;
  email: string;
  name: string | null;
  status: "invited" | "accepted" | "declined";
  timeZone?: string | null;
};

export type CalendarEventItem = {
  id: string;
  kind: "events";
  itemType: "event" | "task";
  calendarKind: CalendarFlavor;
  color?: string | null;
  title: string;
  description: string | null;
  startDate: string;
  dueDate: string;
  allDay: boolean;
  completed: boolean;
  completedAt: string | null;
  meetingUrl: string | null;
  meetingProvider: MeetingProvider | null;
  location: string | null;
  owner: { id: string; name: string | null; email: string; timeZone?: string | null };
  guests: CalendarEventGuest[];
  /** "google": read-only copy of an event in the person's own Google Calendar (never edited here). */
  source?: "google";
  /** Where the event lives in Google, when the API gave a link. */
  externalUrl?: string | null;
};

export type CalendarItem = CalendarTaskItem | CalendarEventItem | CalendarBusyItem;

export function isBusyOnly(item: CalendarItem): item is CalendarBusyItem {
  return item.kind !== "tickets" && "busyOnly" in item && item.busyOnly === true;
}

export function isEventItem(item: CalendarItem): item is CalendarEventItem {
  return item.kind === "events" && !isBusyOnly(item) && "itemType" in item;
}

/** An event that comes from the person's Google Calendar: shown, never edited or counted as a Kikiboard event. */
export function isGoogleItem(item: CalendarItem): item is CalendarEventItem & { source: "google" } {
  return item.kind === "events" && "source" in item && item.source === "google";
}

const GOOGLE_EVENT_COLOR = "#4285f4";

/** A plain `YYYY-MM-DD` day as the local date at the given time. */
function localDay(day: string, hours: number, minutes: number): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!match) return null;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), hours, minutes, 0, 0);
}

/**
 * One row of GET /v1/integrations/google-calendar/events as a calendar item. It is an event with no guests and no
 * owner of its own, so the views draw it like any other; `source` keeps it read-only. All-day events follow the
 * convention of the rest of the calendar (local midnight to 23:59 of the last day); Google's end day is exclusive.
 */
export function normalizeGoogleEvent(raw: Record<string, unknown>): CalendarEventItem | null {
  if (typeof raw.id !== "string" || typeof raw.calendarId !== "string" || typeof raw.title !== "string") return null;
  if (typeof raw.start !== "string" || typeof raw.end !== "string") return null;
  const allDay = raw.allDay === true;
  let start: Date | null;
  let end: Date | null;
  if (allDay) {
    start = localDay(raw.start, 0, 0);
    const endDay = localDay(raw.end, 0, 0);
    if (endDay) endDay.setDate(endDay.getDate() - 1);
    end = endDay ? new Date(endDay.getFullYear(), endDay.getMonth(), endDay.getDate(), 23, 59, 0, 0) : null;
    if (start && end && end.getTime() < start.getTime()) end = new Date(start.getFullYear(), start.getMonth(), start.getDate(), 23, 59, 0, 0);
  } else {
    start = new Date(raw.start);
    end = new Date(raw.end);
  }
  if (!start || !end || Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
  const url = typeof raw.url === "string" && raw.url.startsWith("https://") ? raw.url : null;
  return {
    id: `google:${raw.calendarId}:${raw.id}`,
    kind: "events",
    itemType: "event",
    calendarKind: "work",
    color: GOOGLE_EVENT_COLOR,
    title: raw.title,
    description: null,
    startDate: start.toISOString(),
    dueDate: end.toISOString(),
    allDay,
    completed: false,
    completedAt: null,
    meetingUrl: null,
    meetingProvider: null,
    location: null,
    owner: { id: "google", name: null, email: "" },
    guests: [],
    source: "google",
    externalUrl: url,
  };
}

export function normalizeCalendarEvent(raw: Record<string, unknown>): CalendarEventItem | null {
  if (typeof raw.id !== "string" || typeof raw.title !== "string") return null;
  if (typeof raw.startsAt !== "string" || typeof raw.endsAt !== "string") return null;
  const ownerRaw = raw.owner as Record<string, unknown> | undefined;
  if (!ownerRaw || typeof ownerRaw.id !== "string" || typeof ownerRaw.email !== "string") return null;

  const meetingUrl = typeof raw.meetingUrl === "string" && raw.meetingUrl ? raw.meetingUrl : null;
  const rawProvider = raw.meetingProvider;
  const meetingProvider: MeetingProvider | null =
    rawProvider === "zoom" ||
    rawProvider === "google_meet" ||
    rawProvider === "teams" ||
    rawProvider === "slack" ||
    rawProvider === "discord" ||
    rawProvider === "other"
      ? rawProvider
      : meetingUrl
        ? detectMeetingProvider(meetingUrl)
        : null;

  const guests: CalendarEventGuest[] = [];
  if (Array.isArray(raw.guests)) {
    for (const g of raw.guests) {
      if (!g || typeof g !== "object") continue;
      const guest = g as Record<string, unknown>;
      if (typeof guest.id !== "string" || typeof guest.email !== "string") continue;
      guests.push({
        id: guest.id,
        userId: typeof guest.userId === "string" ? guest.userId : null,
        email: guest.email,
        name: typeof guest.name === "string" ? guest.name : null,
        status:
          guest.status === "accepted" || guest.status === "declined" ? guest.status : "invited",
        timeZone: typeof guest.timeZone === "string" ? guest.timeZone : null,
      });
    }
  }

  return {
    id: raw.id,
    kind: "events",
    itemType: raw.itemType === "task" ? "task" : "event",
    calendarKind: raw.calendarKind === "fun" ? "fun" : "work",
    color: typeof raw.color === "string" ? raw.color : null,
    title: raw.title,
    description: typeof raw.description === "string" ? raw.description : null,
    startDate: raw.startsAt,
    dueDate: raw.endsAt,
    allDay: Boolean(raw.allDay),
    completed: Boolean(raw.completed),
    completedAt: typeof raw.completedAt === "string" ? raw.completedAt : null,
    meetingUrl,
    meetingProvider,
    location: typeof raw.location === "string" ? raw.location : null,
    owner: {
      id: ownerRaw.id,
      name: typeof ownerRaw.name === "string" ? ownerRaw.name : null,
      email: ownerRaw.email,
      timeZone: typeof ownerRaw.timeZone === "string" ? ownerRaw.timeZone : null,
    },
    guests,
  };
}

export function normalizeCalendarTask(raw: Record<string, unknown>): CalendarTaskItem | null {
  if (typeof raw.id !== "string" || typeof raw.title !== "string") return null;
  const list = raw.list as CalendarTaskItem["list"] | undefined;
  if (!list?.board?.id) return null;
  const dueDate =
    typeof raw.dueDate === "string" ? raw.dueDate : raw.dueDate === null ? null : null;
  const startDate =
    typeof raw.startDate === "string" ? raw.startDate : raw.startDate == null ? null : null;
  return {
    id: raw.id,
    title: raw.title,
    completed: Boolean(raw.completed),
    startDate,
    dueDate,
    deadlineKind: raw.deadlineKind === "eoq" ? "eoq" : "date",
    quarter: typeof raw.quarter === "string" ? raw.quarter : null,
    createdAt: typeof raw.createdAt === "string" ? raw.createdAt : "",
    kind: "tickets",
    calendarKind:
      raw.calendarKind === "fun" ? "fun" : raw.calendarKind === "work" ? "work" : undefined,
    calendarColor: typeof raw.calendarColor === "string" ? raw.calendarColor : null,
    list,
    people: parsePeople(raw.people),
    priority: typeof raw.priority === "string" && raw.priority.length > 0 ? raw.priority : null,
    archived: Boolean(raw.archived),
    epic: parseEpic(raw.epic),
    labels: parseLabels(raw.labels),
  };
}

function parseEpic(raw: unknown): CalendarTaskItem["epic"] {
  if (!raw || typeof raw !== "object") return null;
  const epic = raw as Record<string, unknown>;
  if (typeof epic.id !== "string" || typeof epic.title !== "string" || typeof epic.color !== "string") {
    return null;
  }
  return { id: epic.id, title: epic.title, color: epic.color };
}

function parseLabels(raw: unknown): NonNullable<CalendarTaskItem["labels"]> {
  if (!Array.isArray(raw)) return [];
  const labels: NonNullable<CalendarTaskItem["labels"]> = [];
  for (const row of raw) {
    if (!row || typeof row !== "object") continue;
    const label = row as Record<string, unknown>;
    if (
      typeof label.id !== "string" ||
      typeof label.title !== "string" ||
      typeof label.color !== "string"
    ) {
      continue;
    }
    labels.push({ id: label.id, title: label.title, color: label.color });
  }
  return labels;
}

/** People rows are additive: ignore anything malformed instead of dropping the ticket. */
function parsePeople(raw: unknown): CalendarTaskItem["people"] {
  if (!Array.isArray(raw)) return [];
  const people: NonNullable<CalendarTaskItem["people"]> = [];
  for (const row of raw) {
    if (!row || typeof row !== "object") continue;
    const person = row as Record<string, unknown>;
    if (typeof person.id !== "string" || typeof person.email !== "string") continue;
    const entry: NonNullable<CalendarTaskItem["people"]>[number] = {
      id: person.id,
      name: typeof person.name === "string" ? person.name : null,
      email: person.email,
    };
    if ("timeZone" in person) {
      entry.timeZone = typeof person.timeZone === "string" ? person.timeZone : null;
    }
    people.push(entry);
  }
  return people;
}

/** Filter by selected kinds; busy-only items keep no title exposure. */
export function filterByKinds(items: CalendarItem[], kinds: Set<CalendarKind>): CalendarItem[] {
  if (kinds.size === 0) return [];
  return items.filter((item) => kinds.has(item.kind));
}

export function itemIntersectsRange(item: CalendarItem, range: DateRange): boolean {
  const start = item.startDate ? new Date(item.startDate) : null;
  const due = item.dueDate ? new Date(item.dueDate) : null;
  return intervalIntersectsRange(start, due, range);
}

export function itemsForLocalDay(items: CalendarItem[], day: Date): CalendarItem[] {
  const from = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, 0, 0, 0);
  const to = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 23, 59, 59, 999);
  return items.filter((item) => itemIntersectsRange(item, { from, to }));
}

export function displayTitle(item: CalendarItem, busyLabel: string): string {
  if (isBusyOnly(item)) return busyLabel;
  return item.title;
}

export function kindsQueryParam(kinds: CalendarKind[]): string {
  return kinds.join(",");
}
