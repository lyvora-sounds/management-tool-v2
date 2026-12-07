"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarClock,
  Check,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Circle,
  ExternalLink,
  MapPin,
  Pencil,
  Plus,
  Settings2,
  Users,
  Video,
  X,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { dateLocale } from "@/i18n/routing";
import { useBoardsStore } from "@/store/useBoardsStore";
import {
  fetchCalendarEvents,
  fetchCalendarFilterOptions,
  fetchCalendarItems,
  updateCalendarEvent,
  type CalendarFilterApiOptions,
} from "@/lib/calendar/fetch";
import {
  displayTitle,
  isBusyOnly,
  isEventItem,
  itemsForLocalDay,
  type CalendarEventItem,
  type CalendarItem,
  type CalendarKind,
} from "@/lib/calendar/items";
import {
  detectMeetingProvider,
  meetingProviderLabel,
} from "@/lib/calendar/meetingUrl";
import {
  EMPTY_CALENDAR_FILTERS,
  applyCalendarFilters,
  mergeCalendarFilterOptions,
  type CalendarFilters,
} from "@/lib/calendar/filters";
import {
  daysInRange,
  rangeForView,
  shiftAnchor,
  startOfLocalDay,
  type CalendarView,
} from "@/lib/calendar/range";
import { CalendarComposerModal } from "./CalendarComposerModal";
import { CalendarFilter } from "./CalendarFilter";

const WEEKDAY_KEYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
const MONTH_KEYS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11"] as const;
/** GET /v1/calendar only serves tickets (parseKinds defaults to them), so this never changes. */
const CALENDAR_KINDS: CalendarKind[] = ["tickets"];

function isSameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function buildMonthGrid(year: number, month: number): (Date | null)[] {
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const grid: (Date | null)[] = [];
  for (let i = 0; i < startOffset; i++) grid.push(null);
  for (let d = 1; d <= lastDay.getDate(); d++) grid.push(new Date(year, month, d));
  while (grid.length % 7 !== 0) grid.push(null);
  return grid;
}

function viewerTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

function formatEventTimeRange(
  item: CalendarEventItem,
  loc: string,
  allDayLabel: string,
): string {
  if (item.allDay) return allDayLabel;
  const start = new Date(item.startDate);
  const end = new Date(item.dueDate);
  if (Number.isNaN(start.getTime())) return "";
  const timeOpts: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit" };
  const startStr = start.toLocaleTimeString(dateLocale(loc), timeOpts);
  if (Number.isNaN(end.getTime()) || end.getTime() === start.getTime()) {
    return startStr;
  }
  return `${startStr} – ${end.toLocaleTimeString(dateLocale(loc), timeOpts)}`;
}

export default function CalendarPage() {
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations("calendar");
  const tAvail = useTranslations("availability");
  const tCommon = useTranslations("common");
  const tWeekdays = useTranslations("weekdays");
  const tMonths = useTranslations("months");
  const today = useMemo(() => startOfLocalDay(new Date()), []);
  const timeZone = useMemo(() => viewerTimeZone(), []);

  const [view, setView] = useState<CalendarView>("month");
  const [anchor, setAnchor] = useState<Date>(() => startOfLocalDay(new Date()));
  // GET /v1/calendar only ever returns tickets, while GET /v1/calendar/events serves calendar events & tasks.
  const [filters, setFilters] = useState<CalendarFilters>(EMPTY_CALENDAR_FILTERS);
  const [items, setItems] = useState<CalendarItem[]>([]);
  const [apiOptions, setApiOptions] = useState<CalendarFilterApiOptions | null>(null);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<Date | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerDate, setComposerDate] = useState<Date>(() => startOfLocalDay(new Date()));
  const [editingEvent, setEditingEvent] = useState<CalendarEventItem | null>(null);
  const storeBoards = useBoardsStore((s) => s.boards);
  const ownUserId = useBoardsStore((s) => s.ownUserId);

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([
      fetchCalendarItems({ view, anchor, timeZone, kinds: CALENDAR_KINDS }),
      fetchCalendarEvents({ view, anchor, timeZone }),
    ])
      .then(([ticketItems, eventItems]) => {
        setItems([...ticketItems, ...eventItems]);
      })
      .finally(() => setLoading(false));
  }, [view, anchor, timeZone]);

  useEffect(() => {
    const timeout = setTimeout(load, 0);
    return () => clearTimeout(timeout);
  }, [load]);

  useEffect(() => {
    let active = true;
    fetchCalendarFilterOptions().then((opts) => {
      if (active && opts) setApiOptions(opts);
    });
    return () => {
      active = false;
    };
  }, []);

  const filterOptions = useMemo(
    () => mergeCalendarFilterOptions(items, storeBoards, apiOptions),
    [items, storeBoards, apiOptions],
  );
  // Rows without a calendar kind count as work (see applyCalendarFilters).
  const visibleItems = useMemo<CalendarItem[]>(
    () => applyCalendarFilters(items, filters, filterOptions),
    [items, filters, filterOptions],
  );

  const range = useMemo(() => rangeForView(view, anchor), [view, anchor]);
  const weekDays = useMemo(() => daysInRange(range), [range]);
  const monthGrid = useMemo(
    () => buildMonthGrid(anchor.getFullYear(), anchor.getMonth()),
    [anchor],
  );

  const selectedDayItems = selected ? itemsForLocalDay(visibleItems, selected) : [];
  const daysWithItems = useMemo(() => {
    const keys = new Set<string>();
    for (const item of visibleItems) {
      const due = item.dueDate ? new Date(item.dueDate) : item.startDate ? new Date(item.startDate) : null;
      if (due) keys.add(startOfLocalDay(due).toDateString());
    }
    return keys.size;
  }, [visibleItems]);

  const titleLabel = useMemo(() => {
    if (view === "day") {
      return (selected ?? anchor).toLocaleDateString(dateLocale(locale), {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      });
    }
    if (view === "week") {
      const start = range.from;
      const end = range.to;
      return `${start.toLocaleDateString(dateLocale(locale), { day: "numeric", month: "short" })} – ${end.toLocaleDateString(dateLocale(locale), { day: "numeric", month: "short", year: "numeric" })}`;
    }
    return `${tMonths(MONTH_KEYS[anchor.getMonth()]!)} ${anchor.getFullYear()}`;
  }, [view, selected, anchor, range, locale, tMonths]);

  const goPrev = () => {
    setSelected(null);
    setAnchor((a) => shiftAnchor(view, a, -1));
  };
  const goNext = () => {
    setSelected(null);
    setAnchor((a) => shiftAnchor(view, a, 1));
  };

  const openItem = (item: CalendarItem) => {
    if (isBusyOnly(item) || isEventItem(item)) return;
    router.push(`/board/${item.list.board.id}?taskId=${item.id}`);
  };

  const openNewComposer = (date?: Date) => {
    setEditingEvent(null);
    setComposerDate(date ?? selected ?? anchor);
    setComposerOpen(true);
  };

  const openEditComposer = (event: CalendarEventItem) => {
    setEditingEvent(event);
    const parsed = new Date(event.startDate);
    setComposerDate(Number.isNaN(parsed.getTime()) ? anchor : parsed);
    setComposerOpen(true);
  };

  const togglePersonalTask = async (item: CalendarEventItem) => {
    const res = await updateCalendarEvent(item.id, { completed: !item.completed });
    if (res.ok) load();
  };

  const respondInvite = async (
    item: CalendarEventItem,
    rsvpStatus: "accepted" | "declined",
  ) => {
    const res = await updateCalendarEvent(item.id, { rsvpStatus });
    if (res.ok) load();
  };

  const renderItemRow = (item: CalendarItem) => {
    const busy = isBusyOnly(item);
    const title = displayTitle(item, t("busyBlock"));

    if (!busy && isEventItem(item)) {
      const isOwner = ownUserId != null && item.owner.id === ownUserId;
      const myInvite = !isOwner && ownUserId
        ? item.guests.find((g) => g.userId === ownUserId)
        : undefined;
      const timeLabel = formatEventTimeRange(item, locale, t("composerAllDay"));
      const flavorLabel =
        item.calendarKind === "fun" ? tAvail("kindFun") : tAvail("kindWork");
      const providerLabel = item.meetingUrl
        ? meetingProviderLabel(
            item.meetingProvider ?? detectMeetingProvider(item.meetingUrl),
            { other: t("providerOther") },
          )
        : null;

      return (
        <div
          key={`${item.kind}-${item.id}`}
          className="flex items-start gap-2 rounded-lg border p-2.5 bg-background"
        >
          {item.itemType === "task" && isOwner ? (
            <button
              type="button"
              onClick={() => togglePersonalTask(item)}
              aria-label={title}
              className="shrink-0 mt-0.5 text-muted-foreground hover:text-primary"
            >
              {item.completed ? (
                <CheckCircle2 size={15} className="text-primary" />
              ) : (
                <Circle size={15} />
              )}
            </button>
          ) : item.itemType === "task" ? (
            item.completed ? (
              <CheckCircle2 size={15} className="text-primary shrink-0 mt-0.5" />
            ) : (
              <Circle size={15} className="text-muted-foreground shrink-0 mt-0.5" />
            )
          ) : (
            <CalendarClock size={15} className="text-primary shrink-0 mt-0.5" />
          )}

          <div className="flex flex-col min-w-0 flex-1 gap-1">
            <span
              className={cn(
                "text-sm leading-snug",
                item.completed && "line-through text-muted-foreground",
              )}
            >
              {title}
            </span>

            <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
              {timeLabel && <span>{timeLabel}</span>}
              <Badge variant="secondary" className="text-xs h-5 px-1.5 font-normal">
                {flavorLabel}
              </Badge>
            </div>

            {item.meetingUrl && providerLabel && (
              <a
                href={item.meetingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline w-fit"
              >
                <Video size={12} className="shrink-0" />
                <span>{t("joinMeeting", { provider: providerLabel })}</span>
              </a>
            )}

            {item.location && (
              <div className="flex items-center gap-1 text-xs text-muted-foreground truncate">
                <MapPin size={12} className="shrink-0" />
                <span className="truncate">{item.location}</span>
              </div>
            )}

            {item.guests.length > 0 && (
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <Users size={12} className="shrink-0" />
                <span>{t("guestCount", { count: item.guests.length })}</span>
              </div>
            )}

            {myInvite && (
              <div className="flex items-center gap-1.5 pt-0.5">
                <Button
                  type="button"
                  size="sm"
                  variant={myInvite.status === "accepted" ? "default" : "outline"}
                  className="h-6 px-2 text-xs gap-1"
                  onClick={() => respondInvite(item, "accepted")}
                >
                  <Check size={11} />
                  <span>{t("rsvpAccept")}</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={myInvite.status === "declined" ? "secondary" : "outline"}
                  className="h-6 px-2 text-xs gap-1"
                  onClick={() => respondInvite(item, "declined")}
                >
                  <X size={11} />
                  <span>{t("rsvpDecline")}</span>
                </Button>
              </div>
            )}
          </div>

          {isOwner && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={t("composerEditTitle")}
              className="shrink-0 h-6 w-6"
              onClick={() => openEditComposer(item)}
            >
              <Pencil size={12} />
            </Button>
          )}
        </div>
      );
    }

    return (
      <div
        key={`${item.kind}-${item.id}`}
        className="flex items-start gap-2 rounded-lg border p-2.5 bg-background"
      >
        {busy ? (
          <Circle size={15} className="text-muted-foreground shrink-0 mt-0.5 opacity-60" />
        ) : item.completed ? (
          <CheckCircle2 size={15} className="text-primary shrink-0 mt-0.5" />
        ) : (
          <Circle size={15} className="text-muted-foreground shrink-0 mt-0.5" />
        )}
        <div className="flex flex-col min-w-0 flex-1 gap-0.5">
          <span
            className={cn(
              "text-sm leading-snug",
              !busy && item.completed && "line-through text-muted-foreground",
              busy && "italic text-muted-foreground",
            )}
          >
            {title}
          </span>
          {!busy && (
            <div className="flex items-center gap-1">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: item.list.board.color ?? "#6366f1" }}
              />
              <span className="text-xs text-muted-foreground truncate">
                {item.list.board.title} · {item.list.title}
              </span>
              {item.deadlineKind === "eoq" && item.quarter && (
                <Badge variant="secondary" className="text-xs h-5 px-1">
                  {t("eoqChip", { quarter: item.quarter })}
                </Badge>
              )}
            </div>
          )}
          {busy && (
            <span className="text-xs text-muted-foreground">{t("busyOnlyHint")}</span>
          )}
        </div>
        {!busy && (
          <Button
            variant="ghost"
            size="icon"
            className="shrink-0 h-6 w-6"
            onClick={() => openItem(item)}
          >
            <ExternalLink size={12} />
          </Button>
        )}
      </div>
    );
  };

  const dayPanelItems =
    view === "day"
      ? itemsForLocalDay(visibleItems, selected ?? anchor)
      : selectedDayItems;

  return (
    <div className="flex flex-col h-full p-3 sm:p-6 gap-4 sm:gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold">{t("title")}</h1>
          {loading && (
            <span className="text-sm text-muted-foreground">{tCommon("loading")}</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            onClick={() => openNewComposer(selected ?? anchor)}
            className="h-8 text-xs gap-1.5"
          >
            <Plus className="h-3.5 w-3.5" />
            {t("newEvent")}
          </Button>
          <Button
            render={<Link href="/dashboard/settings?tab=availability" />}
            nativeButton={false}
            variant="outline"
            size="sm"
            className="h-8 text-xs gap-1.5"
          >
            <Settings2 className="h-3.5 w-3.5" />
            {t("manageAvailability")}
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <CalendarFilter filters={filters} onChange={setFilters} options={filterOptions} />
        <ToggleGroup
          value={[view]}
          onValueChange={(val: string[]) => {
            const next = val.find((v) => v !== view) as CalendarView | undefined;
            if (!next) return;
            setView(next);
            setSelected(null);
            if (next === "day") setSelected(startOfLocalDay(anchor));
          }}
          className="border rounded-full bg-background p-0.5 sm:ml-auto shrink-0"
        >
          <ToggleGroupItem value="day" className="text-xs h-7 px-2.5">
            {t("viewDay")}
          </ToggleGroupItem>
          <ToggleGroupItem value="week" className="text-xs h-7 px-2.5">
            {t("viewWeek")}
          </ToggleGroupItem>
          <ToggleGroupItem value="month" className="text-xs h-7 px-2.5">
            {t("viewMonth")}
          </ToggleGroupItem>
        </ToggleGroup>
      </div>

      <div className="flex flex-col sm:flex-row gap-4 sm:gap-6 flex-1 min-h-0">
        <div className="workspace-calendar flex-1 min-w-0 flex flex-col gap-3 rounded-2xl border bg-card p-3 sm:p-4">
          <div className="flex items-center justify-between gap-2">
            <Button variant="outline" size="icon" onClick={goPrev} aria-label={t("prev")}>
              <ChevronLeft size={16} />
            </Button>
            <span className="text-base font-semibold text-center capitalize">{titleLabel}</span>
            <Button variant="outline" size="icon" onClick={goNext} aria-label={t("next")}>
              <ChevronRight size={16} />
            </Button>
          </div>

          {view === "month" && (
            <>
              <div className="grid grid-cols-7 text-center">
                {WEEKDAY_KEYS.map((key) => (
                  <div key={key} className="text-xs font-medium text-muted-foreground py-1">
                    {tWeekdays(key)}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1 flex-1">
                {monthGrid.map((date, i) => {
                  if (!date) return <div key={`empty-${i}`} />;
                  const dayItems = itemsForLocalDay(visibleItems, date);
                  const isToday = isSameDay(date, today);
                  const isSelected = selected ? isSameDay(date, selected) : false;
                  const pending = dayItems.filter((item) => !isBusyOnly(item) && !item.completed).length;
                  const done = dayItems.filter((item) => !isBusyOnly(item) && item.completed).length;
                  const busy = dayItems.filter(isBusyOnly).length;

                  return (
                    <button
                      key={date.toDateString()}
                      type="button"
                      onClick={() => setSelected(isSelected ? null : date)}
                      className={cn(
                        "flex flex-col items-center rounded-lg border p-1 sm:p-1.5 min-h-10 sm:min-h-16 transition-colors text-left",
                        isSelected
                          ? "workspace-selected-day bg-primary text-primary-foreground border-primary"
                          : isToday
                            ? "bg-primary/5 border-primary/30"
                            : "hover:bg-muted border-transparent hover:border-border",
                      )}
                    >
                      <span
                        className={cn(
                          "text-xs font-medium w-6 h-6 flex items-center justify-center rounded-full",
                          isToday && !isSelected && "bg-primary text-primary-foreground",
                        )}
                      >
                        {date.getDate()}
                      </span>
                      {dayItems.length > 0 && (
                        <div className="flex flex-col gap-0.5 w-full mt-1">
                          <span
                            className={cn(
                              "sm:hidden w-1.5 h-1.5 rounded-full mx-auto shrink-0",
                              isSelected ? "bg-primary-foreground" : "bg-primary",
                            )}
                          />
                          {pending > 0 && (
                            <span
                              className={cn(
                                "hidden sm:block text-xs leading-none px-1 py-0.5 rounded font-medium",
                                isSelected
                                  ? "bg-primary-foreground/20 text-primary-foreground"
                                  : "bg-primary/10 text-primary",
                              )}
                            >
                              {t("pendingCount", { count: pending })}
                            </span>
                          )}
                          {done > 0 && (
                            <span
                              className={cn(
                                "hidden sm:block text-xs leading-none px-1 py-0.5 rounded",
                                isSelected
                                  ? "bg-primary-foreground/10 text-primary-foreground/70"
                                  : "bg-muted-foreground/10 text-muted-foreground",
                              )}
                            >
                              {t("doneCount", { count: done })}
                            </span>
                          )}
                          {busy > 0 && (
                            <span
                              className={cn(
                                "hidden sm:block text-xs leading-none px-1 py-0.5 rounded",
                                isSelected
                                  ? "bg-primary-foreground/10 text-primary-foreground/80"
                                  : "bg-amber-500/15 text-amber-800 dark:text-amber-200",
                              )}
                            >
                              {t("busyCount", { count: busy })}
                            </span>
                          )}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {view === "week" && (
            <>
              {/* Desktop week columns */}
              <div className="hidden sm:grid grid-cols-7 gap-1 flex-1 min-h-0">
                {weekDays.map((date) => {
                  const dayItems = itemsForLocalDay(visibleItems, date);
                  const isToday = isSameDay(date, today);
                  const isSelected = selected ? isSameDay(date, selected) : false;
                  return (
                    <button
                      key={date.toDateString()}
                      type="button"
                      onClick={() => setSelected(isSelected ? null : date)}
                      className={cn(
                        "flex flex-col gap-1 rounded-lg border p-2 min-h-40 text-left align-top",
                        isSelected
                          ? "border-primary bg-primary/5"
                          : isToday
                            ? "border-primary/30 bg-primary/5"
                            : "border-border hover:bg-muted/40",
                      )}
                    >
                      <span className="text-xs font-medium text-muted-foreground">
                        {date.toLocaleDateString(dateLocale(locale), { weekday: "short" })}
                      </span>
                      <span
                        className={cn(
                          "text-sm font-semibold w-7 h-7 flex items-center justify-center rounded-full",
                          isToday && "bg-primary text-primary-foreground",
                        )}
                      >
                        {date.getDate()}
                      </span>
                      <div className="flex flex-col gap-1 overflow-y-auto">
                        {dayItems.slice(0, 4).map((item) => (
                          <span
                            key={`${item.kind}-${item.id}`}
                            className={cn(
                              "text-xs leading-snug truncate rounded px-1 py-0.5",
                              isBusyOnly(item)
                                ? "bg-muted text-muted-foreground italic"
                                : "bg-primary/10 text-primary",
                            )}
                          >
                            {displayTitle(item, t("busyBlock"))}
                          </span>
                        ))}
                        {dayItems.length > 4 && (
                          <span className="text-xs text-muted-foreground">
                            {t("moreItems", { count: dayItems.length - 4 })}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
              {/* Mobile week list */}
              <div className="sm:hidden flex flex-col gap-2">
                {weekDays.map((date) => {
                  const dayItems = itemsForLocalDay(visibleItems, date);
                  return (
                    <button
                      key={date.toDateString()}
                      type="button"
                      onClick={() => setSelected(date)}
                      className="flex items-center justify-between rounded-lg border px-3 py-2 text-left"
                    >
                      <span className="text-sm font-medium capitalize">
                        {date.toLocaleDateString(dateLocale(locale), {
                          weekday: "short",
                          day: "numeric",
                          month: "short",
                        })}
                      </span>
                      <Badge variant="secondary">{dayItems.length}</Badge>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {view === "day" && (
            <div className="flex flex-col gap-2 overflow-y-auto flex-1">
              {dayPanelItems.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t("noTasksForDay")}</p>
              ) : (
                dayPanelItems.map(renderItemRow)
              )}
            </div>
          )}
        </div>

        {view !== "day" && (
          <>
            <Separator className="sm:hidden" />
            <Separator orientation="vertical" className="hidden sm:block" />
            <div className="workspace-feature sm:w-72 sm:shrink-0 flex flex-col gap-3 rounded-2xl border p-4">
              {selected ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold capitalize truncate">
                      {selected.toLocaleDateString(dateLocale(locale), {
                        weekday: "long",
                        day: "numeric",
                        month: "long",
                      })}
                    </h2>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Badge variant="secondary">{selectedDayItems.length}</Badge>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6"
                        aria-label={t("newEvent")}
                        onClick={() => openNewComposer(selected)}
                      >
                        <Plus size={14} />
                      </Button>
                    </div>
                  </div>
                  {selectedDayItems.length === 0 ? (
                    <p className="text-sm text-muted-foreground">{t("noTasksForDay")}</p>
                  ) : (
                    <div className="flex flex-col gap-2 overflow-y-auto">
                      {selectedDayItems.map(renderItemRow)}
                    </div>
                  )}
                </>
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-center gap-2 text-muted-foreground">
                  <p className="text-sm">{t("selectDay")}</p>
                  {daysWithItems > 0 && (
                    <p className="text-xs">{t("daysWithTasks", { count: daysWithItems })}</p>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      <CalendarComposerModal
        key={composerOpen ? (editingEvent?.id ?? `new-${composerDate.toDateString()}`) : "closed"}
        open={composerOpen}
        onOpenChange={setComposerOpen}
        initialDate={composerDate}
        editingEvent={editingEvent}
        options={filterOptions}
        ownUserId={ownUserId}
        timeZone={timeZone}
        onSaved={load}
      />
    </div>
  );
}
