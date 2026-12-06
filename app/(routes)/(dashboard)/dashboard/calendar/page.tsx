"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Circle,
  ExternalLink,
  Settings2,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { dateLocale } from "@/i18n/routing";
import { fetchCalendarItems } from "@/lib/calendar/fetch";
import {
  displayTitle,
  isBusyOnly,
  itemsForLocalDay,
  type CalendarItem,
  type CalendarKind,
} from "@/lib/calendar/items";
import {
  daysInRange,
  rangeForView,
  shiftAnchor,
  startOfLocalDay,
  type CalendarView,
} from "@/lib/calendar/range";
import { filterByCalendarKind } from "@/lib/availability/busy";
import type { CalendarKind as CalendarFlavor } from "@/lib/availability/types";

const WEEKDAY_KEYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
const MONTH_KEYS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11"] as const;
const ALL_KINDS: CalendarKind[] = ["tickets", "events", "other"];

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
  const [kinds, setKinds] = useState<CalendarKind[]>(["tickets"]);
  // Work / fun calendars (CAL-E02). Both shown by default.
  const [showWork, setShowWork] = useState(true);
  const [showFun, setShowFun] = useState(true);
  const [items, setItems] = useState<CalendarItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<Date | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    fetchCalendarItems({ view, anchor, timeZone, kinds })
      .then(setItems)
      .finally(() => setLoading(false));
  }, [view, anchor, timeZone, kinds]);

  useEffect(() => {
    const timeout = setTimeout(load, 0);
    return () => clearTimeout(timeout);
  }, [load]);

  // Rows without a calendar kind count as work, matching filterByCalendarKind.
  const flavorSet = useMemo(() => {
    const set = new Set<CalendarFlavor>();
    if (showWork) set.add("work");
    if (showFun) set.add("fun");
    return set;
  }, [showWork, showFun]);
  const visibleItems = useMemo<CalendarItem[]>(
    () => filterByCalendarKind(items, flavorSet),
    [items, flavorSet],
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

  const toggleKind = (kind: CalendarKind) => {
    setKinds((prev) => {
      if (prev.includes(kind)) {
        const next = prev.filter((k) => k !== kind);
        return next.length === 0 ? prev : next;
      }
      return [...prev, kind];
    });
  };

  const openItem = (item: CalendarItem) => {
    if (isBusyOnly(item)) return;
    router.push(`/board/${item.list.board.id}?taskId=${item.id}`);
  };

  const renderItemRow = (item: CalendarItem) => {
    const busy = isBusyOnly(item);
    const title = displayTitle(item, t("busyBlock"));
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
    <div className="flex flex-col h-full p-3 sm:p-6 gap-4 sm:gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <ToggleGroup
            value={[view]}
            onValueChange={(val: string[]) => {
              const next = val.find((v) => v !== view) as CalendarView | undefined;
              if (!next) return;
              setView(next);
              setSelected(null);
              if (next === "day") setSelected(startOfLocalDay(anchor));
            }}
            className="border rounded-lg bg-background p-0.5"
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
          <Button
            render={<Link href="/dashboard/settings?tab=availability" />}
            nativeButton={false}
            variant="outline"
            size="sm"
          >
            <Settings2 className="h-4 w-4" />
            {t("manageAvailability")}
          </Button>
          {loading && (
            <span className="text-sm text-muted-foreground">{tCommon("loading")}</span>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {ALL_KINDS.map((kind) => {
          const active = kinds.includes(kind);
          return (
            <button
              key={kind}
              type="button"
              onClick={() => toggleKind(kind)}
              className={cn(
                "text-xs rounded-md border px-2.5 py-1 transition-colors",
                active
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-background text-muted-foreground hover:bg-muted",
              )}
              aria-pressed={active}
            >
              {t(`filter_${kind}`)}
            </button>
          );
        })}
        <span className="hidden sm:block mx-1 h-4 w-px bg-border" aria-hidden="true" />
        <button
          type="button"
          onClick={() => setShowWork((v) => !v)}
          className={cn(
            "text-xs rounded-md border px-2.5 py-1 transition-colors",
            showWork
              ? "bg-primary text-primary-foreground border-primary"
              : "bg-background text-muted-foreground hover:bg-muted",
          )}
          aria-pressed={showWork}
        >
          {tAvail("kindWork")}
        </button>
        <button
          type="button"
          onClick={() => setShowFun((v) => !v)}
          className={cn(
            "text-xs rounded-md border px-2.5 py-1 transition-colors",
            showFun
              ? "bg-primary text-primary-foreground border-primary"
              : "bg-background text-muted-foreground hover:bg-muted",
          )}
          aria-pressed={showFun}
        >
          {tAvail("kindFun")}
        </button>
        <span className="text-xs text-muted-foreground self-center">{t("busyOnlyHint")}</span>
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
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold capitalize">
                      {selected.toLocaleDateString(dateLocale(locale), {
                        weekday: "long",
                        day: "numeric",
                        month: "long",
                      })}
                    </h2>
                    <Badge variant="secondary">{selectedDayItems.length}</Badge>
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
    </div>
  );
}
