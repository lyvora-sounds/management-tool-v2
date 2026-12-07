import { isBusyOnly, isEventItem, type CalendarItem } from "@/lib/calendar/items";

const BASE_COMMON_TIME_ZONES = [
  "UTC",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Toronto",
  "America/Vancouver",
  "America/Mexico_City",
  "America/Bogota",
  "America/Sao_Paulo",
  "America/Argentina/Buenos_Aires",
  "Europe/London",
  "Europe/Dublin",
  "Europe/Lisbon",
  "Europe/Madrid",
  "Europe/Paris",
  "Europe/Berlin",
  "Europe/Amsterdam",
  "Europe/Zurich",
  "Africa/Cairo",
  "Africa/Johannesburg",
  "Asia/Dubai",
  "Asia/Kolkata",
  "Asia/Bangkok",
  "Asia/Jakarta",
  "Asia/Singapore",
  "Asia/Hong_Kong",
  "Asia/Manila",
  "Asia/Shanghai",
  "Asia/Seoul",
  "Asia/Tokyo",
  "Australia/Sydney",
  "Pacific/Auckland",
] as const;

export function isValidTimeZone(timeZone: string): boolean {
  if (!timeZone || typeof timeZone !== "string") return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

export function viewerTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

/** Curated IANA time zones (always includes UTC, browser time zone, and any valid extra zones). */
export function listCommonTimeZones(extraZones: (string | null | undefined)[] = []): string[] {
  const seen = new Set<string>();
  const add = (tz: string | null | undefined) => {
    if (!tz) return;
    const trimmed = tz.trim();
    if (trimmed && !seen.has(trimmed) && isValidTimeZone(trimmed)) {
      seen.add(trimmed);
    }
  };
  add(viewerTimeZone());
  for (const tz of extraZones) add(tz);
  for (const tz of BASE_COMMON_TIME_ZONES) add(tz);
  return [...seen];
}

function toValidDate(input: Date | string | number): Date | null {
  const d = input instanceof Date ? input : new Date(input);
  return Number.isNaN(d.getTime()) ? null : d;
}

function getZoneParts(
  date: Date,
  timeZone: string,
): { year: number; month: number; day: number; hour: number; minute: number; second: number } {
  const tz = isValidTimeZone(timeZone) ? timeZone : "UTC";
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    hourCycle: "h23",
  }).formatToParts(date);

  const read = (type: Intl.DateTimeFormatPartTypes): number => {
    const val = parts.find((p) => p.type === type)?.value;
    return val ? Number(val) : 0;
  };
  const rawHour = read("hour");
  return {
    year: read("year"),
    month: read("month"),
    day: read("day"),
    hour: rawHour === 24 ? 0 : rawHour,
    minute: read("minute"),
    second: read("second"),
  };
}

/** UTC offset in minutes for `date` in `timeZone` (e.g., America/New_York EST = -300, EDT = -240). */
export function getZoneOffsetMinutes(date: Date | string | number, timeZone: string): number {
  const d = toValidDate(date);
  if (!d) return 0;
  const p = getZoneParts(d, timeZone);
  const utcWallMs = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  const utcActualMs = Math.floor(d.getTime() / 1000) * 1000;
  return Math.round((utcWallMs - utcActualMs) / 60_000);
}

/** Short zone abbreviation at `date` (e.g. "EST", "EDT", "UTC", "GMT+4"). */
export function getZoneAbbreviation(
  date: Date | string | number,
  timeZone: string,
  locale = "en-US",
): string {
  const d = toValidDate(date) ?? new Date();
  const tz = isValidTimeZone(timeZone) ? timeZone : "UTC";
  try {
    const parts = new Intl.DateTimeFormat(locale, {
      timeZone: tz,
      timeZoneName: "short",
    }).formatToParts(d);
    return parts.find((p) => p.type === "timeZoneName")?.value || tz;
  } catch {
    return tz;
  }
}

export function getLocalDateKey(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function getDateKeyInZone(isoOrDate: Date | string | number, timeZone: string): string {
  const d = toValidDate(isoOrDate);
  if (!d) return "";
  const p = getZoneParts(d, timeZone);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

export function getMinutesInZone(isoOrDate: Date | string | number, timeZone: string): number {
  const d = toValidDate(isoOrDate);
  if (!d) return 0;
  const p = getZoneParts(d, timeZone);
  return p.hour * 60 + p.minute;
}

function dateKeyDiffDays(targetKey: string, referenceKey: string): number {
  const parse = (k: string) => {
    const [y, m, d] = k.split("-").map(Number);
    if (!y || !m || !d) return NaN;
    return Date.UTC(y, m - 1, d);
  };
  const a = parse(targetKey);
  const b = parse(referenceKey);
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.round((a - b) / 86_400_000);
}

/** Format a single instant as a clock time in `timeZone`. */
export function formatTimeInZone(
  isoOrDate: Date | string | number,
  timeZone: string,
  use24h = false,
  locale = "en-US",
): string {
  const d = toValidDate(isoOrDate);
  if (!d) return "";
  const tz = isValidTimeZone(timeZone) ? timeZone : "UTC";
  return new Intl.DateTimeFormat(locale, {
    timeZone: tz,
    hour: use24h ? "2-digit" : "numeric",
    minute: "2-digit",
    ...(use24h ? { hourCycle: "h23" as const } : { hour12: true }),
  }).format(d);
}

export type FormattedZoneRange = {
  label: string;
  dateKey: string;
  dayShift: number;
};

/**
 * Format `[startIso, endIso]` in `timeZone`, returning its display range, YYYY-MM-DD `dateKey`,
 * and integer `dayShift` (`-1`, `0`, `+1`, ...) relative to `referenceDateKey`, `referenceTimeZone`,
 * or the viewer's local date of `startIso`.
 */
export function formatRangeInZone(
  startIso: Date | string,
  endIso: Date | string,
  timeZone: string,
  options?: {
    use24h?: boolean;
    locale?: string;
    referenceDateKey?: string;
    referenceTimeZone?: string;
  },
): FormattedZoneRange {
  const start = toValidDate(startIso);
  if (!start) return { label: "", dateKey: "", dayShift: 0 };
  const end = toValidDate(endIso);
  const use24h = options?.use24h ?? false;
  const locale = options?.locale ?? "en-US";
  const tz = isValidTimeZone(timeZone) ? timeZone : "UTC";

  const dateKey = getDateKeyInZone(start, tz);
  const refKey =
    options?.referenceDateKey ??
    (options?.referenceTimeZone
      ? getDateKeyInZone(start, options.referenceTimeZone)
      : getLocalDateKey(start));
  const dayShift = dateKeyDiffDays(dateKey, refKey);

  const startStr = formatTimeInZone(start, tz, use24h, locale);
  if (!end || end.getTime() === start.getTime()) {
    return { label: startStr, dateKey, dayShift };
  }
  const endStr = formatTimeInZone(end, tz, use24h, locale);
  return { label: `${startStr} – ${endStr}`, dateKey, dayShift };
}

/**
 * Compute the corresponding wall-clock label in `secondaryTimeZone` for a `hour:00`
 * slot on `day` in `primaryTimeZone`, along with its day shift (`-1`, `0`, `+1`).
 */
export function formatHourColumnInZone(
  day: Date,
  hour: number,
  primaryTimeZone: string,
  secondaryTimeZone: string,
  use24h = true,
  locale = "en-US",
): { label: string; dayShift: number } {
  const localKey = getLocalDateKey(day);
  const [y, m, d] = localKey.split("-").map(Number);
  // Find UTC instant matching YYYY-MM-DD HH:00 in primaryTimeZone (two-step for DST precision).
  const approxUtc = new Date(Date.UTC(y!, m! - 1, d!, hour, 0, 0));
  const offset1 = getZoneOffsetMinutes(approxUtc, primaryTimeZone);
  const candidate = new Date(approxUtc.getTime() - offset1 * 60_000);
  const offset2 = getZoneOffsetMinutes(candidate, primaryTimeZone);
  const exactUtc =
    offset2 !== offset1 ? new Date(approxUtc.getTime() - offset2 * 60_000) : candidate;

  const secondaryKey = getDateKeyInZone(exactUtc, secondaryTimeZone);
  return {
    label: formatTimeInZone(exactUtc, secondaryTimeZone, use24h, locale),
    dayShift: dateKeyDiffDays(secondaryKey, localKey),
  };
}

export type SplitDayItemsResult = {
  allDay: CalendarItem[];
  timed: CalendarItem[];
};

/**
 * Separate multi-day / all-day items (and board tickets, which represent day-level
 * deadlines/ranges) from single-day timed events/busy blocks.
 */
export function splitDayItems(
  items: CalendarItem[],
  timeZone: string = viewerTimeZone(),
): SplitDayItemsResult {
  const allDay: CalendarItem[] = [];
  const timed: CalendarItem[] = [];

  for (const item of items) {
    if (isEventItem(item)) {
      if (item.allDay) {
        allDay.push(item);
        continue;
      }
      const start = toValidDate(item.startDate);
      const end = toValidDate(item.dueDate);
      if (!start || !end || end.getTime() - start.getTime() >= 86_400_000) {
        allDay.push(item);
        continue;
      }
      const startKey = getDateKeyInZone(start, timeZone);
      const endKey = getDateKeyInZone(end, timeZone);
      const endMins = getMinutesInZone(end, timeZone);
      const spansNextDay = startKey !== endKey && !(endMins === 0 && dateKeyDiffDays(endKey, startKey) === 1);
      if (spansNextDay) {
        allDay.push(item);
      } else {
        timed.push(item);
      }
      continue;
    }

    if (isBusyOnly(item)) {
      const start = toValidDate(item.startDate);
      const end = toValidDate(item.dueDate);
      if (!start || !end || end.getTime() - start.getTime() >= 86_400_000) {
        allDay.push(item);
        continue;
      }
      const startKey = getDateKeyInZone(start, timeZone);
      const endKey = getDateKeyInZone(end, timeZone);
      if (startKey !== endKey) {
        allDay.push(item);
      } else {
        timed.push(item);
      }
      continue;
    }

    // Board tickets carry day-level deadlines/spans (no allDay flag) -> always all-day strip.
    allDay.push(item);
  }

  return { allDay, timed };
}

export type TimedEventLayout = {
  item: CalendarItem;
  topPct: number;
  heightPct: number;
  col: number;
  totalCols: number;
};

type TimedEntry = {
  item: CalendarItem;
  startMin: number;
  endMin: number;
  col: number;
};

/**
 * Compute vertical placement and non-overlapping column packing for single-day timed items.
 */
export function layoutTimedEventsForDay(
  timedItems: CalendarItem[],
  timeZone: string = viewerTimeZone(),
  dateKey?: string,
): TimedEventLayout[] {
  const entries: TimedEntry[] = [];

  for (const item of timedItems) {
    const start = item.startDate ? toValidDate(item.startDate) : null;
    const end = item.dueDate ? toValidDate(item.dueDate) : null;
    const a = start ?? end;
    const b = end ?? start;
    if (!a || !b) continue;

    const startKey = getDateKeyInZone(a, timeZone);
    const endKey = getDateKeyInZone(b, timeZone);
    if (dateKey && (endKey < dateKey || startKey > dateKey)) continue;

    let startMin = dateKey && startKey < dateKey ? 0 : getMinutesInZone(a, timeZone);
    let endMin = dateKey && endKey > dateKey ? 1440 : getMinutesInZone(b, timeZone);
    if (b.getTime() > a.getTime() && endMin <= startMin) {
      endMin = 1440;
    }
    startMin = Math.max(0, Math.min(1439, startMin));
    endMin = Math.max(startMin + 15, Math.min(1440, endMin));

    entries.push({ item, startMin, endMin, col: 0 });
  }

  entries.sort((a, b) => {
    if (a.startMin !== b.startMin) return a.startMin - b.startMin;
    if (a.endMin !== b.endMin) return b.endMin - a.endMin;
    return a.item.id.localeCompare(b.item.id);
  });

  const out: TimedEventLayout[] = [];
  let cluster: TimedEntry[] = [];
  let clusterEnd = -1;

  const flushCluster = () => {
    if (cluster.length === 0) return;
    const colEnds: number[] = [];
    for (const entry of cluster) {
      let assigned = colEnds.findIndex((end) => end <= entry.startMin);
      if (assigned === -1) {
        assigned = colEnds.length;
        colEnds.push(entry.endMin);
      } else {
        colEnds[assigned] = entry.endMin;
      }
      entry.col = assigned;
    }
    const totalCols = colEnds.length;
    for (const entry of cluster) {
      out.push({
        item: entry.item,
        topPct: (entry.startMin / 1440) * 100,
        heightPct: Math.max(((entry.endMin - entry.startMin) / 1440) * 100, (15 / 1440) * 100),
        col: entry.col,
        totalCols,
      });
    }
    cluster = [];
    clusterEnd = -1;
  };

  for (const entry of entries) {
    if (cluster.length > 0 && entry.startMin >= clusterEnd) {
      flushCluster();
    }
    cluster.push(entry);
    clusterEnd = Math.max(clusterEnd, entry.endMin);
  }
  flushCluster();

  return out;
}
