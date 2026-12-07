import { apiFetch } from "@/lib/apiClient";

export const WEEKDAY_KEYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
export type WeekdayKey = (typeof WEEKDAY_KEYS)[number];

export type WorkingHoursDay = {
  enabled: boolean;
  start: string;
  end: string;
};

export type WorkingHoursSchedule = Record<WeekdayKey, WorkingHoursDay>;

export type WorkingHoursState = {
  timeZone: string;
  workingHours: WorkingHoursSchedule | null;
};

export type WorkingHoursWarning = {
  userId: string;
  name: string | null;
  email: string;
  timeZone: string;
  reason: "day_off" | "outside_hours";
  dayWindow: string | null;
};

export const DEFAULT_WORKING_HOURS: WorkingHoursSchedule = {
  mon: { enabled: true, start: "09:00", end: "17:00" },
  tue: { enabled: true, start: "09:00", end: "17:00" },
  wed: { enabled: true, start: "09:00", end: "17:00" },
  thu: { enabled: true, start: "09:00", end: "17:00" },
  fri: { enabled: true, start: "09:00", end: "17:00" },
  sat: { enabled: false, start: "09:00", end: "17:00" },
  sun: { enabled: false, start: "09:00", end: "17:00" },
};

export async function fetchWorkingHours(): Promise<WorkingHoursState | null> {
  try {
    const res = await apiFetch("/api/availability/working-hours");
    if (!res.ok) return null;
    const raw = (await res.json()) as {
      timeZone?: unknown;
      workingHours?: unknown;
    } | null;
    if (!raw || typeof raw !== "object") return null;
    return {
      timeZone: typeof raw.timeZone === "string" && raw.timeZone ? raw.timeZone : "UTC",
      workingHours:
        raw.workingHours && typeof raw.workingHours === "object"
          ? (raw.workingHours as WorkingHoursSchedule)
          : null,
    };
  } catch {
    return null;
  }
}

export async function saveWorkingHours(
  payload: WorkingHoursState,
): Promise<{ ok: true; data: WorkingHoursState } | { ok: false; error: string }> {
  try {
    const res = await apiFetch("/api/availability/working-hours", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const body = (await res.json().catch(() => null)) as
      | (WorkingHoursState & { message?: string; error?: string })
      | null;
    if (!res.ok || !body) {
      return {
        ok: false,
        error: body?.message || body?.error || `http_${res.status}`,
      };
    }
    return { ok: true, data: body };
  } catch {
    return { ok: false, error: "connection_error" };
  }
}

export async function checkWorkingHours(payload: {
  startsAt: string;
  endsAt: string;
  calendarKind: "work" | "fun";
  allDay?: boolean;
  guestUserIds: string[];
}): Promise<WorkingHoursWarning[]> {
  if (payload.calendarKind !== "work" || payload.allDay || payload.guestUserIds.length === 0) {
    return [];
  }
  try {
    const res = await apiFetch("/api/calendar/check-working-hours", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return [];
    const data = (await res.json().catch(() => null)) as { warnings?: unknown } | null;
    return Array.isArray(data?.warnings) ? (data.warnings as WorkingHoursWarning[]) : [];
  } catch {
    return [];
  }
}
