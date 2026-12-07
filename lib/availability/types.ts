/**
 * CAL-E02 availability / booking shapes (provisional until pnpm api:types).
 * Aligned with Project store internal/calendar-e02-api-contract.md.
 */

export type CalendarKind = "work" | "fun";

export type VisibilityPolicy = "private" | "organization" | "link" | "allowlist";

export type SlotStatus = "open" | "closed";

export type BookingStatus = "confirmed" | "cancelled" | "rescheduled";

export type AvailabilitySettings = {
  visibility: VisibilityPolicy;
  organizationId: string | null;
  allowUserIds: string[];
  blockUserIds: string[];
  shareToken: string | null;
  shareEnabled: boolean;
  defaultCalendarKind: CalendarKind;
  defaultLocation: string | null;
  defaultPriceAmount: number | null;
  defaultPriceCurrency: string | null;
  timeZone: string;
};

export type SlotRecurrence = {
  freq: "weekly";
  interval: number;
  byWeekday: number[];
  until: string | null;
};

export type AvailabilitySlot = {
  id: string;
  startAt: string;
  endAt: string;
  calendarKind: CalendarKind;
  recurrence: SlotRecurrence | null;
  meetingUrl?: string | null;
  location: string | null;
  priceAmount: number | null;
  priceCurrency: string | null;
  status: SlotStatus;
};

export type AvailabilityBooking = {
  id: string;
  hostUserId: string;
  guestUserId: string | null;
  guestEmail: string | null;
  startAt: string;
  endAt: string;
  calendarKind: CalendarKind;
  meetingUrl?: string | null;
  location: string | null;
  priceAmount: number | null;
  priceCurrency: string | null;
  status: BookingStatus;
  note: string | null;
  createdAt: string;
  updatedAt: string;
};

export type SharedAvailabilityPayload = {
  host: { displayName: string };
  timeZone: string;
  slots: Array<{
    id: string;
    startAt: string;
    endAt: string;
    calendarKind: CalendarKind;
    location: string | null;
    priceAmount: number | null;
    priceCurrency: string | null;
  }>;
};

/** Discrete busy row on GET /v1/calendar (KI-00130). */
export type CalendarBusyItem = {
  id: string;
  kind: "events" | "other";
  busyOnly: true;
  startDate: string;
  dueDate: string;
  calendarKind?: CalendarKind;
};

export type CreateSlotBody = {
  startAt: string;
  endAt: string;
  calendarKind: CalendarKind;
  recurrence?: SlotRecurrence | null;
  meetingUrl?: string | null;
  location?: string | null;
  priceAmount?: number | null;
  priceCurrency?: string | null;
  status?: SlotStatus;
};

export type CreateBookingBody = {
  slotId?: string;
  hostUserId?: string;
  startAt: string;
  endAt: string;
  calendarKind?: CalendarKind;
  meetingUrl?: string | null;
  location?: string | null;
  priceAmount?: number | null;
  priceCurrency?: string | null;
  note?: string | null;
  guestEmail?: string | null;
};

export type PatchBookingBody = {
  status?: BookingStatus;
  startAt?: string;
  endAt?: string;
  note?: string | null;
};
