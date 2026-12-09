"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { dateLocale } from "@/i18n/routing";
import {
  resolveCalendarItemColor,
  type CalendarColorPrefs,
} from "@/lib/calendar/colors";
import {
  displayTitle,
  isBusyOnly,
  isEventItem,
  type CalendarItem,
} from "@/lib/calendar/items";
import { buildWeekSpanLayout } from "@/lib/calendar/spans";
import {
  formatHourColumnInZone,
  formatRangeInZone,
  getDateKeyInZone,
  getLocalDateKey,
  getMinutesInZone,
  getZoneAbbreviation,
  layoutTimedEventsForDay,
  splitDayItems,
} from "@/lib/calendar/timeZones";
import {
  WEEKDAY_KEYS,
  type WorkingHoursSchedule,
} from "@/lib/calendar/workingHours";
import { cn } from "@/lib/utils";

export type CalendarTimeGridProps = {
  mode: "week" | "day";
  days: Date[];
  items: CalendarItem[];
  colorPrefs: CalendarColorPrefs;
  timeZone: string;
  secondaryTimeZone?: string | null;
  workingHours?: WorkingHoursSchedule | null;
  selectedDate?: Date | null;
  onSelectDay?: (date: Date) => void;
  onItemClick?: (item: CalendarItem) => void;
  onSlotClick?: (dateKey: string, hour: number) => void;
  use24h?: boolean;
};

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const HOUR_HEIGHT_PX = 48;
const DEFAULT_COLLAPSED_LANES = 4;

function parseHourMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

function isWorkingHour(
  day: Date,
  hour: number,
  workingHours?: WorkingHoursSchedule | null,
): boolean {
  if (!workingHours) return true;
  const weekdayKey = WEEKDAY_KEYS[(day.getDay() + 6) % 7];
  if (!weekdayKey) return true;
  const cfg = workingHours[weekdayKey];
  if (!cfg || !cfg.enabled) return false;
  const slotStart = hour * 60;
  const slotEnd = (hour + 1) * 60;
  const workStart = parseHourMinutes(cfg.start);
  const workEnd = parseHourMinutes(cfg.end);
  return slotEnd > workStart && slotStart < workEnd;
}

function formatHourGutterLabel(hour: number, use24h: boolean): string {
  if (use24h) {
    return `${String(hour).padStart(2, "0")}:00`;
  }
  const suffix = hour < 12 ? "AM" : "PM";
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12} ${suffix}`;
}

function formatShiftTag(shift: number): string {
  if (shift === 0) return "";
  return shift > 0 ? `+${shift}d` : `${shift}d`;
}

export function CalendarTimeGrid({
  mode,
  days,
  items,
  colorPrefs,
  timeZone,
  secondaryTimeZone = null,
  workingHours = null,
  selectedDate = null,
  onSelectDay,
  onItemClick,
  onSlotClick,
  use24h = false,
}: CalendarTimeGridProps) {
  const locale = useLocale();
  const loc = dateLocale(locale);
  const t = useTranslations("calendar");
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [allDayExpanded, setAllDayExpanded] = useState(false);

  const hasCompareZone = Boolean(secondaryTimeZone && secondaryTimeZone !== timeZone);
  const effectiveSecondaryZone = hasCompareZone ? secondaryTimeZone! : null;

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    // Scroll to 08:00 on initial mount so working day is centered.
    el.scrollTop = 8 * HOUR_HEIGHT_PX;
  }, []);

  const { allDay, timed } = useMemo(
    () => splitDayItems(items, timeZone),
    [items, timeZone],
  );

  const spanLayout = useMemo(
    () =>
      buildWeekSpanLayout(
        days,
        allDay,
        allDayExpanded ? Number.POSITIVE_INFINITY : DEFAULT_COLLAPSED_LANES,
        { timeZone },
      ),
    [days, allDay, allDayExpanded, timeZone],
  );

  const hasAnyOverflow = useMemo(
    () => spanLayout.overflowByDay.some((c) => c > 0),
    [spanLayout.overflowByDay],
  );

  const now = useMemo(() => new Date(), []);
  const nowDateKey = useMemo(() => getDateKeyInZone(now, timeZone), [now, timeZone]);
  const nowMinutes = useMemo(() => getMinutesInZone(now, timeZone), [now, timeZone]);

  const primaryAbbr = useMemo(
    () => getZoneAbbreviation(days[0] ?? now, timeZone, loc),
    [days, now, timeZone, loc],
  );
  const secondaryAbbr = useMemo(
    () =>
      effectiveSecondaryZone
        ? getZoneAbbreviation(days[0] ?? now, effectiveSecondaryZone, loc)
        : null,
    [days, now, effectiveSecondaryZone, loc],
  );

  const timedLayoutsByDay = useMemo(() => {
    return days.map((day) => {
      const dateKey = getLocalDateKey(day);
      const dayTimed = timed.filter((item) => {
        const startKey = item.startDate ? getDateKeyInZone(item.startDate, timeZone) : "";
        const endKey = item.dueDate ? getDateKeyInZone(item.dueDate, timeZone) : "";
        if (!startKey && !endKey) return false;
        const a = startKey || endKey;
        const b = endKey || startKey;
        return a <= dateKey && dateKey <= b;
      });
      return layoutTimedEventsForDay(dayTimed, timeZone, dateKey);
    });
  }, [days, timed, timeZone]);

  const selectedKey = selectedDate ? getLocalDateKey(selectedDate) : null;

  return (
    <div
      className="flex flex-col flex-1 min-h-0 rounded-xl border bg-background overflow-hidden"
      data-testid={`calendar-time-grid-${mode}`}
    >
      <div className="overflow-x-auto flex-1 flex flex-col min-h-0">
        <div className={cn("flex flex-col flex-1 min-h-0", mode === "week" ? "min-w-[680px]" : "min-w-0")}>
          {/* Sticky Header + All-day / Multi-day Span Strip */}
          <div className="sticky top-0 z-20 bg-card border-b">
            {/* Day Column Headers */}
            <div className="flex border-b border-border/60">
              <div
                className={cn(
                  "shrink-0 border-r border-border/60 flex items-center justify-end gap-1 px-2 py-2 text-xs font-medium text-muted-foreground",
                  hasCompareZone ? "w-28" : "w-16",
                )}
              >
                {secondaryAbbr && (
                  <span className="truncate text-muted-foreground/80" title={effectiveSecondaryZone ?? undefined}>
                    {secondaryAbbr}
                  </span>
                )}
                {secondaryAbbr && <span aria-hidden="true">/</span>}
                <span className="truncate" title={timeZone}>
                  {primaryAbbr}
                </span>
              </div>
              <div
                className="flex-1 grid"
                style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}
              >
                {days.map((day) => {
                  const dateKey = getLocalDateKey(day);
                  const isToday = dateKey === nowDateKey;
                  const isSelected = selectedKey === dateKey;
                  return (
                    <button
                      key={dateKey}
                      type="button"
                      onClick={() => onSelectDay?.(day)}
                      className={cn(
                        "flex items-center justify-center gap-1.5 py-2 px-2 border-r last:border-r-0 border-border/60 text-xs transition-colors cursor-pointer",
                        isSelected
                          ? "bg-primary/10 text-primary font-semibold"
                          : isToday
                            ? "bg-primary/5 font-semibold"
                            : "hover:bg-muted/50",
                      )}
                    >
                      <span className="text-muted-foreground uppercase">
                        {day.toLocaleDateString(loc, { weekday: "short" })}
                      </span>
                      <span
                        className={cn(
                          "size-6 rounded-full flex items-center justify-center text-xs font-semibold",
                          isToday && "bg-primary text-primary-foreground",
                        )}
                      >
                        {day.getDate()}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* All-day / Multi-day Continuous Span Strip */}
            {(spanLayout.bars.length > 0 || hasAnyOverflow || allDayExpanded) && (
              <div className="flex bg-muted/20">
                <div
                  className={cn(
                    "shrink-0 border-r border-border/60 px-2 py-1.5 flex items-start justify-end text-xs text-muted-foreground",
                    hasCompareZone ? "w-28" : "w-16",
                  )}
                >
                  <span className="truncate">{t("composerAllDay")}</span>
                </div>
                <div className="flex-1 flex flex-col gap-1 p-1">
                  {spanLayout.bars.length > 0 && (
                    <div
                      className="grid gap-1"
                      style={{
                        gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))`,
                      }}
                    >
                      {spanLayout.bars.map((bar) => {
                        const busy = isBusyOnly(bar.item);
                        const title = displayTitle(bar.item, t("busyBlock"));
                        const color = resolveCalendarItemColor(bar.item, colorPrefs);
                        const firstLabel =
                          !busy && bar.item.kind === "tickets" ? bar.item.labels?.[0] : undefined;
                        const statusLabel = busy
                          ? null
                          : bar.item.kind === "tickets"
                            ? bar.item.list.title
                            : isEventItem(bar.item) && bar.item.itemType === "task"
                              ? bar.item.completed
                                ? t("statusDone")
                                : t("statusPending")
                              : null;

                        return (
                          <button
                            key={`span-${bar.item.kind}-${bar.item.id}-${bar.colStart}`}
                            type="button"
                            onClick={() => onItemClick?.(bar.item)}
                            style={{
                              gridColumn: `${bar.colStart + 1} / span ${bar.colSpan}`,
                              gridRow: bar.lane + 1,
                              ...(busy
                                ? {}
                                : {
                                    backgroundColor: color.surfaceBg,
                                    borderTopColor: color.borderColor,
                                    borderRightColor: color.borderColor,
                                    borderBottomColor: color.borderColor,
                                    borderLeftColor: color.accentColor,
                                    color: color.textColor,
                                  }),
                            }}
                            className={cn(
                              "flex items-center gap-1.5 px-2 py-1 text-xs border text-left min-w-0 transition-opacity hover:opacity-90 cursor-pointer",
                              bar.isStartClipped ? "rounded-l-none border-l" : "rounded-l-md border-l-[3px]",
                              bar.isEndClipped ? "rounded-r-none" : "rounded-r-md",
                              busy && "bg-muted border-border text-muted-foreground italic",
                            )}
                          >
                            {firstLabel && (
                              <span
                                className="size-2 rounded-full shrink-0"
                                style={{ backgroundColor: firstLabel.color }}
                                title={firstLabel.title}
                              />
                            )}
                            <span
                              className={cn(
                                "truncate font-medium flex-1",
                                !busy && "completed" in bar.item && bar.item.completed && "line-through opacity-70",
                              )}
                            >
                              {title}
                            </span>
                            {statusLabel && (
                              <span className="text-xs text-muted-foreground shrink-0 truncate max-w-24">
                                {statusLabel}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {(hasAnyOverflow || allDayExpanded) && (
                    <div
                      className="grid gap-1"
                      style={{
                        gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))`,
                      }}
                    >
                      {days.map((day, idx) => {
                        const overflow = spanLayout.overflowByDay[idx] ?? 0;
                        return (
                          <div key={getLocalDateKey(day)} className="px-1">
                            {overflow > 0 && (
                              <button
                                type="button"
                                onClick={() => setAllDayExpanded(true)}
                                className="text-xs text-muted-foreground hover:text-foreground font-medium cursor-pointer"
                              >
                                {t("moreItems", { count: overflow })}
                              </button>
                            )}
                            {overflow === 0 && allDayExpanded && idx === 0 && (
                              <button
                                type="button"
                                onClick={() => setAllDayExpanded(false)}
                                className="text-xs text-muted-foreground hover:text-foreground font-medium cursor-pointer"
                              >
                                {t("showLess")}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* 24-hour Vertical Time Grid */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto max-h-[640px]">
            <div className="flex relative" style={{ height: `${24 * HOUR_HEIGHT_PX}px` }}>
              {/* Left Hour Gutters */}
              <div
                className={cn(
                  "shrink-0 border-r border-border/60 flex bg-card/50",
                  hasCompareZone ? "w-28" : "w-16",
                )}
              >
                {effectiveSecondaryZone && (
                  <div className="w-14 border-r border-border/40 flex flex-col">
                    {HOURS.map((hour) => {
                      const info = formatHourColumnInZone(
                        days[0] ?? now,
                        hour,
                        timeZone,
                        effectiveSecondaryZone,
                        use24h,
                        loc,
                      );
                      const shift = formatShiftTag(info.dayShift);
                      return (
                        <div
                          key={`sec-${hour}`}
                          style={{ height: `${HOUR_HEIGHT_PX}px` }}
                          className="flex flex-col items-end justify-start pr-1.5 pt-0.5 text-xs text-muted-foreground/80 border-b border-border/30 leading-tight"
                        >
                          <span className="truncate">{info.label}</span>
                          {shift && <span className="text-xs text-muted-foreground/70">{shift}</span>}
                        </div>
                      );
                    })}
                  </div>
                )}
                <div className={cn("flex flex-col", hasCompareZone ? "w-14" : "w-16")}>
                  {HOURS.map((hour) => (
                    <div
                      key={`pri-${hour}`}
                      style={{ height: `${HOUR_HEIGHT_PX}px` }}
                      className="flex items-start justify-end pr-2 pt-0.5 text-xs text-muted-foreground border-b border-border/30"
                    >
                      {formatHourGutterLabel(hour, use24h)}
                    </div>
                  ))}
                </div>
              </div>

              {/* Day Columns */}
              <div
                className="flex-1 grid"
                style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}
              >
                {days.map((day, dayIdx) => {
                  const dateKey = getLocalDateKey(day);
                  const isToday = dateKey === nowDateKey;
                  const timedLayout = timedLayoutsByDay[dayIdx] ?? [];

                  return (
                    <div
                      key={dateKey}
                      className="relative border-r last:border-r-0 border-border/60"
                    >
                      {/* Clickable Hour Rows */}
                      {HOURS.map((hour) => {
                        const working = isWorkingHour(day, hour, workingHours);
                        const hourLabel = formatHourGutterLabel(hour, use24h);
                        return (
                          <button
                            key={hour}
                            type="button"
                            onClick={() => onSlotClick?.(dateKey, hour)}
                            aria-label={t("timeSlotAria", { time: hourLabel, date: dateKey })}
                            style={{ height: `${HOUR_HEIGHT_PX}px` }}
                            className={cn(
                              "block w-full border-b border-border/40 text-left transition-colors hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring cursor-pointer",
                              working ? "bg-background" : "bg-muted/35",
                            )}
                          />
                        );
                      })}

                      {/* Current Time Indicator */}
                      {isToday && (
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-x-0 z-10 flex items-center"
                          style={{ top: `${(nowMinutes / 1440) * 100}%` }}
                        >
                          <span className="size-2 -ml-1 rounded-full bg-destructive shrink-0" />
                          <span className="h-0.5 flex-1 bg-destructive" />
                        </div>
                      )}

                      {/* Timed Event Cards */}
                      {timedLayout.map((entry) => {
                        const item = entry.item;
                        const busy = isBusyOnly(item);
                        const title = displayTitle(item, t("busyBlock"));
                        const color = resolveCalendarItemColor(item, colorPrefs);
                        const primaryRange =
                          item.startDate && item.dueDate
                            ? formatRangeInZone(item.startDate, item.dueDate, timeZone, {
                                use24h,
                                locale: loc,
                                referenceDateKey: dateKey,
                              })
                            : null;

                        let extraZoneLine: string | null = null;
                        if (!busy && item.startDate && item.dueDate) {
                          const targetZone =
                            effectiveSecondaryZone ??
                            (isEventItem(item)
                              ? (item.guests.find((g) => g.timeZone && g.timeZone !== timeZone)
                                  ?.timeZone ??
                                (item.owner.timeZone && item.owner.timeZone !== timeZone
                                  ? item.owner.timeZone
                                  : null))
                              : null);
                          if (targetZone) {
                            const r = formatRangeInZone(item.startDate, item.dueDate, targetZone, {
                              use24h,
                              locale: loc,
                              referenceTimeZone: timeZone,
                            });
                            const abbr = getZoneAbbreviation(item.startDate, targetZone, loc);
                            const shift = formatShiftTag(r.dayShift);
                            extraZoneLine = `${r.label} ${abbr}${shift ? ` (${shift})` : ""}`;
                          }
                        }

                        const widthPct = 100 / entry.totalCols;
                        const leftPct = entry.col * widthPct;

                        return (
                          <button
                            key={`timed-${item.kind}-${item.id}`}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onItemClick?.(item);
                            }}
                            style={{
                              top: `${entry.topPct}%`,
                              height: `${entry.heightPct}%`,
                              left: `calc(${leftPct}% + 2px)`,
                              width: `calc(${widthPct}% - 4px)`,
                              ...(busy
                                ? {}
                                : {
                                    backgroundColor: color.surfaceBg,
                                    borderTopColor: color.borderColor,
                                    borderRightColor: color.borderColor,
                                    borderBottomColor: color.borderColor,
                                    borderLeftColor: color.accentColor,
                                    color: color.textColor,
                                  }),
                            }}
                            className={cn(
                              "absolute z-10 flex flex-col justify-start overflow-hidden rounded-md border border-l-[3px] px-1.5 py-1 text-left text-xs shadow-xs transition-opacity hover:opacity-95 cursor-pointer",
                              busy && "bg-muted border-border text-muted-foreground italic",
                            )}
                          >
                            <span
                              className={cn(
                                "font-medium truncate leading-tight",
                                !busy && "completed" in item && item.completed && "line-through opacity-70",
                              )}
                            >
                              {title}
                            </span>
                            {primaryRange?.label && (
                              <span className="text-xs text-muted-foreground truncate leading-tight">
                                {primaryRange.label}
                              </span>
                            )}
                            {extraZoneLine && (
                              <span className="text-xs text-muted-foreground/85 truncate leading-tight">
                                {extraZoneLine}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
