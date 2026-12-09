/**
 * CAL-E02 availability / booking shapes aligned strictly with kiki-api (`src/schemas/availability.ts`).
 */

export type CalendarKind = "work" | "fun";

export type VisibilityPolicy = "private" | "org" | "link" | "allowlist";

export type VisibilityRuleType = "allow" | "block";
export type VisibilityRuleKind = "work" | "fun" | "all";

export type SlotStatus = "open" | "booked" | "cancelled";

export type BookingStatus = "confirmed" | "cancelled";

export type AvailabilityPerson = {
  id: string;
  name: string | null;
  email: string;
};

export type AvailabilitySettings = {
  visibilityMode: VisibilityPolicy;
  shareEnabled: boolean;
  shareToken: string | null;
  shareUrl: string | null;
};

export type CalendarVisibilityRule = {
  id: string;
  ruleType: VisibilityRuleType;
  kind: VisibilityRuleKind;
  subjectUserId: string;
  subject: AvailabilityPerson;
  createdAt: string;
};

export type AvailabilitySlot = {
  id: string;
  ownerId: string;
  kind: CalendarKind;
  title: string | null;
  startsAt: string;
  endsAt: string;
  status: SlotStatus;
  location: string | null;
  meetingUrl: string | null;
  priceAmountCents: number | null;
  priceCurrency: string | null;
  createdAt: string;
  updatedAt: string;
};

export type DiscreteBusyBlock = {
  id: string;
  ownerId: string;
  kind: CalendarKind;
  startsAt: string;
  endsAt: string;
  busy: true;
};

export type OwnerBusyBlock = {
  id: string;
  ownerId: string;
  kind: CalendarKind;
  startsAt: string;
  endsAt: string;
  note: string | null;
  createdAt: string;
  updatedAt: string;
};

export type AvailabilityBooking = {
  id: string;
  slotId: string;
  hostId: string;
  guestId: string;
  status: BookingStatus;
  kind: CalendarKind;
  title: string | null;
  startsAt: string;
  endsAt: string;
  location: string | null;
  meetingUrl: string | null;
  priceAmountCents: number | null;
  priceCurrency: string | null;
  notes: string | null;
  cancelledAt: string | null;
  cancelledById: string | null;
  rescheduledFromStartsAt: string | null;
  createdAt: string;
  updatedAt: string;
  host?: AvailabilityPerson;
  guest?: AvailabilityPerson;
};

export type SharedAvailabilityPayload = {
  host: { id: string; name: string | null };
  timeZone?: string;
  kind: CalendarKind | null;
  slots: AvailabilitySlot[];
  busy: DiscreteBusyBlock[];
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
  startsAt: string;
  endsAt: string;
  kind?: CalendarKind;
  title?: string | null;
  location?: string | null;
  meetingUrl?: string | null;
  priceAmountCents?: number | null;
  priceCurrency?: string | null;
};

export type CreateVisibilityRuleBody = {
  ruleType: VisibilityRuleType;
  subjectUserId: string;
  kind?: VisibilityRuleKind;
};

export type CreateBookingBody = {
  slotId: string;
  notes?: string | null;
  location?: string | null;
  meetingUrl?: string | null;
  shareToken?: string | null;
};

export type RescheduleBookingBody = {
  slotId: string;
  shareToken?: string | null;
};
