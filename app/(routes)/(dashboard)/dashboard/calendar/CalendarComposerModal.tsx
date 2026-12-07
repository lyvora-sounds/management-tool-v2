"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  CalendarDays,
  Check,
  Globe,
  Link2,
  Loader2,
  MapPin,
  Palette,
  Plus,
  RotateCcw,
  Trash2,
  Users,
  Video,
  X,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { dateLocale } from "@/i18n/routing";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { apiFetch } from "@/lib/apiClient";
import { cn } from "@/lib/utils";
import type { CalendarKind as CalendarFlavor } from "@/lib/availability/types";
import {
  CALENDAR_COLOR_PALETTE,
  contrastTextOnHex,
} from "@/lib/calendar/colors";
import {
  createCalendarEvent,
  deleteCalendarEvent,
  fetchBoardTicketsForCalendar,
  ticketHasExistingDates,
  updateCalendarEvent,
  type CalendarBoardTicketOption,
} from "@/lib/calendar/fetch";
import type { CalendarFilterOptions } from "@/lib/calendar/filters";
import type { CalendarEventItem } from "@/lib/calendar/items";
import {
  detectMeetingProvider,
  isValidMeetingUrl,
  meetingProviderLabel,
  type MeetingProvider,
} from "@/lib/calendar/meetingUrl";
import {
  formatRangeInZone,
  getZoneAbbreviation,
  isValidTimeZone,
} from "@/lib/calendar/timeZones";
import { checkWorkingHours, type WorkingHoursWarning } from "@/lib/calendar/workingHours";
import { CalendarTicketPicker } from "./CalendarTicketPicker";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialDate: Date;
  initialStartTime?: string;
  initialEndTime?: string;
  editingEvent: CalendarEventItem | null;
  options: CalendarFilterOptions;
  ownUserId: string | null;
  timeZone: string;
  secondaryTimeZone?: string | null;
  onSaved: () => void;
};

export function CalendarColorSwatches({
  value,
  onChange,
  label,
  defaultLabel,
  disabled = false,
  compact = false,
}: {
  value: string | null;
  onChange: (next: string | null) => void;
  label: string;
  defaultLabel: string;
  disabled?: boolean;
  compact?: boolean;
}) {
  const activeHex = value?.toLowerCase() ?? null;

  return (
    <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label={label}>
      {CALENDAR_COLOR_PALETTE.map((swatch) => {
        const selected = activeHex === swatch.hex.toLowerCase();
        return (
          <button
            key={swatch.hex}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={`${label}: ${swatch.name}`}
            disabled={disabled}
            onClick={() => onChange(selected ? null : swatch.hex)}
            className={cn(
              "rounded-full flex items-center justify-center transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 cursor-pointer disabled:opacity-50",
              compact ? "size-5" : "size-6",
              selected ? "ring-2 ring-foreground ring-offset-1 scale-105" : "hover:scale-105",
            )}
            style={{ backgroundColor: swatch.hex }}
          >
            {selected && (
              <Check
                size={compact ? 11 : 12}
                strokeWidth={2.5}
                style={{ color: contrastTextOnHex(swatch.hex) }}
              />
            )}
          </button>
        );
      })}
      {activeHex && (
        <Button
          type="button"
          variant="ghost"
          size="xs"
          disabled={disabled}
          onClick={() => onChange(null)}
          aria-label={defaultLabel}
          className="h-6 px-1.5 text-xs gap-1 text-muted-foreground"
        >
          <RotateCcw size={11} />
          {!compact && <span>{defaultLabel}</span>}
        </Button>
      )}
    </div>
  );
}

type SelectedGuest = {
  userId: string | null;
  email: string;
  label: string;
};

function toDateInputValue(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function toTimeInputValue(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function combineLocalDateTime(dateStr: string, timeStr: string): Date | null {
  const [y, m, day] = dateStr.split("-").map(Number);
  const [hh, mm] = timeStr.split(":").map(Number);
  if (!y || !m || !day || Number.isNaN(hh) || Number.isNaN(mm)) return null;
  const d = new Date(y, m - 1, day, hh, mm, 0, 0);
  return Number.isNaN(d.getTime()) ? null : d;
}

function formatShortDate(iso: string | null, loc: string): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString(dateLocale(loc), {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function CalendarComposerModal({
  open,
  onOpenChange,
  initialDate,
  initialStartTime,
  initialEndTime,
  editingEvent,
  options,
  ownUserId,
  timeZone,
  secondaryTimeZone = null,
  onSaved,
}: Props) {
  const locale = useLocale();
  const loc = dateLocale(locale);
  const t = useTranslations("calendar");
  const tAvail = useTranslations("availability");
  const tCommon = useTranslations("common");

  const isEditing = Boolean(editingEvent);
  const initialStart = editingEvent ? new Date(editingEvent.startDate) : initialDate;
  const initialEnd = editingEvent ? new Date(editingEvent.dueDate) : initialDate;

  const [itemType, setItemType] = useState<"event" | "task">(
    editingEvent?.itemType ?? "event",
  );
  const [calendarKind, setCalendarKind] = useState<CalendarFlavor>(
    editingEvent?.calendarKind ?? "work",
  );
  const [itemColor, setItemColor] = useState<string | null>(editingEvent?.color ?? null);
  const [title, setTitle] = useState(editingEvent?.title ?? "");
  const [description, setDescription] = useState(editingEvent?.description ?? "");
  const [startDate, setStartDate] = useState(() => toDateInputValue(initialStart));
  const [endDate, setEndDate] = useState(() => toDateInputValue(initialEnd));
  const [allDay, setAllDay] = useState(
    editingEvent ? editingEvent.allDay : false,
  );
  const [startTime, setStartTime] = useState(() =>
    editingEvent && !editingEvent.allDay ? toTimeInputValue(initialStart) : (initialStartTime ?? "09:00"),
  );
  const [endTime, setEndTime] = useState(() =>
    editingEvent && !editingEvent.allDay ? toTimeInputValue(initialEnd) : (initialEndTime ?? "10:00"),
  );
  const [meetingUrl, setMeetingUrl] = useState(editingEvent?.meetingUrl ?? "");
  const [location, setLocation] = useState(editingEvent?.location ?? "");

  const [guests, setGuests] = useState<SelectedGuest[]>(() =>
    (editingEvent?.guests ?? []).map((g) => ({
      userId: g.userId,
      email: g.email,
      label: g.name?.trim() || g.email,
    })),
  );
  const [guestEmailInput, setGuestEmailInput] = useState("");
  const [peerSelectValue, setPeerSelectValue] = useState<string>("");

  const [taskBoardId, setTaskBoardId] = useState<string>("personal");
  const [taskListId, setTaskListId] = useState<string>("");
  const [taskSource, setTaskSource] = useState<"new" | "existing">("new");
  const [boardTickets, setBoardTickets] = useState<CalendarBoardTicketOption[]>([]);
  const [loadingBoardTickets, setLoadingBoardTickets] = useState(false);
  const [selectedTicketId, setSelectedTicketId] = useState<string>("");

  const [warnings, setWarnings] = useState<WorkingHoursWarning[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const providerLabels: Record<MeetingProvider, string> = useMemo(
    () => ({
      zoom: "Zoom",
      google_meet: "Google Meet",
      teams: "Microsoft Teams",
      slack: "Slack",
      discord: "Discord",
      other: t("providerOther"),
    }),
    [t],
  );

  const trimmedMeetingUrl = meetingUrl.trim();
  const meetingUrlValid = isValidMeetingUrl(meetingUrl);
  const detectedProvider =
    trimmedMeetingUrl && meetingUrlValid ? detectMeetingProvider(trimmedMeetingUrl) : null;

  const boardLists = useMemo(
    () => options.lists.filter((l) => l.boardId === taskBoardId),
    [options.lists, taskBoardId],
  );

  const effectiveListId = useMemo(() => {
    if (taskBoardId === "personal") return "";
    if (boardLists.some((l) => l.id === taskListId)) return taskListId;
    return boardLists[0]?.id ?? "";
  }, [taskBoardId, boardLists, taskListId]);

  const boardItems: Record<string, ReactNode> = useMemo(
    () => ({
      personal: t("composerPersonalTask"),
      ...Object.fromEntries(options.boards.map((b) => [b.id, b.title])),
    }),
    [options.boards, t],
  );

  const listItems: Record<string, ReactNode> = useMemo(
    () => Object.fromEntries(boardLists.map((l) => [l.id, l.title])),
    [boardLists],
  );

  const availablePeers = useMemo(
    () =>
      options.people.filter(
        (p) => p.id !== ownUserId && !guests.some((g) => g.userId === p.id),
      ),
    [options.people, ownUserId, guests],
  );

  const peerItems: Record<string, ReactNode> = useMemo(
    () =>
      Object.fromEntries(
        availablePeers.map((p) => {
          const abbr =
            p.timeZone && isValidTimeZone(p.timeZone)
              ? getZoneAbbreviation(new Date(), p.timeZone, loc)
              : null;
          return [p.id, abbr ? `${p.label} (${abbr})` : p.label];
        }),
      ),
    [availablePeers, loc],
  );

  const timeZonePreviews = useMemo(() => {
    if (itemType !== "event" || allDay) return [];
    const start = combineLocalDateTime(startDate, startTime);
    const end = combineLocalDateTime(endDate || startDate, endTime);
    if (!start || !end || start.getTime() >= end.getTime()) return [];

    const rows: { key: string; label: string; timeText: string; abbr: string; shiftTag: string }[] = [];
    const addPreview = (key: string, label: string, tz: string) => {
      const formatted = formatRangeInZone(start, end, tz, {
        locale: loc,
        referenceTimeZone: timeZone,
      });
      const abbr = getZoneAbbreviation(start, tz, loc);
      const shiftTag =
        formatted.dayShift === 0
          ? ""
          : formatted.dayShift > 0
            ? `+${formatted.dayShift}d`
            : `${formatted.dayShift}d`;
      rows.push({ key, label, timeText: formatted.label, abbr, shiftTag });
    };

    if (secondaryTimeZone && isValidTimeZone(secondaryTimeZone) && secondaryTimeZone !== timeZone) {
      addPreview(`compare-${secondaryTimeZone}`, secondaryTimeZone.replace(/_/g, " "), secondaryTimeZone);
    }

    for (const guest of guests) {
      if (!guest.userId) continue;
      const peer = options.people.find((p) => p.id === guest.userId);
      if (peer?.timeZone && isValidTimeZone(peer.timeZone)) {
        addPreview(`guest-${guest.userId}`, guest.label, peer.timeZone);
      }
    }

    return rows;
  }, [itemType, allDay, startDate, endDate, startTime, endTime, secondaryTimeZone, timeZone, guests, options.people, loc]);

  const isBoardTask = !isEditing && itemType === "task" && taskBoardId !== "personal";
  const isSchedulingExistingTicket = isBoardTask && taskSource === "existing";

  const selectedExistingTicket = useMemo(
    () => boardTickets.find((ticket) => ticket.id === selectedTicketId) ?? null,
    [boardTickets, selectedTicketId],
  );

  const existingTicketDateSummary = useMemo(() => {
    if (!selectedExistingTicket || !ticketHasExistingDates(selectedExistingTicket)) return null;
    if (selectedExistingTicket.deadlineKind === "eoq" && selectedExistingTicket.quarter) {
      return t("eoqChip", { quarter: selectedExistingTicket.quarter });
    }
    const startLabel = formatShortDate(selectedExistingTicket.startDate, locale);
    const dueLabel = formatShortDate(selectedExistingTicket.dueDate, locale);
    if (startLabel && dueLabel && startLabel !== dueLabel) {
      return `${startLabel} – ${dueLabel}`;
    }
    return dueLabel || startLabel;
  }, [selectedExistingTicket, locale, t]);

  useEffect(() => {
    if (!open || !isSchedulingExistingTicket) {
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      setSelectedTicketId("");
      setLoadingBoardTickets(true);
      void fetchBoardTicketsForCalendar(taskBoardId).then((tickets) => {
        if (cancelled) return;
        setBoardTickets(tickets);
        setLoadingBoardTickets(false);
      });
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, isSchedulingExistingTicket, taskBoardId]);

  const guestUserIds = useMemo(
    () => guests.map((g) => g.userId).filter((id): id is string => Boolean(id)),
    [guests],
  );

  useEffect(() => {
    if (!open || itemType !== "event" || calendarKind !== "work" || allDay || guestUserIds.length === 0) {
      const id = setTimeout(() => setWarnings([]), 0);
      return () => clearTimeout(id);
    }
    const start = combineLocalDateTime(startDate, startTime);
    const end = combineLocalDateTime(endDate, endTime);
    if (!start || !end || start.getTime() >= end.getTime()) {
      const id = setTimeout(() => setWarnings([]), 0);
      return () => clearTimeout(id);
    }

    let cancelled = false;
    const timer = setTimeout(() => {
      void checkWorkingHours({
        startsAt: start.toISOString(),
        endsAt: end.toISOString(),
        calendarKind,
        allDay,
        guestUserIds,
      }).then((next) => {
        if (!cancelled) setWarnings(next);
      });
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, itemType, calendarKind, allDay, startDate, endDate, startTime, endTime, guestUserIds]);

  const addPeerGuest = (userId: string | null) => {
    if (!userId) return;
    const peer = options.people.find((p) => p.id === userId);
    if (!peer) return;
    setGuests((prev) => {
      if (prev.some((g) => g.userId === peer.id)) return prev;
      return [...prev, { userId: peer.id, email: peer.label, label: peer.label }];
    });
    setPeerSelectValue("");
  };

  const addEmailGuest = () => {
    const email = guestEmailInput.trim().toLowerCase();
    if (!email || !EMAIL_REGEX.test(email)) {
      setError(t("composerInvalidEmail"));
      return;
    }
    setError(null);
    setGuests((prev) => {
      if (prev.some((g) => g.email.toLowerCase() === email)) return prev;
      return [...prev, { userId: null, email, label: email }];
    });
    setGuestEmailInput("");
  };

  const removeGuest = (target: SelectedGuest) => {
    setGuests((prev) =>
      prev.filter((g) =>
        target.userId ? g.userId !== target.userId : g.email !== target.email,
      ),
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedTitle = title.trim();
    if (!isSchedulingExistingTicket && !trimmedTitle) {
      setError(t("composerTitleRequired"));
      return;
    }

    if (itemType === "event" && !meetingUrlValid) {
      setError(t("composerInvalidMeetingUrl"));
      return;
    }

    const effectiveAllDay = itemType === "task" ? true : allDay;
    const start = effectiveAllDay
      ? combineLocalDateTime(startDate, "00:00")
      : combineLocalDateTime(startDate, startTime);
    const end = effectiveAllDay
      ? combineLocalDateTime(endDate || startDate, "23:59")
      : combineLocalDateTime(endDate || startDate, endTime);

    if (!start || !end) {
      setError(t("composerInvalidDate"));
      return;
    }
    if (start.getTime() > end.getTime() || (!effectiveAllDay && start.getTime() >= end.getTime())) {
      setError(t("composerInvalidRange"));
      return;
    }

    setSubmitting(true);
    try {
      if (isSchedulingExistingTicket) {
        if (!selectedExistingTicket) {
          setError(t("composerTicketRequired"));
          return;
        }
        const effectiveEndDate = endDate || startDate;
        const hasRange = effectiveEndDate !== startDate;
        const res = await apiFetch(
          `/api/tasks/updateTask/${encodeURIComponent(selectedExistingTicket.id)}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              startDate: hasRange ? start.toISOString() : null,
              dueDate: end.toISOString(),
              deadlineKind: "date",
              timeZone,
              ...(itemColor !== null ? { calendarColor: itemColor } : {}),
            }),
          },
        );
        if (!res.ok) {
          const body = (await res.json().catch(() => null)) as { message?: string } | null;
          setError(body?.message || t("composerSaveError"));
          return;
        }
        toast.success(t("composerTicketScheduled"));
        onSaved();
        onOpenChange(false);
        return;
      }

      if (!isEditing && itemType === "task" && taskBoardId !== "personal") {
        if (!effectiveListId) {
          setError(t("composerListRequired"));
          return;
        }
        const effectiveEndDate = endDate || startDate;
        const hasRange = effectiveEndDate !== startDate;
        const res = await apiFetch("/api/tasks/createTask", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: trimmedTitle,
            listId: effectiveListId,
            ...(hasRange ? { startDate: start.toISOString() } : {}),
            dueDate: end.toISOString(),
            deadlineKind: "date",
            timeZone,
            ...(itemColor !== null ? { calendarColor: itemColor } : {}),
          }),
        });
        if (!res.ok) {
          const body = (await res.json().catch(() => null)) as { message?: string } | null;
          setError(body?.message || t("composerSaveError"));
          return;
        }
        toast.success(t("composerTaskCreated"));
        onSaved();
        onOpenChange(false);
        return;
      }

      const payload = {
        calendarKind,
        color: itemColor,
        title: trimmedTitle,
        description: description.trim() || null,
        startsAt: start.toISOString(),
        endsAt: end.toISOString(),
        allDay: effectiveAllDay,
        ...(itemType === "event"
          ? {
              meetingUrl: trimmedMeetingUrl || null,
              location: location.trim() || null,
              guestUserIds,
              guestEmails: guests.filter((g) => !g.userId).map((g) => g.email),
            }
          : {}),
      };

      const res = editingEvent
        ? await updateCalendarEvent(editingEvent.id, payload)
        : await createCalendarEvent({ itemType, ...payload });

      if (!res.ok) {
        setError(res.error || t("composerSaveError"));
        return;
      }

      if (res.workingHoursWarnings.length > 0) {
        toast.warning(
          t("workingHoursWarningToast", { count: res.workingHoursWarnings.length }),
        );
      } else {
        toast.success(isEditing ? t("composerUpdated") : t("composerCreated"));
      }
      onSaved();
      onOpenChange(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!editingEvent) return;
    setSubmitting(true);
    try {
      const res = await deleteCalendarEvent(editingEvent.id);
      if (!res.ok) {
        setError(res.error || t("composerDeleteError"));
        return;
      }
      toast.success(t("composerDeleted"));
      onSaved();
      onOpenChange(false);
    } finally {
      setSubmitting(false);
    }
  };

  const showFlavorToggle = itemType === "event" || taskBoardId === "personal";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={`${isSchedulingExistingTicket ? "sm:max-w-xl" : "sm:max-w-lg"} max-h-[90vh] overflow-y-auto p-5 gap-4`}
      >
        <DialogHeader>
          <DialogTitle className="text-base font-semibold">
            {isEditing ? t("composerEditTitle") : t("composerNewTitle")}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {!isSchedulingExistingTicket && (
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t("composerTitlePlaceholder")}
              className="text-base font-medium h-10"
              autoFocus
            />
          )}

          <div className="flex flex-wrap items-center gap-2">
            {!isEditing && (
              <ToggleGroup
                value={[itemType]}
                onValueChange={(val: string[]) => {
                  const next = val.find((v) => v !== itemType) as "event" | "task" | undefined;
                  if (next) setItemType(next);
                }}
                className="border rounded-full bg-background p-0.5"
              >
                <ToggleGroupItem value="event" className="text-xs h-7 px-3">
                  {t("composerTypeEvent")}
                </ToggleGroupItem>
                <ToggleGroupItem value="task" className="text-xs h-7 px-3">
                  {t("composerTypeTask")}
                </ToggleGroupItem>
              </ToggleGroup>
            )}

            {showFlavorToggle && (
              <ToggleGroup
                value={[calendarKind]}
                onValueChange={(val: string[]) => {
                  const next = val.find((v) => v !== calendarKind) as CalendarFlavor | undefined;
                  if (next) setCalendarKind(next);
                }}
                className="border rounded-full bg-background p-0.5"
              >
                <ToggleGroupItem value="work" className="text-xs h-7 px-3">
                  {tAvail("kindWork")}
                </ToggleGroupItem>
                <ToggleGroupItem value="fun" className="text-xs h-7 px-3">
                  {tAvail("kindFun")}
                </ToggleGroupItem>
              </ToggleGroup>
            )}
          </div>

          {/* Date & Time */}
          <div className="flex flex-col gap-2 rounded-xl border p-3 bg-muted/20">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <CalendarDays size={13} />
                <span>{t("composerWhen")}</span>
              </div>
              {itemType === "event" && (
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <span className="text-muted-foreground">{t("composerAllDay")}</span>
                  <Switch checked={allDay} onCheckedChange={setAllDay} />
                </label>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="flex flex-col gap-1">
                <Label className="text-xs text-muted-foreground">{t("composerStartDate")}</Label>
                <Input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    const next = e.target.value;
                    setStartDate(next);
                    if (endDate < next) setEndDate(next);
                  }}
                  className="h-8 text-xs bg-background"
                />
              </div>
              {(itemType === "event" || isBoardTask) && (
                <div className="flex flex-col gap-1">
                  <Label className="text-xs text-muted-foreground">{t("composerEndDate")}</Label>
                  <Input
                    type="date"
                    value={endDate}
                    min={startDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="h-8 text-xs bg-background"
                  />
                </div>
              )}
              {itemType === "event" && !allDay && (
                <>
                  <div className="flex flex-col gap-1">
                    <Label className="text-xs text-muted-foreground">{t("composerStartTime")}</Label>
                    <Input
                      type="time"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className="h-8 text-xs bg-background"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <Label className="text-xs text-muted-foreground">{t("composerEndTime")}</Label>
                    <Input
                      type="time"
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      className="h-8 text-xs bg-background"
                    />
                  </div>
                </>
              )}
            </div>
            {timeZonePreviews.length > 0 && (
              <div className="mt-1 pt-2 border-t border-border/50 flex flex-col gap-1">
                <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Globe size={12} />
                  <span>{t("composerTimeZonePreview")}</span>
                </div>
                <div className="flex flex-col gap-1">
                  {timeZonePreviews.map((row) => (
                    <div
                      key={row.key}
                      className="flex items-center justify-between gap-2 text-xs text-muted-foreground"
                    >
                      <span className="truncate font-medium text-foreground/85">{row.label}</span>
                      <span className="shrink-0 flex items-center gap-1">
                        <span>
                          {row.timeText} {row.abbr}
                        </span>
                        {row.shiftTag && (
                          <Badge variant="secondary" className="text-xs h-5 px-1.5">
                            {row.shiftTag}
                          </Badge>
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {itemType === "event" ? (
            <>
              {/* Meeting Link */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                    <Video size={13} />
                    <span>{t("composerMeetingLink")}</span>
                  </Label>
                  {detectedProvider && (
                    <Badge variant="secondary" className="text-xs h-5 gap-1">
                      <Link2 size={11} />
                      <span>{meetingProviderLabel(detectedProvider, providerLabels)}</span>
                    </Badge>
                  )}
                </div>
                <Input
                  type="url"
                  value={meetingUrl}
                  onChange={(e) => setMeetingUrl(e.target.value)}
                  placeholder={t("composerMeetingLinkPlaceholder")}
                  className="h-8 text-xs"
                />
                {!meetingUrlValid && (
                  <p className="text-xs text-destructive">{t("composerInvalidMeetingUrl")}</p>
                )}
              </div>

              {/* Guests */}
              <div className="flex flex-col gap-2">
                <Label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                  <Users size={13} />
                  <span>{t("composerGuests")}</span>
                </Label>
                {availablePeers.length > 0 && (
                  <Select
                    items={peerItems}
                    value={peerSelectValue}
                    onValueChange={(val) => addPeerGuest(val)}
                  >
                    <SelectTrigger className="h-8 text-xs w-full bg-background">
                      <SelectValue placeholder={t("composerAddPersonPlaceholder")} />
                    </SelectTrigger>
                    <SelectContent>
                      {availablePeers.map((peer) => {
                        const abbr =
                          peer.timeZone && isValidTimeZone(peer.timeZone)
                            ? getZoneAbbreviation(new Date(), peer.timeZone, loc)
                            : null;
                        return (
                          <SelectItem key={peer.id} value={peer.id} className="text-xs">
                            {abbr ? `${peer.label} (${abbr})` : peer.label}
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                )}
                <div className="flex items-center gap-1.5">
                  <Input
                    type="email"
                    value={guestEmailInput}
                    onChange={(e) => setGuestEmailInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addEmailGuest();
                      }
                    }}
                    placeholder={t("composerAddEmailPlaceholder")}
                    className="h-8 text-xs flex-1"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={addEmailGuest}
                    className="h-8 text-xs gap-1"
                  >
                    <Plus size={12} />
                    <span>{t("composerAddGuestButton")}</span>
                  </Button>
                </div>
                {guests.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {guests.map((guest) => (
                      <Badge
                        key={guest.userId ?? guest.email}
                        render={<button type="button" />}
                        aria-label={`${tCommon("clear")}: ${guest.label}`}
                        variant="secondary"
                        onClick={() => removeGuest(guest)}
                        className="h-6 gap-1 text-xs cursor-pointer"
                      >
                        <span>{guest.label}</span>
                        <X size={11} />
                      </Badge>
                    ))}
                  </div>
                )}

                {warnings.length > 0 && (
                  <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs text-amber-800 dark:text-amber-200 space-y-1">
                    <div className="flex items-center gap-1.5 font-medium">
                      <AlertTriangle size={13} className="shrink-0" />
                      <span>{t("workingHoursWarningHeading")}</span>
                    </div>
                    <ul className="space-y-0.5 pl-4 list-disc">
                      {warnings.map((w) => (
                        <li key={w.userId}>
                          {w.dayWindow
                            ? t("workingHoursWarningWindow", {
                                name: w.name || w.email,
                                window: w.dayWindow,
                                timeZone: w.timeZone,
                              })
                            : t("workingHoursWarningDayOff", {
                                name: w.name || w.email,
                                timeZone: w.timeZone,
                              })}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Location */}
              <div className="flex flex-col gap-1.5">
                <Label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                  <MapPin size={13} />
                  <span>{t("composerLocation")}</span>
                </Label>
                <Input
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder={t("composerLocationPlaceholder")}
                  className="h-8 text-xs"
                />
              </div>

              {/* Description */}
              <div className="flex flex-col gap-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  {t("composerDescription")}
                </Label>
                <Textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={t("composerDescriptionPlaceholder")}
                  rows={2}
                  className="text-xs resize-none"
                />
              </div>
            </>
          ) : (
            <>
              {!isEditing && (
                <div className="flex flex-col gap-2">
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs font-medium text-muted-foreground">
                      {t("filterBoard")}
                    </Label>
                    <Select
                      items={boardItems}
                      value={taskBoardId}
                      onValueChange={(val) => setTaskBoardId(val ?? "personal")}
                    >
                      <SelectTrigger className="h-8 text-xs w-full bg-background">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="personal" className="text-xs">
                          {t("composerPersonalTask")}
                        </SelectItem>
                        {options.boards.map((b) => (
                          <SelectItem key={b.id} value={b.id} className="text-xs">
                            {b.title}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {taskBoardId !== "personal" && (
                    <>
                      <ToggleGroup
                        value={[taskSource]}
                        onValueChange={(val: string[]) => {
                          const next = val.find((v) => v !== taskSource) as
                            | "new"
                            | "existing"
                            | undefined;
                          if (next) setTaskSource(next);
                        }}
                        className="border rounded-full bg-background p-0.5 self-start"
                      >
                        <ToggleGroupItem value="new" className="text-xs h-7 px-3">
                          {t("composerTaskSourceNew")}
                        </ToggleGroupItem>
                        <ToggleGroupItem value="existing" className="text-xs h-7 px-3">
                          {t("composerTaskSourceExisting")}
                        </ToggleGroupItem>
                      </ToggleGroup>

                      {taskSource === "new" ? (
                        <div className="flex flex-col gap-1.5">
                          <Label className="text-xs font-medium text-muted-foreground">
                            {t("composerBoardList")}
                          </Label>
                          {boardLists.length > 0 ? (
                            <Select
                              items={listItems}
                              value={effectiveListId}
                              onValueChange={(val) => setTaskListId(val ?? "")}
                            >
                              <SelectTrigger className="h-8 text-xs w-full bg-background">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {boardLists.map((l) => (
                                  <SelectItem key={l.id} value={l.id} className="text-xs">
                                    {l.title}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          ) : (
                            <p className="text-xs text-muted-foreground">{t("composerNoLists")}</p>
                          )}
                        </div>
                      ) : (
                        <div className="flex flex-col gap-2">
                          <CalendarTicketPicker
                            tickets={boardTickets}
                            loading={loadingBoardTickets}
                            selectedTicketId={selectedTicketId}
                            onSelect={setSelectedTicketId}
                            locale={locale}
                          />

                          {selectedExistingTicket && existingTicketDateSummary && (
                            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs text-amber-800 dark:text-amber-200 space-y-1">
                              <div className="flex items-center gap-1.5 font-medium">
                                <AlertTriangle size={13} className="shrink-0" />
                                <span>{t("existingTicketDatesWarningHeading")}</span>
                              </div>
                              <p>
                                {t("existingTicketDatesWarningBody", {
                                  dates: existingTicketDateSummary,
                                })}
                              </p>
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

              {taskBoardId === "personal" && (
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs font-medium text-muted-foreground">
                    {t("composerDescription")}
                  </Label>
                  <Textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={t("composerDescriptionPlaceholder")}
                    rows={2}
                    className="text-xs resize-none"
                  />
                </div>
              )}
            </>
          )}

          <div className="flex flex-col gap-1.5">
            <Label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
              <Palette size={13} />
              <span>{t("composerColor")}</span>
            </Label>
            <CalendarColorSwatches
              value={itemColor}
              onChange={setItemColor}
              label={t("composerColor")}
              defaultLabel={t("itemColorDefault")}
              disabled={submitting}
            />
          </div>

          {error && <p className="text-xs text-destructive">{error}</p>}

          <DialogFooter className="gap-2 sm:justify-between">
            <div>
              {isEditing && (
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={handleDelete}
                  disabled={submitting}
                  className="gap-1.5 text-xs"
                >
                  <Trash2 size={13} />
                  <span>{tCommon("delete")}</span>
                </Button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onOpenChange(false)}
                disabled={submitting}
              >
                {tCommon("cancel")}
              </Button>
              <Button type="submit" size="sm" disabled={submitting} className="gap-1.5">
                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{tCommon("save")}</span>
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
