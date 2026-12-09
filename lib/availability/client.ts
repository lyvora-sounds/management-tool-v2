import { apiFetch } from "@/lib/apiClient";
import type {
  AvailabilityBooking,
  AvailabilitySettings,
  AvailabilitySlot,
  CalendarKind,
  CalendarVisibilityRule,
  CreateBookingBody,
  CreateSlotBody,
  CreateVisibilityRuleBody,
  RescheduleBookingBody,
  SharedAvailabilityPayload,
  SlotStatus,
  VisibilityPolicy,
} from "./types";

export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; error: string };

async function readJson<T>(res: Response): Promise<ApiResult<T>> {
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  if (!res.ok) {
    const err =
      body && typeof body === "object" && "message" in body && typeof (body as { message: unknown }).message === "string"
        ? (body as { message: string }).message
        : body && typeof body === "object" && "error" in body && typeof (body as { error: unknown }).error === "string"
          ? (body as { error: string }).error
          : `http_${res.status}`;
    return { ok: false, status: res.status, error: err };
  }
  return { ok: true, data: body as T };
}

export async function fetchAvailabilitySettings() {
  const res = await apiFetch("/api/availability/settings");
  return readJson<AvailabilitySettings>(res);
}

export async function updateAvailabilitySettings(body: { visibilityMode: VisibilityPolicy }) {
  const res = await apiFetch("/api/availability/settings", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return readJson<AvailabilitySettings>(res);
}

export async function enableAvailabilityShare(opts: { rotate?: boolean } = {}) {
  const res = await apiFetch("/api/availability/settings/share", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(opts.rotate ? { rotate: true } : {}),
  });
  return readJson<AvailabilitySettings>(res);
}

export async function disableAvailabilityShare() {
  const res = await apiFetch("/api/availability/settings/share", {
    method: "DELETE",
  });
  return readJson<AvailabilitySettings>(res);
}

export async function fetchVisibilityRules() {
  const res = await apiFetch("/api/availability/visibility");
  return readJson<CalendarVisibilityRule[]>(res);
}

export async function createVisibilityRule(body: CreateVisibilityRuleBody) {
  const res = await apiFetch("/api/availability/visibility", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return readJson<CalendarVisibilityRule>(res);
}

export async function deleteVisibilityRule(id: string) {
  const res = await apiFetch(`/api/availability/visibility/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  return readJson<{ ok: true }>(res);
}

export async function fetchAvailabilitySlots(query: {
  from: string;
  to: string;
  kind?: CalendarKind;
  status?: SlotStatus;
}) {
  const params = new URLSearchParams({ from: query.from, to: query.to });
  if (query.kind) params.set("kind", query.kind);
  if (query.status) params.set("status", query.status);
  const res = await apiFetch(`/api/availability/slots?${params}`);
  return readJson<AvailabilitySlot[]>(res);
}

export async function createAvailabilitySlot(body: CreateSlotBody) {
  const res = await apiFetch("/api/availability/slots", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return readJson<AvailabilitySlot>(res);
}

export async function deleteAvailabilitySlot(id: string) {
  const res = await apiFetch(`/api/availability/slots/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  if (res.status === 204 || res.ok) return { ok: true as const };
  return readJson<never>(res);
}

export async function fetchAvailabilityBookings(
  query: {
    role?: "host" | "guest" | "all";
    from?: string;
    to?: string;
    status?: "confirmed" | "cancelled";
    kind?: CalendarKind;
  } = {},
) {
  const params = new URLSearchParams();
  if (query.role) params.set("role", query.role);
  if (query.from) params.set("from", query.from);
  if (query.to) params.set("to", query.to);
  if (query.status) params.set("status", query.status);
  if (query.kind) params.set("kind", query.kind);
  const qs = params.toString();
  const res = await apiFetch(`/api/availability/bookings${qs ? `?${qs}` : ""}`);
  return readJson<AvailabilityBooking[]>(res);
}

export async function createAvailabilityBooking(body: CreateBookingBody) {
  const res = await apiFetch("/api/availability/bookings", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return readJson<AvailabilityBooking>(res);
}

export async function cancelAvailabilityBooking(id: string) {
  const res = await apiFetch(`/api/availability/bookings/${encodeURIComponent(id)}/cancel`, {
    method: "POST",
  });
  return readJson<AvailabilityBooking>(res);
}

export async function rescheduleAvailabilityBooking(id: string, body: RescheduleBookingBody) {
  const res = await apiFetch(`/api/availability/bookings/${encodeURIComponent(id)}/reschedule`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return readJson<AvailabilityBooking>(res);
}

export async function fetchSharedAvailability(
  token: string,
  query: { from: string; to: string; kind?: CalendarKind },
) {
  const params = new URLSearchParams({ from: query.from, to: query.to });
  if (query.kind) params.set("kind", query.kind);
  const res = await apiFetch(`/api/shared/availability/${encodeURIComponent(token)}?${params}`);
  return readJson<SharedAvailabilityPayload>(res);
}
