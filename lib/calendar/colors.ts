import { apiFetch } from "@/lib/apiClient";
import { isBusyOnly, isEventItem, type CalendarItem } from "@/lib/calendar/items";

export const DEFAULT_CALENDAR_COLORS = {
  tasks: "#6366f1",
  work: "#2563eb",
  afterHours: "#10b981",
} as const;

export type CalendarColorCategory = "tasks" | "work" | "afterHours";

export type CalendarColorSwatch = {
  hex: string;
  name: string;
  labelKey: string;
};

/** 8-swatch calendar palette covering defaults + high-distinction accents. */
export const CALENDAR_COLOR_PALETTE: readonly CalendarColorSwatch[] = [
  { hex: "#6366f1", name: "Indigo", labelKey: "colorIndigo" },
  { hex: "#2563eb", name: "Blue", labelKey: "colorBlue" },
  { hex: "#10b981", name: "Emerald", labelKey: "colorEmerald" },
  { hex: "#06b6d4", name: "Cyan", labelKey: "colorCyan" },
  { hex: "#8b5cf6", name: "Violet", labelKey: "colorViolet" },
  { hex: "#ec4899", name: "Pink", labelKey: "colorPink" },
  { hex: "#f59e0b", name: "Amber", labelKey: "colorAmber" },
  { hex: "#ef4444", name: "Red", labelKey: "colorRed" },
] as const;

export type CalendarColorPrefs = {
  tasks: string;
  work: string;
  afterHours: string;
  timeZone: string;
  secondaryTimeZone: string | null;
};

export type CalendarColorPrefsPatch = Partial<CalendarColorPrefs>;

export type ResolvedCalendarColor = {
  hex: string;
  surfaceBg: string;
  borderColor: string;
  textColor: string;
  accentColor: string;
  onHexColor: "#ffffff" | "#09090b";
  isCustom: boolean;
};

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function isValidHexColor(value: unknown): value is string {
  return typeof value === "string" && HEX_COLOR_RE.test(value.trim());
}

export function normalizeHexColor(value: unknown, fallback?: string): string | null {
  if (isValidHexColor(value)) {
    return value.trim().toLowerCase();
  }
  return fallback && isValidHexColor(fallback) ? fallback.trim().toLowerCase() : null;
}

export function defaultCalendarColorPrefs(timeZone = "UTC"): CalendarColorPrefs {
  return {
    tasks: DEFAULT_CALENDAR_COLORS.tasks,
    work: DEFAULT_CALENDAR_COLORS.work,
    afterHours: DEFAULT_CALENDAR_COLORS.afterHours,
    timeZone,
    secondaryTimeZone: null,
  };
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.slice(1);
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function linearChannel(c: number): number {
  const srgb = c / 255;
  return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance(rgb: [number, number, number]): number {
  return (
    0.2126 * linearChannel(rgb[0]) +
    0.7152 * linearChannel(rgb[1]) +
    0.0722 * linearChannel(rgb[2])
  );
}

/** Pick white or near-black foreground with higher WCAG contrast on a solid hex fill. */
export function contrastTextOnHex(hex: string): "#ffffff" | "#09090b" {
  const normalized = normalizeHexColor(hex, DEFAULT_CALENDAR_COLORS.tasks)!;
  const lum = relativeLuminance(parseHexRgb(normalized));
  const contrastWhite = (1.0 + 0.05) / (lum + 0.05);
  const contrastDark = (lum + 0.05) / (0.003 + 0.05);
  return contrastWhite >= contrastDark ? "#ffffff" : "#09090b";
}

export function buildColorTokens(hex: string, isCustom = false): ResolvedCalendarColor {
  const normalized = normalizeHexColor(hex, DEFAULT_CALENDAR_COLORS.tasks)!;
  const [r, g, b] = parseHexRgb(normalized);
  return {
    hex: normalized,
    surfaceBg: `rgba(${r}, ${g}, ${b}, 0.14)`,
    borderColor: `rgba(${r}, ${g}, ${b}, 0.45)`,
    textColor: "var(--foreground)",
    accentColor: normalized,
    onHexColor: contrastTextOnHex(normalized),
    isCustom,
  };
}

export type ColorResolvableItem =
  | CalendarItem
  | {
      kind?: string;
      itemType?: string;
      calendarKind?: string;
      calendarColor?: string | null;
      color?: string | null;
      busyOnly?: boolean;
    };

/**
 * Resolve item color: per-item override (`calendarColor` on board tasks, `color` on events/tasks)
 * falls back to category preference (`tasks` for board/personal tasks, `work`, or `afterHours` for `"fun"`).
 */
export function resolveCalendarItemColor(
  item: ColorResolvableItem,
  prefs: Pick<CalendarColorPrefs, "tasks" | "work" | "afterHours"> = DEFAULT_CALENDAR_COLORS,
): ResolvedCalendarColor {
  const override =
    normalizeHexColor((item as { calendarColor?: unknown }).calendarColor) ??
    normalizeHexColor((item as { color?: unknown }).color);
  if (override) {
    return buildColorTokens(override, true);
  }

  if (
    item.kind === "tickets" ||
    item.kind === "board_task" ||
    (!isBusyOnly(item as CalendarItem) && isEventItem(item as CalendarItem) && (item as { itemType?: string }).itemType === "task") ||
    (item as { itemType?: string }).itemType === "task" ||
    item.calendarKind === "task"
  ) {
    return buildColorTokens(
      normalizeHexColor(prefs.tasks, DEFAULT_CALENDAR_COLORS.tasks)!,
      false,
    );
  }

  if (item.calendarKind === "fun") {
    return buildColorTokens(
      normalizeHexColor(prefs.afterHours, DEFAULT_CALENDAR_COLORS.afterHours)!,
      false,
    );
  }

  return buildColorTokens(
    normalizeHexColor(prefs.work, DEFAULT_CALENDAR_COLORS.work)!,
    false,
  );
}

function parseColorPrefsPayload(raw: unknown): CalendarColorPrefs | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  return {
    tasks: normalizeHexColor(obj.tasks, DEFAULT_CALENDAR_COLORS.tasks)!,
    work: normalizeHexColor(obj.work, DEFAULT_CALENDAR_COLORS.work)!,
    afterHours: normalizeHexColor(obj.afterHours, DEFAULT_CALENDAR_COLORS.afterHours)!,
    timeZone: typeof obj.timeZone === "string" && obj.timeZone.trim() ? obj.timeZone.trim() : "UTC",
    secondaryTimeZone:
      typeof obj.secondaryTimeZone === "string" && obj.secondaryTimeZone.trim()
        ? obj.secondaryTimeZone.trim()
        : null,
  };
}

export async function fetchCalendarColorPrefs(): Promise<CalendarColorPrefs | null> {
  try {
    const res = await apiFetch("/api/calendar/colors", { cache: "no-store" });
    if (!res.ok) return null;
    const raw = await res.json().catch(() => null);
    return parseColorPrefsPayload(raw);
  } catch {
    return null;
  }
}

export async function saveCalendarColorPrefs(
  patch: CalendarColorPrefsPatch,
): Promise<{ ok: true; data: CalendarColorPrefs } | { ok: false; error: string }> {
  try {
    const res = await apiFetch("/api/calendar/colors", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (!res.ok || !body) {
      const msg =
        (typeof body?.message === "string" && body.message) ||
        (typeof body?.error === "string" && body.error) ||
        `http_${res.status}`;
      return { ok: false, error: msg };
    }
    const parsed = parseColorPrefsPayload(body);
    if (!parsed) return { ok: false, error: "invalid_response" };
    return { ok: true, data: parsed };
  } catch {
    return { ok: false, error: "connection_error" };
  }
}
