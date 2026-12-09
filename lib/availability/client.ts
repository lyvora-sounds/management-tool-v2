import { apiFetch } from "@/lib/apiClient";
import type {
  AvailabilityBooking,
  AvailabilitySettings,
  AvailabilitySlot,
  CreateBookingBody,
  CreateSlotBody,
  PatchBookingBody,
  SharedAvailabilityPayload,
} from "./types";

async function readJson<T>(res: Response): Promise<{ ok: true; data: T } | { ok: false; status: number; error: string }> {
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

export async function saveAvailabilitySettings(body: Partial<AvailabilitySettings> & { rotateShareToken?: boolean }) {
  const res = await apiFetch("/api/availability/settings", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return readJson<AvailabilitySettings>(res);
}

export async function fetchAvailabilitySlots(query: { from: string; to: string; calendarKind?: string }) {
  const params = new URLSearchParams({ from: query.from, to: query.to });
  if (query.calendarKind) params.set("calendarKind", query.calendarKind);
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
  const res = await apiFetch(`/api/availability/slots/${encodeURIComponent(id)}`, { method: "DELETE" });
  if (res.status === 204 || res.ok) return { ok: true as const };
  return readJson<never>(res);
}

export async function fetchAvailabilityBookings(query: { from?: string; to?: string; status?: string } = {}) {
  const params = new URLSearchParams();
  if (query.from) params.set("from", query.from);
  if (query.to) params.set("to", query.to);
  if (query.status) params.set("status", query.status);
  const qs = params.toString();
  const res = await apiFetch(`/api/availability/bookings${qs ? `?${qs}` : ""}`);
  return readJson<AvailabilityBooking[]>(res);
}

export async function patchAvailabilityBooking(id: string, body: PatchBookingBody) {
  const res = await apiFetch(`/api/availability/bookings/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return readJson<AvailabilityBooking>(res);
}

export async function fetchSharedAvailability(token: string, query: { from: string; to: string; calendarKind?: string }) {
  const params = new URLSearchParams({ from: query.from, to: query.to });
  if (query.calendarKind) params.set("calendarKind", query.calendarKind);
  const res = await apiFetch(`/api/shared/availability/${encodeURIComponent(token)}?${params}`, {
    // Public share: still go through apiFetch so the route map applies; token is the auth.
  });
  return readJson<SharedAvailabilityPayload>(res);
}

export async function createSharedBooking(token: string, body: CreateBookingBody) {
  const res = await apiFetch(`/api/shared/availability/${encodeURIComponent(token)}/bookings`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return readJson<AvailabilityBooking>(res);
}
