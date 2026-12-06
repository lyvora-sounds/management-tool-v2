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
import { dateLocale } from "@/i18n/routing";
import { apiFetch } from "@/lib/apiClient";
import { displayBusyTitle, normalizeCalendarBusyRow } from "@/lib/availability/busy";
import type { CalendarKind } from "@/lib/availability/types";
import {
  CalendarBusy,
  CalendarDayItem,
  CalendarTask,
} from "./calendar.types";

const WEEKDAY_KEYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
const MONTH_KEYS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11"] as const;

function isSameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function toLocalDate(iso: string) {
  const d = new Date(iso);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function itemDayKeys(item: CalendarDayItem): string[] {
  if (item.type === "ticket") {
    return [toLocalDate(item.item.dueDate).toDateString()];
  }
  const start = toLocalDate(item.item.startDate);
  const end = toLocalDate(item.item.dueDate);
  const keys: string[] = [];
  const cursor = new Date(start);
  while (cursor <= end) {
    keys.push(cursor.toDateString());
    cursor.setDate(cursor.getDate() + 1);
  }
  return keys.length ? keys : [start.toDateString()];
}

function buildGrid(year: number, month: number): (Date | null)[] {
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const grid: (Date | null)[] = [];
  for (let i = 0; i < startOffset; i++) grid.push(null);
  for (let d = 1; d <= lastDay.getDate(); d++) grid.push(new Date(year, month, d));
  while (grid.length % 7 !== 0) grid.push(null);
  return grid;
}

function parseCalendarPayload(data: unknown): CalendarDayItem[] {
  if (!Array.isArray(data)) return [];
  const items: CalendarDayItem[] = [];
  for (const raw of data) {
    if (!raw || typeof raw !== "object") continue;
    const row = raw as Record<string, unknown>;
    if (row.busyOnly === true || row.kind === "events" || row.kind === "other") {
      const busy = normalizeCalendarBusyRow(row);
      if (busy && busy.busyOnly) {
        items.push({
          type: "busy",
          item: {
            id: busy.id,
            kind: busy.kind,
            busyOnly: true,
            startDate: busy.startDate,
            dueDate: busy.dueDate,
            calendarKind: busy.calendarKind,
          } satisfies CalendarBusy,
        });
      } else if (busy && !busy.busyOnly) {
        // Owner-visible event: still treat as busy chip without ticket navigation.
        items.push({
          type: "busy",
          item: {
            id: busy.id,
            kind: busy.kind,
            busyOnly: true,
            startDate: busy.startDate,
            dueDate: busy.dueDate,
            calendarKind: busy.calendarKind,
          },
        });
      }
      continue;
    }
    if (typeof row.id !== "string" || typeof row.title !== "string" || typeof row.dueDate !== "string") {
      continue;
    }
    const list = row.list as CalendarTask["list"] | undefined;
    if (!list?.board?.id) continue;
    items.push({
      type: "ticket",
      item: {
        id: row.id,
        title: row.title,
        completed: Boolean(row.completed),
        dueDate: row.dueDate,
        startDate: typeof row.startDate === "string" ? row.startDate : null,
        kind: "tickets",
        calendarKind: "work",
        list,
      },
    });
  }
  return items;
}

export default function CalendarPage() {
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations("calendar");
  const tAvail = useTranslations("availability");
  const tCommon = useTranslations("common");
  const tWeekdays = useTranslations("weekdays");
  const tMonths = useTranslations("months");
  const today = new Date();

  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());
  const [items, setItems] = useState<CalendarDayItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<Date | null>(null);
  const [showWork, setShowWork] = useState(true);
  const [showFun, setShowFun] = useState(true);

  const fetchTasks = useCallback((y: number, m: number) => {
    setLoading(true);
    // Request tickets + events so discrete busy rows appear when the API supports them.
    apiFetch(`/api/calendar?year=${y}&month=${m + 1}&kinds=tickets,events,other`)
      .then(async (r) => {
        if (r.status === 400) {
          // Legacy calendar may reject kinds — fall back.
          const legacy = await apiFetch(`/api/calendar?year=${y}&month=${m + 1}`);
          return legacy.json();
        }
        return r.json();
      })
      .then((data) => setItems(parseCalendarPayload(data)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const timeout = setTimeout(() => fetchTasks(year, month), 0);
    return () => clearTimeout(timeout);
  }, [year, month, fetchTasks]);

  const filteredItems = useMemo(() => {
    const kinds = new Set<CalendarKind>();
    if (showWork) kinds.add("work");
    if (showFun) kinds.add("fun");
    return items.filter((entry) => {
      const kind = entry.item.calendarKind ?? "work";
      return kinds.has(kind);
    });
  }, [items, showWork, showFun]);

  const prevMonth = () => {
    setSelected(null);
    if (month === 0) {
      setYear((y) => y - 1);
      setMonth(11);
    } else setMonth((m) => m - 1);
  };

  const nextMonth = () => {
    setSelected(null);
    if (month === 11) {
      setYear((y) => y + 1);
      setMonth(0);
    } else setMonth((m) => m + 1);
  };

  const itemsByDay = filteredItems.reduce<Record<string, CalendarDayItem[]>>((acc, entry) => {
    for (const key of itemDayKeys(entry)) {
      if (!acc[key]) acc[key] = [];
      acc[key].push(entry);
    }
    return acc;
  }, {});

  const selectedDayItems = selected ? (itemsByDay[selected.toDateString()] ?? []) : [];
  const grid = buildGrid(year, month);
  const daysWithItemsCount = Object.keys(itemsByDay).length;

  return (
    <div className="flex flex-col h-full p-3 sm:p-6 gap-4 sm:gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <div className="flex items-center gap-2">
          {loading && <span className="text-sm text-muted-foreground">{tCommon("loading")}</span>}
          <Button
            render={<Link href="/dashboard/settings?tab=availability" />}
            nativeButton={false}
            variant="outline"
            size="sm"
          >
            <Settings2 className="h-4 w-4" />
            {t("manageAvailability")}
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setShowWork((v) => !v)}
          className={cn(
            "text-xs px-3 py-1.5 rounded-md border",
            showWork ? "bg-primary text-primary-foreground border-primary" : "bg-background",
          )}
        >
          {tAvail("kindWork")}
        </button>
        <button
          type="button"
          onClick={() => setShowFun((v) => !v)}
          className={cn(
            "text-xs px-3 py-1.5 rounded-md border",
            showFun ? "bg-primary text-primary-foreground border-primary" : "bg-background",
          )}
        >
          {tAvail("kindFun")}
        </button>
        <span className="text-xs text-muted-foreground self-center">{t("busyOnlyHint")}</span>
      </div>

      <div className="flex flex-col sm:flex-row gap-4 sm:gap-6 flex-1 min-h-0">
        <div className="workspace-calendar flex-1 min-w-0 flex flex-col gap-3 rounded-2xl border bg-card p-3 sm:p-4">
          <div className="flex items-center justify-between">
            <Button variant="outline" size="icon" onClick={prevMonth}>
              <ChevronLeft size={16} />
            </Button>
            <span className="text-base font-semibold">
              {tMonths(MONTH_KEYS[month])} {year}
            </span>
            <Button variant="outline" size="icon" onClick={nextMonth}>
              <ChevronRight size={16} />
            </Button>
          </div>

          <div className="grid grid-cols-7 text-center">
            {WEEKDAY_KEYS.map((key) => (
              <div key={key} className="text-xs font-medium text-muted-foreground py-1">
                {tWeekdays(key)}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 flex-1">
            {grid.map((date, i) => {
              if (!date) return <div key={`empty-${i}`} />;

              const key = date.toDateString();
              const dayItems = itemsByDay[key] ?? [];
              const isToday = isSameDay(date, today);
              const isSelected = selected ? isSameDay(date, selected) : false;
              const pending = dayItems.filter((e) => e.type === "ticket" && !e.item.completed).length;
              const done = dayItems.filter((e) => e.type === "ticket" && e.item.completed).length;
              const busy = dayItems.filter((e) => e.type === "busy").length;

              return (
                <button
                  key={key}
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
        </div>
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
                  {selectedDayItems.map((entry) => {
                    if (entry.type === "busy") {
                      return (
                        <div
                          key={`busy-${entry.item.id}`}
                          className="flex items-start gap-2 rounded-lg border border-dashed p-2.5 bg-muted/40"
                          title={t("busyOnlyHint")}
                        >
                          <div className="flex flex-col min-w-0 flex-1 gap-0.5">
                            <span className="text-sm leading-snug font-medium">
                              {displayBusyTitle(entry.item, t("busy"))}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {(entry.item.calendarKind ?? "work") === "fun"
                                ? tAvail("kindFun")
                                : tAvail("kindWork")}
                              {" · "}
                              {t("busyOnlyHint")}
                            </span>
                          </div>
                        </div>
                      );
                    }
                    const task = entry.item;
                    return (
                      <div
                        key={task.id}
                        className="flex items-start gap-2 rounded-lg border p-2.5 bg-background"
                      >
                        {task.completed ? (
                          <CheckCircle2 size={15} className="text-primary shrink-0 mt-0.5" />
                        ) : (
                          <Circle size={15} className="text-muted-foreground shrink-0 mt-0.5" />
                        )}
                        <div className="flex flex-col min-w-0 flex-1 gap-0.5">
                          <span
                            className={cn(
                              "text-sm leading-snug",
                              task.completed && "line-through text-muted-foreground",
                            )}
                          >
                            {task.title}
                          </span>
                          <div className="flex items-center gap-1">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: task.list.board.color ?? "#6366f1" }}
                            />
                            <span className="text-xs text-muted-foreground truncate">
                              {task.list.board.title} · {task.list.title}
                            </span>
                          </div>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="shrink-0 h-6 w-6"
                          onClick={() =>
                            router.push(`/board/${task.list.board.id}?taskId=${task.id}`)
                          }
                        >
                          <ExternalLink size={12} />
                        </Button>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-center gap-2 text-muted-foreground">
              <p className="text-sm">{t("selectDay")}</p>
              {daysWithItemsCount > 0 && (
                <p className="text-xs">{t("daysWithTasks", { count: daysWithItemsCount })}</p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
