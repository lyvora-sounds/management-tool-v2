"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarClock,
  Check,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Circle,
  ExternalLink,
  Loader2,
  MapPin,
  MoreHorizontal,
  Palette,
  Pencil,
  Plus,
  Settings2,
  Users,
  Video,
  X,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { apiFetch } from "@/lib/apiClient";
import { readApiError, resolveTaskErrorMessage } from "@/lib/statusTheme";
import { dateLocale } from "@/i18n/routing";
import { calendarNavShortcutFor } from "@/lib/shortcuts";
import { useShortcutsEnabled } from "@/lib/useShortcutsEnabled";
import { useBoardsStore } from "@/store/useBoardsStore";
import {
  defaultCalendarColorPrefs,
  fetchCalendarColorPrefs,
  resolveCalendarItemColor,
  saveCalendarColorPrefs,
  type CalendarColorPrefs,
} from "@/lib/calendar/colors";
import {
  fetchCalendarEvents,
  fetchGoogleCalendarEvents,
  fetchCalendarFilterOptions,
  fetchCalendarItems,
  updateCalendarEvent,
  type CalendarFilterApiOptions,
} from "@/lib/calendar/fetch";
import {
  displayTitle,
  isBusyOnly,
  isEventItem,
  isGoogleItem,
  type CalendarEventItem,
  type CalendarItem,
  type CalendarKind,
  type CalendarTaskItem,
} from "@/lib/calendar/items";
import {
  detectMeetingProvider,
  formatShortLocationUrl,
  meetingProviderLabel,
  parseHttpUrl,
} from "@/lib/calendar/meetingUrl";
import {
  EMPTY_CALENDAR_FILTERS,
  applyCalendarFilters,
  mergeCalendarFilterOptions,
  type CalendarFilters,
} from "@/lib/calendar/filters";
import {
  daysInRange,
  endOfWeekMonday,
  isDateInViewPeriod,
  rangeForView,
  shiftAnchor,
  startOfLocalDay,
  startOfWeekMonday,
  type CalendarView,
} from "@/lib/calendar/range";
import { buildWeekSpanLayout } from "@/lib/calendar/spans";
import {
  formatRangeInZone,
  getDateKeyInZone,
  getLocalDateKey,
  getZoneAbbreviation,
  isValidTimeZone,
  listCommonTimeZones,
  viewerTimeZone,
} from "@/lib/calendar/timeZones";
import {
  fetchWorkingHours,
  type WorkingHoursSchedule,
} from "@/lib/calendar/workingHours";
import { CalendarColorsPopover } from "./CalendarColorsPopover";
import { CalendarComposerModal, type ComposerSavedResult } from "./CalendarComposerModal";
import { CalendarFilter } from "./CalendarFilter";
import { CalendarTimeGrid } from "./CalendarTimeGrid";
import { CalendarTimeZonePopover } from "./CalendarTimeZonePopover";

const WEEKDAY_KEYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
const MONTH_KEYS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11"] as const;
/** GET /v1/calendar only serves tickets (parseKinds defaults to them), so this never changes. */
const CALENDAR_KINDS: CalendarKind[] = ["tickets"];
const MONTH_MAX_LANES = 3;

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

function parseDateKeyToLocalDate(dateKey: string): Date | null {
  const [y, m, d] = dateKey.split("-").map(Number);
  if (!y || !m || !d) return null;
  const parsed = new Date(y, m - 1, d);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatShiftTag(shift: number): string {
  if (shift === 0) return "";
  return shift > 0 ? `+${shift}d` : `${shift}d`;
}

function itemsForDayInZone(items: CalendarItem[], day: Date, timeZone: string): CalendarItem[] {
  const dayKey = getLocalDateKey(day);
  return items.filter((item) => {
    const start = item.startDate ? new Date(item.startDate) : null;
    const due = item.dueDate ? new Date(item.dueDate) : null;
    const rawStart =
      start && !Number.isNaN(start.getTime())
        ? start
        : due && !Number.isNaN(due.getTime())
          ? due
          : null;
    const rawEnd =
      due && !Number.isNaN(due.getTime())
        ? due
        : start && !Number.isNaN(start.getTime())
          ? start
          : null;
    if (!rawStart || !rawEnd) return false;
    const orderedStart = rawStart.getTime() <= rawEnd.getTime() ? rawStart : rawEnd;
    const orderedEnd = rawStart.getTime() <= rawEnd.getTime() ? rawEnd : rawStart;
    const startKey = getDateKeyInZone(orderedStart, timeZone);
    const endKey = getDateKeyInZone(orderedEnd, timeZone);
    return startKey <= dayKey && dayKey <= endKey;
  });
}

function formatEventTimeRangeInZone(
  item: CalendarEventItem,
  timeZone: string,
  loc: string,
  allDayLabel: string,
): { label: string; abbr: string; shiftTag: string } {
  if (item.allDay) {
    return { label: allDayLabel, abbr: "", shiftTag: "" };
  }
  const formatted = formatRangeInZone(item.startDate, item.dueDate, timeZone, {
    locale: loc,
  });
  const abbr = getZoneAbbreviation(item.startDate, timeZone, loc);
  return {
    label: formatted.label,
    abbr,
    shiftTag: formatShiftTag(formatted.dayShift),
  };
}

export default function CalendarPage() {
  const router = useRouter();
  const locale = useLocale();
  const loc = dateLocale(locale);
  const t = useTranslations("calendar");
  const tTask = useTranslations("task");
  const tCommon = useTranslations("common");
  const tWeekdays = useTranslations("weekdays");
  const tMonths = useTranslations("months");
  const today = useMemo(() => startOfLocalDay(new Date()), []);

  const [colorPrefs, setColorPrefs] = useState<CalendarColorPrefs>(() =>
    defaultCalendarColorPrefs(viewerTimeZone()),
  );
  const [workingHours, setWorkingHours] = useState<WorkingHoursSchedule | null>(null);
  const [comparePersonId, setComparePersonId] = useState<string | null>(null);

  const timeZone = colorPrefs.timeZone;
  const secondaryTimeZone = colorPrefs.secondaryTimeZone;

  const [view, setView] = useState<CalendarView>("month");
  const [anchor, setAnchor] = useState<Date>(() => startOfLocalDay(new Date()));
  // GET /v1/calendar only ever returns tickets, while GET /v1/calendar/events serves calendar events & tasks.
  const [filters, setFilters] = useState<CalendarFilters>(EMPTY_CALENDAR_FILTERS);
  const [items, setItems] = useState<CalendarItem[]>([]);
  // The person's own Google events: read-only, only when they opted in (Settings → Account → Google Calendar).
  const [googleOn, setGoogleOn] = useState(false);
  const [googleItems, setGoogleItems] = useState<CalendarItem[]>([]);
  const [apiOptions, setApiOptions] = useState<CalendarFilterApiOptions | null>(null);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<Date | null>(null);
  const [highlightedItemId, setHighlightedItemId] = useState<string | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerDate, setComposerDate] = useState<Date>(() => startOfLocalDay(new Date()));
  const [composerStartTime, setComposerStartTime] = useState<string | undefined>(undefined);
  const [composerEndTime, setComposerEndTime] = useState<string | undefined>(undefined);
  const [editingEvent, setEditingEvent] = useState<CalendarEventItem | null>(null);
  const [colorsOpen, setColorsOpen] = useState(false);
  const [expandedMonthWeeks, setExpandedMonthWeeks] = useState<Map<number, number>>(
    () => new Map(),
  );
  const moreMenuTriggerRef = useRef<HTMLButtonElement | null>(null);
  const shortcutsOn = useShortcutsEnabled();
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
    apiFetch("/api/integrations/google-calendar")
      .then(async (res) => {
        if (!res.ok) return;
        const body = (await res.json()) as { configured?: boolean; connected?: boolean; readEvents?: boolean };
        if (active) setGoogleOn(body.configured === true && body.connected === true && body.readEvents === true);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  // Asked on its own so a slow Google never holds back the tickets. The month grid shows the days around the month.
  useEffect(() => {
    if (!googleOn) return;
    let active = true;
    const visible = rangeForView(view, anchor);
    fetchGoogleCalendarEvents({ from: startOfWeekMonday(visible.from), to: endOfWeekMonday(visible.to) }).then((events) => {
      if (active) setGoogleItems(events);
    });
    return () => {
      active = false;
    };
  }, [googleOn, view, anchor]);

  const allItems = useMemo<CalendarItem[]>(() => [...items, ...(googleOn ? googleItems : [])], [items, googleItems, googleOn]);

  useEffect(() => {
    let active = true;
    fetchCalendarFilterOptions().then((opts) => {
      if (active && opts) setApiOptions(opts);
    });
    fetchCalendarColorPrefs().then((prefs) => {
      if (active && prefs) setColorPrefs(prefs);
    });
    fetchWorkingHours().then((wh) => {
      if (active && wh) setWorkingHours(wh.workingHours);
    });
    return () => {
      active = false;
    };
  }, []);

  const filterOptions = useMemo(
    () => mergeCalendarFilterOptions(allItems, storeBoards, apiOptions),
    [allItems, storeBoards, apiOptions],
  );

  // Rows without a calendar kind count as work (see applyCalendarFilters).
  const visibleItems = useMemo<CalendarItem[]>(
    () => applyCalendarFilters(allItems, filters, filterOptions),
    [allItems, filters, filterOptions],
  );

  const personTimeZoneMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of filterOptions.people) {
      if (p.timeZone && isValidTimeZone(p.timeZone)) {
        map.set(p.id, p.timeZone);
      }
    }
    return map;
  }, [filterOptions.people]);

  const commonTimeZones = useMemo(
    () =>
      listCommonTimeZones([
        colorPrefs.timeZone,
        colorPrefs.secondaryTimeZone,
        ...filterOptions.people.map((p) => p.timeZone),
      ]),
    [colorPrefs.timeZone, colorPrefs.secondaryTimeZone, filterOptions.people],
  );

  const timeZoneItems: Record<string, ReactNode> = useMemo(() => {
    const now = new Date();
    return Object.fromEntries(
      commonTimeZones.map((tz) => [
        tz,
        `${tz.replace(/_/g, " ")} (${getZoneAbbreviation(now, tz, loc)})`,
      ]),
    );
  }, [commonTimeZones, loc]);

  const peopleWithTimeZone = useMemo(
    () =>
      filterOptions.people.filter(
        (p) => p.id !== ownUserId && p.timeZone && isValidTimeZone(p.timeZone),
      ),
    [filterOptions.people, ownUserId],
  );

  const compareItems: Record<string, ReactNode> = useMemo(() => {
    const now = new Date();
    const map: Record<string, ReactNode> = {
      __none__: t("compareZoneNone"),
    };
    for (const person of peopleWithTimeZone) {
      const tz = person.timeZone!;
      map[`person:${person.id}`] = `${person.label} (${getZoneAbbreviation(now, tz, loc)})`;
    }
    for (const tz of commonTimeZones) {
      map[`tz:${tz}`] = `${tz.replace(/_/g, " ")} (${getZoneAbbreviation(now, tz, loc)})`;
    }
    return map;
  }, [peopleWithTimeZone, commonTimeZones, loc, t]);

  const compareSelectValue = useMemo(() => {
    if (!secondaryTimeZone) return "__none__";
    if (comparePersonId) {
      const matched = peopleWithTimeZone.find((p) => p.id === comparePersonId);
      if (matched?.timeZone === secondaryTimeZone) {
        return `person:${matched.id}`;
      }
    }
    return `tz:${secondaryTimeZone}`;
  }, [secondaryTimeZone, comparePersonId, peopleWithTimeZone]);

  const handlePrimaryTimeZoneChange = async (nextTz: string | null) => {
    if (!nextTz || nextTz === colorPrefs.timeZone) return;
    const prev = colorPrefs;
    setColorPrefs({ ...prev, timeZone: nextTz });
    const res = await saveCalendarColorPrefs({ timeZone: nextTz });
    if (!res.ok) {
      setColorPrefs(prev);
      toast.error(t("timeZoneSaveError"));
      return;
    }
    setColorPrefs(res.data);
  };

  const handleCompareZoneChange = async (val: string | null) => {
    if (!val) return;
    const prev = colorPrefs;
    const prevPersonId = comparePersonId;
    let nextSecondary: string | null = null;
    let nextPersonId: string | null = null;

    if (val === "__none__") {
      nextSecondary = null;
    } else if (val.startsWith("person:")) {
      const pid = val.slice("person:".length);
      const person = peopleWithTimeZone.find((p) => p.id === pid);
      if (!person?.timeZone) return;
      nextSecondary = person.timeZone;
      nextPersonId = person.id;
    } else if (val.startsWith("tz:")) {
      nextSecondary = val.slice("tz:".length);
    }

    setComparePersonId(nextPersonId);
    setColorPrefs({ ...prev, secondaryTimeZone: nextSecondary });
    const res = await saveCalendarColorPrefs({ secondaryTimeZone: nextSecondary });
    if (!res.ok) {
      setComparePersonId(prevPersonId);
      setColorPrefs(prev);
      toast.error(t("timeZoneSaveError"));
      return;
    }
    setColorPrefs(res.data);
  };

  const range = useMemo(() => rangeForView(view, anchor), [view, anchor]);
  const weekDays = useMemo(() => daysInRange(range), [range]);
  const monthGrid = useMemo(
    () => buildMonthGrid(anchor.getFullYear(), anchor.getMonth()),
    [anchor],
  );
  const monthWeeks = useMemo(() => {
    const weeks: (Date | null)[][] = [];
    for (let i = 0; i < monthGrid.length; i += 7) {
      weeks.push(monthGrid.slice(i, i + 7));
    }
    return weeks;
  }, [monthGrid]);
  const monthWeekLayouts = useMemo(
    () =>
      monthWeeks.map((week) =>
        buildWeekSpanLayout(week, visibleItems, MONTH_MAX_LANES, { timeZone }),
      ),
    [monthWeeks, visibleItems, timeZone],
  );

  const activeDay = view === "day" ? (selected ?? anchor) : selected;
  const activeDayItems = useMemo(
    () => (activeDay ? itemsForDayInZone(visibleItems, activeDay, timeZone) : []),
    [activeDay, visibleItems, timeZone],
  );

  const daysWithItems = useMemo(() => {
    const keys = new Set<string>();
    for (const item of visibleItems) {
      const due = item.dueDate ? new Date(item.dueDate) : item.startDate ? new Date(item.startDate) : null;
      if (due && !Number.isNaN(due.getTime())) {
        keys.add(getDateKeyInZone(due, timeZone));
      }
    }
    return keys.size;
  }, [visibleItems, timeZone]);

  const titleLabel = useMemo(() => {
    if (view === "day") {
      return (selected ?? anchor).toLocaleDateString(loc, {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      });
    }
    if (view === "week") {
      const start = range.from;
      const end = range.to;
      return `${start.toLocaleDateString(loc, { day: "numeric", month: "short" })} – ${end.toLocaleDateString(loc, { day: "numeric", month: "short", year: "numeric" })}`;
    }
    return `${tMonths(MONTH_KEYS[anchor.getMonth()]!)} ${anchor.getFullYear()}`;
  }, [view, selected, anchor, range, loc, tMonths]);

  const goPrev = useCallback(() => {
    setHighlightedItemId(null);
    setExpandedMonthWeeks(new Map());
    if (view === "day") {
      const nextDay = shiftAnchor("day", selected ?? anchor, -1);
      setAnchor(nextDay);
      setSelected(nextDay);
    } else {
      setSelected(null);
      setAnchor((a) => shiftAnchor(view, a, -1));
    }
  }, [view, selected, anchor]);

  const goNext = useCallback(() => {
    setHighlightedItemId(null);
    setExpandedMonthWeeks(new Map());
    if (view === "day") {
      const nextDay = shiftAnchor("day", selected ?? anchor, 1);
      setAnchor(nextDay);
      setSelected(nextDay);
    } else {
      setSelected(null);
      setAnchor((a) => shiftAnchor(view, a, 1));
    }
  }, [view, selected, anchor]);

  const todayInCurrentPeriod = useMemo(
    () => isDateInViewPeriod(today, view, anchor, selected),
    [today, view, anchor, selected],
  );

  const goToday = useCallback(() => {
    if (todayInCurrentPeriod) return;
    const todayDay = startOfLocalDay(new Date());
    setHighlightedItemId(null);
    setExpandedMonthWeeks(new Map());
    setAnchor(todayDay);
    setSelected(todayDay);
  }, [todayInCurrentPeriod]);

  useEffect(() => {
    if (!shortcutsOn) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const hasOpenOverlay =
        composerOpen ||
        colorsOpen ||
        document.querySelector(
          '[role="dialog"], [role="alertdialog"], [data-slot="popover-content"], [data-slot="dropdown-menu-content"], [data-slot="select-content"]',
        ) !== null;
      const action = calendarNavShortcutFor(e, { hasOpenOverlay });
      if (!action) return;
      if (action === "today") {
        if (todayInCurrentPeriod) return;
        e.preventDefault();
        goToday();
      } else if (action === "prev") {
        e.preventDefault();
        goPrev();
      } else if (action === "next") {
        e.preventDefault();
        goNext();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [shortcutsOn, composerOpen, colorsOpen, todayInCurrentPeriod, goToday, goPrev, goNext]);

  const openItem = (item: CalendarItem) => {
    if (isBusyOnly(item) || isEventItem(item)) return;
    router.push(`/board/${item.list.board.id}?taskId=${item.id}`);
  };

  const openNewComposer = (date?: Date, initialStart?: string, initialEnd?: string) => {
    setEditingEvent(null);
    setComposerDate(date ?? selected ?? anchor);
    setComposerStartTime(initialStart);
    setComposerEndTime(initialEnd);
    setComposerOpen(true);
  };

  const openEditComposer = (event: CalendarEventItem) => {
    setEditingEvent(event);
    const parsed = new Date(event.startDate);
    setComposerDate(Number.isNaN(parsed.getTime()) ? anchor : parsed);
    setComposerStartTime(undefined);
    setComposerEndTime(undefined);
    setComposerOpen(true);
  };

  const handleSlotClick = (dateKey: string, hour: number) => {
    const clickedDate = parseDateKeyToLocalDate(dateKey) ?? anchor;
    const pad = (n: number) => String(n).padStart(2, "0");
    const startStr = `${pad(hour)}:00`;
    const endStr = hour >= 23 ? "23:59" : `${pad(hour + 1)}:00`;
    openNewComposer(clickedDate, startStr, endStr);
  };

  const handleGridItemClick = (item: CalendarItem) => {
    setHighlightedItemId(`${item.kind}-${item.id}`);
    if (view === "day") {
      if (!selected) setSelected(anchor);
      return;
    }
    const rawDate = item.startDate ?? item.dueDate;
    if (rawDate) {
      const dateKey = getDateKeyInZone(rawDate, timeZone);
      const matchingDay = weekDays.find((d) => getLocalDateKey(d) === dateKey);
      if (matchingDay) {
        setSelected(matchingDay);
        return;
      }
      const parsed = parseDateKeyToLocalDate(dateKey);
      if (parsed) {
        setSelected(parsed);
        return;
      }
    }
    setSelected(weekDays[0] ?? anchor);
  };

  const togglePersonalTask = async (item: CalendarEventItem) => {
    const prevCompleted = item.completed;
    setItems((curr) =>
      curr.map((entry) =>
        entry.kind === "events" && !isBusyOnly(entry) && entry.id === item.id
          ? { ...entry, completed: !prevCompleted }
          : entry,
      ),
    );
    const res = await updateCalendarEvent(item.id, { completed: !prevCompleted });
    if (!res.ok) {
      setItems((curr) =>
        curr.map((entry) =>
          entry.kind === "events" && !isBusyOnly(entry) && entry.id === item.id
            ? { ...entry, completed: prevCompleted }
            : entry,
        ),
      );
      toast.error(t("composerSaveError"));
      return;
    }
    setItems((curr) =>
      curr.map((entry) =>
        entry.kind === "events" && !isBusyOnly(entry) && entry.id === item.id ? res.event : entry,
      ),
    );
  };

  const handleComposerSaved = useCallback(
    (saved?: ComposerSavedResult) => {
      if (saved?.event) {
        const savedEvent = saved.event;
        setItems((curr) => {
          const exists = curr.some(
            (entry) => entry.kind === "events" && !isBusyOnly(entry) && entry.id === savedEvent.id,
          );
          if (exists) {
            return curr.map((entry) =>
              entry.kind === "events" && !isBusyOnly(entry) && entry.id === savedEvent.id
                ? savedEvent
                : entry,
            );
          }
          return [...curr, savedEvent];
        });
      }
      if (saved?.taskColorUpdate) {
        const { id, calendarColor } = saved.taskColorUpdate;
        setItems((curr) =>
          curr.map((entry) =>
            entry.kind === "tickets" && entry.id === id ? { ...entry, calendarColor } : entry,
          ),
        );
      }
      load();
    },
    [load],
  );

  const updateTaskList = async (item: CalendarTaskItem, nextListId: string) => {
    const targetList = filterOptions.lists.find(
      (l) => l.id === nextListId && l.boardId === item.list.boardId,
    );
    if (!targetList) return;

    const prevList = item.list;
    const prevCompleted = item.completed;
    setItems((curr) =>
      curr.map((entry) =>
        entry.kind === "tickets" && entry.id === item.id
          ? {
              ...entry,
              list: { ...entry.list, id: targetList.id, title: targetList.title },
            }
          : entry,
      ),
    );

    const revert = () => {
      setItems((curr) =>
        curr.map((entry) =>
          entry.kind === "tickets" && entry.id === item.id
            ? { ...entry, list: prevList, completed: prevCompleted }
            : entry,
        ),
      );
    };

    try {
      const res = await apiFetch(`/api/tasks/updateTask/${encodeURIComponent(item.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listId: nextListId }),
      });
      if (!res.ok) {
        const errBody = await readApiError(res);
        revert();
        toast.error(
          resolveTaskErrorMessage(errBody, {
            assigneeRequired: tTask("assigneeRequiredForInProgress"),
            fallback: t("ticketStatusError"),
          }),
        );
        return;
      }
      const updated = (await res.json().catch(() => null)) as {
        completed?: boolean;
        list?: { id?: string; title?: string };
      } | null;
      setItems((curr) =>
        curr.map((entry) =>
          entry.kind === "tickets" && entry.id === item.id
            ? {
                ...entry,
                completed:
                  typeof updated?.completed === "boolean" ? updated.completed : entry.completed,
                list: {
                  ...entry.list,
                  ...(typeof updated?.list?.id === "string"
                    ? { id: updated.list.id }
                    : { id: targetList.id }),
                  title: updated?.list?.title ?? targetList.title,
                },
              }
            : entry,
        ),
      );
    } catch {
      revert();
      toast.error(t("ticketStatusError"));
    }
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
    const resolvedColor = resolveCalendarItemColor(item, colorPrefs);
    const isHighlighted = highlightedItemId === `${item.kind}-${item.id}`;

    if (isGoogleItem(item)) {
      const timeRange = formatEventTimeRangeInZone(item, timeZone, loc, t("composerAllDay"));
      return (
        <div
          key={`${item.kind}-${item.id}`}
          style={{
            backgroundColor: resolvedColor.surfaceBg,
            borderTopColor: resolvedColor.borderColor,
            borderRightColor: resolvedColor.borderColor,
            borderBottomColor: resolvedColor.borderColor,
            borderLeftColor: resolvedColor.accentColor,
          }}
          className={cn("flex items-start gap-2 rounded-lg border border-l-[3px] p-2.5", isHighlighted && "ring-2 ring-primary/50")}
          data-testid="google-calendar-item"
        >
          <CalendarClock size={15} className="shrink-0 mt-0.5" style={{ color: resolvedColor.accentColor }} />
          <div className="flex flex-col min-w-0 flex-1 gap-1">
            <span className="text-sm leading-snug font-medium">{title}</span>
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
              {timeRange.label && (
                <span>
                  {timeRange.label}
                  {timeRange.abbr ? ` ${timeRange.abbr}` : ""}
                </span>
              )}
              <Badge variant="secondary" className="text-xs h-5 px-1.5 font-normal">
                {t("googleBadge")}
              </Badge>
            </div>
            {item.externalUrl && (
              <a
                href={item.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline w-fit"
              >
                <ExternalLink size={12} className="shrink-0" />
                <span>{t("openInGoogle")}</span>
              </a>
            )}
          </div>
        </div>
      );
    }

    if (!busy && isEventItem(item)) {
      const isOwner = ownUserId != null && item.owner.id === ownUserId;
      const myInvite =
        !isOwner && ownUserId
          ? item.guests.find((g) => g.userId === ownUserId)
          : undefined;
      const primaryRange = formatEventTimeRangeInZone(
        item,
        timeZone,
        loc,
        t("composerAllDay"),
      );
      const flavorLabel =
        item.calendarKind === "fun" ? t("colorsAfterHours") : t("colorsWork");
      const providerLabel = item.meetingUrl
        ? meetingProviderLabel(
            item.meetingProvider ?? detectMeetingProvider(item.meetingUrl),
            { other: t("providerOther") },
          )
        : null;

      const multiZoneRows: {
        key: string;
        who: string;
        timeText: string;
        abbr: string;
        shiftTag: string;
      }[] = [];

      if (!item.allDay) {
        if (secondaryTimeZone && secondaryTimeZone !== timeZone && isValidTimeZone(secondaryTimeZone)) {
          const secFormatted = formatRangeInZone(item.startDate, item.dueDate, secondaryTimeZone, {
            locale: loc,
            referenceTimeZone: timeZone,
          });
          multiZoneRows.push({
            key: `sec-${secondaryTimeZone}`,
            who: secondaryTimeZone.replace(/_/g, " "),
            timeText: secFormatted.label,
            abbr: getZoneAbbreviation(item.startDate, secondaryTimeZone, loc),
            shiftTag: formatShiftTag(secFormatted.dayShift),
          });
        }

        const participants: {
          userId: string | null;
          email: string;
          name: string | null;
          timeZone?: string | null;
        }[] = [
          ...(!isOwner
            ? [
                {
                  userId: item.owner.id,
                  email: item.owner.email,
                  name: item.owner.name,
                  timeZone: item.owner.timeZone,
                },
              ]
            : []),
          ...item.guests,
        ];
        const seenParticipantIds = new Set<string>();
        for (const p of participants) {
          const uid = p.userId;
          const tz =
            p.timeZone ?? (uid ? personTimeZoneMap.get(uid) ?? null : null);
          if (!tz || !isValidTimeZone(tz)) continue;
          const dedupKey = uid ?? p.email;
          if (seenParticipantIds.has(dedupKey)) continue;
          seenParticipantIds.add(dedupKey);
          const pFormatted = formatRangeInZone(item.startDate, item.dueDate, tz, {
            locale: loc,
            referenceTimeZone: timeZone,
          });
          multiZoneRows.push({
            key: `p-${dedupKey}`,
            who: p.name?.trim() || p.email,
            timeText: pFormatted.label,
            abbr: getZoneAbbreviation(item.startDate, tz, loc),
            shiftTag: formatShiftTag(pFormatted.dayShift),
          });
        }
      }

      return (
        <div
          key={`${item.kind}-${item.id}`}
          style={{
            backgroundColor: resolvedColor.surfaceBg,
            borderTopColor: resolvedColor.borderColor,
            borderRightColor: resolvedColor.borderColor,
            borderBottomColor: resolvedColor.borderColor,
            borderLeftColor: resolvedColor.accentColor,
          }}
          className={cn(
            "flex flex-col gap-2 rounded-lg border border-l-[3px] p-2.5 transition-shadow",
            isHighlighted && "ring-2 ring-primary/50",
          )}
        >
          <div className="flex items-start gap-2">
            {item.itemType === "task" && isOwner ? (
              <button
                type="button"
                onClick={() => togglePersonalTask(item)}
                aria-label={title}
                className="shrink-0 mt-0.5 text-muted-foreground hover:text-primary cursor-pointer"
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
              <CalendarClock
                size={15}
                className="shrink-0 mt-0.5"
                style={{ color: resolvedColor.accentColor }}
              />
            )}

            <div className="flex flex-col min-w-0 flex-1 gap-1">
              <span
                className={cn(
                  "text-sm leading-snug font-medium",
                  item.completed && "line-through text-muted-foreground",
                )}
              >
                {title}
              </span>

              <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                {primaryRange.label && (
                  <span>
                    {primaryRange.label}
                    {primaryRange.abbr ? ` ${primaryRange.abbr}` : ""}
                  </span>
                )}
                <Badge variant="secondary" className="text-xs h-5 px-1.5 font-normal">
                  {flavorLabel}
                </Badge>
              </div>

              {multiZoneRows.length > 0 && (
                <div className="flex flex-col gap-0.5 rounded-md bg-muted/40 px-2 py-1 text-xs text-muted-foreground">
                  {multiZoneRows.map((row) => (
                    <div key={row.key} className="flex items-center justify-between gap-2">
                      <span className="truncate font-medium text-foreground/80">{row.who}</span>
                      <span className="shrink-0 flex items-center gap-1">
                        <span>
                          {row.timeText} {row.abbr}
                        </span>
                        {row.shiftTag && (
                          <Badge variant="outline" className="text-xs h-5 px-1">
                            {row.shiftTag}
                          </Badge>
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              )}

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

              {item.location && (() => {
                const locationUrl = parseHttpUrl(item.location);
                return locationUrl ? (
                  <a
                    href={locationUrl.toString()}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={item.location}
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline w-fit max-w-full"
                  >
                    <MapPin size={12} className="shrink-0" />
                    <span className="truncate">{formatShortLocationUrl(locationUrl)}</span>
                  </a>
                ) : (
                  <div className="flex items-center gap-1 text-xs text-muted-foreground truncate">
                    <MapPin size={12} className="shrink-0" />
                    <span className="truncate">{item.location}</span>
                  </div>
                );
              })()}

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
        </div>
      );
    }

    if (busy) {
      return (
        <div
          key={`${item.kind}-${item.id}`}
          className={cn(
            "flex items-start gap-2 rounded-lg border p-2.5 bg-background",
            isHighlighted && "ring-2 ring-primary/50",
          )}
        >
          <Circle size={15} className="text-muted-foreground shrink-0 mt-0.5 opacity-60" />
          <div className="flex flex-col min-w-0 flex-1 gap-0.5">
            <span className="text-sm leading-snug italic text-muted-foreground">{title}</span>
            <span className="text-xs text-muted-foreground">{t("busyOnlyHint")}</span>
          </div>
        </div>
      );
    }

    // Board ticket row
    const boardLists = filterOptions.lists.filter((l) => l.boardId === item.list.boardId);
    const boardListItems: Record<string, ReactNode> = Object.fromEntries(
      boardLists.map((l) => [l.id, l.title]),
    );
    const currentListId =
      ("id" in item.list && typeof item.list.id === "string" && item.list.id) ||
      boardLists.find((l) => l.title === item.list.title)?.id ||
      "";
    const allLabels = item.labels ?? [];
    const ticketRefDate = item.dueDate ?? item.startDate;
    const ticketTimeZoneRows: {
      key: string;
      who: string;
      detail: string;
      shiftTag: string;
    }[] = [];

    if (ticketRefDate && item.deadlineKind !== "eoq") {
      if (secondaryTimeZone && secondaryTimeZone !== timeZone && isValidTimeZone(secondaryTimeZone)) {
        const secFmt = formatRangeInZone(ticketRefDate, ticketRefDate, secondaryTimeZone, {
          locale: loc,
          referenceTimeZone: timeZone,
        });
        const abbr = getZoneAbbreviation(ticketRefDate, secondaryTimeZone, loc);
        ticketTimeZoneRows.push({
          key: `sec-${secondaryTimeZone}`,
          who: secondaryTimeZone.replace(/_/g, " "),
          detail: `${secFmt.label} ${abbr}`,
          shiftTag: formatShiftTag(secFmt.dayShift),
        });
      }
      for (const person of item.people ?? []) {
        const tz = person.timeZone ?? personTimeZoneMap.get(person.id) ?? null;
        if (!tz || !isValidTimeZone(tz)) continue;
        const pFmt = formatRangeInZone(ticketRefDate, ticketRefDate, tz, {
          locale: loc,
          referenceTimeZone: timeZone,
        });
        const abbr = getZoneAbbreviation(ticketRefDate, tz, loc);
        ticketTimeZoneRows.push({
          key: `person-${person.id}`,
          who: person.name?.trim() || person.email,
          detail: `${pFmt.label} ${abbr}`,
          shiftTag: formatShiftTag(pFmt.dayShift),
        });
      }
    } else {
      for (const person of item.people ?? []) {
        const tz = person.timeZone ?? personTimeZoneMap.get(person.id) ?? null;
        if (!tz || !isValidTimeZone(tz)) continue;
        const abbr = getZoneAbbreviation(new Date(), tz, loc);
        ticketTimeZoneRows.push({
          key: `person-${person.id}`,
          who: person.name?.trim() || person.email,
          detail: abbr,
          shiftTag: "",
        });
      }
    }

    return (
      <div
        key={`${item.kind}-${item.id}`}
        style={{
          backgroundColor: resolvedColor.surfaceBg,
          borderTopColor: resolvedColor.borderColor,
          borderRightColor: resolvedColor.borderColor,
          borderBottomColor: resolvedColor.borderColor,
          borderLeftColor: resolvedColor.accentColor,
        }}
        className={cn(
          "flex flex-col gap-2 rounded-lg border border-l-[3px] p-2.5 transition-shadow",
          isHighlighted && "ring-2 ring-primary/50",
        )}
      >
        <div className="flex items-start gap-2">
          {item.completed ? (
            <CheckCircle2 size={15} className="text-primary shrink-0 mt-0.5" />
          ) : (
            <Circle size={15} className="text-muted-foreground shrink-0 mt-0.5" />
          )}

          <div className="flex flex-col min-w-0 flex-1 gap-1">
            <span
              className={cn(
                "text-sm leading-snug font-medium",
                item.completed && "line-through text-muted-foreground",
              )}
            >
              {title}
            </span>

            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{
                  backgroundColor: resolvedColor.isCustom
                    ? resolvedColor.accentColor
                    : (item.list.board.color ?? resolvedColor.accentColor),
                }}
              />
              <span className="text-xs text-muted-foreground truncate">
                {item.list.board.title}
              </span>
              {item.deadlineKind === "eoq" && item.quarter && (
                <Badge variant="secondary" className="text-xs h-5 px-1.5">
                  {t("eoqChip", { quarter: item.quarter })}
                </Badge>
              )}
            </div>

            {allLabels.length > 0 && (
              <div className="flex flex-wrap items-center gap-1">
                {allLabels.map((label) => (
                  <span
                    key={label.id}
                    className="inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-xs leading-tight"
                    style={{
                      borderColor: `${label.color}66`,
                      backgroundColor: `${label.color}1a`,
                    }}
                  >
                    <span
                      className="size-2 rounded-full shrink-0"
                      style={{ backgroundColor: label.color }}
                      aria-hidden="true"
                    />
                    <span className="truncate max-w-28">{label.title}</span>
                  </span>
                ))}
              </div>
            )}

            {boardLists.length > 0 ? (
              <div className="flex items-center gap-1.5 pt-0.5">
                <span className="text-xs text-muted-foreground shrink-0">
                  {t("ticketStatusLabel")}
                </span>
                <Select
                  items={boardListItems}
                  value={currentListId}
                  onValueChange={(nextId) => {
                    if (nextId && nextId !== currentListId) {
                      void updateTaskList(item, nextId);
                    }
                  }}
                >
                  <SelectTrigger size="sm" className="h-7 text-xs flex-1 min-w-0 bg-background">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {boardLists.map((list) => (
                      <SelectItem key={list.id} value={list.id} className="text-xs">
                        {list.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : (
              <span className="text-xs text-muted-foreground">{item.list.title}</span>
            )}

            {ticketTimeZoneRows.length > 0 && (
              <div className="flex flex-col gap-0.5 rounded-md bg-muted/40 px-2 py-1 text-xs text-muted-foreground">
                {ticketTimeZoneRows.map((row) => (
                  <div key={row.key} className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium text-foreground/80">{row.who}</span>
                    <span className="shrink-0 flex items-center gap-1">
                      <span>{row.detail}</span>
                      {row.shiftTag && (
                        <Badge variant="outline" className="text-xs h-5 px-1">
                          {row.shiftTag}
                        </Badge>
                      )}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="shrink-0 h-6 w-6"
            aria-label={title}
            onClick={() => openItem(item)}
          >
            <ExternalLink size={12} />
          </Button>
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full p-3 sm:p-6 gap-3 sm:gap-4">
      <h1 className="sr-only">{t("title")}</h1>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Left: Period title, prev/next arrows, Today, compact time-zone chip */}
        <TooltipProvider delay={300}>
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="text-base sm:text-lg font-semibold capitalize truncate min-w-44 sm:min-w-48">
              {titleLabel}
            </span>
            <div className="flex items-center">
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={goPrev}
                      aria-label={t("prev")}
                      aria-keyshortcuts={shortcutsOn ? "ArrowLeft" : undefined}
                      className="h-8 w-8 rounded-r-none border-r-0 cursor-pointer"
                    >
                      <ChevronLeft size={16} />
                    </Button>
                  }
                />
                <TooltipContent side="bottom">
                  <span>{t("prev")}</span>
                  {shortcutsOn && (
                    <kbd data-slot="kbd" className="rounded bg-background/20 px-1 font-mono text-xs">
                      ←
                    </kbd>
                  )}
                </TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={goNext}
                      aria-label={t("next")}
                      aria-keyshortcuts={shortcutsOn ? "ArrowRight" : undefined}
                      className="h-8 w-8 rounded-l-none cursor-pointer"
                    >
                      <ChevronRight size={16} />
                    </Button>
                  }
                />
                <TooltipContent side="bottom">
                  <span>{t("next")}</span>
                  {shortcutsOn && (
                    <kbd data-slot="kbd" className="rounded bg-background/20 px-1 font-mono text-xs">
                      →
                    </kbd>
                  )}
                </TooltipContent>
              </Tooltip>
            </div>
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={todayInCurrentPeriod}
                    onClick={goToday}
                    aria-keyshortcuts={shortcutsOn ? "T" : undefined}
                    className="h-8 text-xs cursor-pointer"
                  >
                    {t("today")}
                  </Button>
                }
              />
              <TooltipContent side="bottom">
                <span>{t("today")}</span>
                {shortcutsOn && (
                  <kbd data-slot="kbd" className="rounded bg-background/20 px-1 font-mono text-xs">
                    T
                  </kbd>
                )}
              </TooltipContent>
            </Tooltip>
            <CalendarTimeZonePopover
              timeZone={timeZone}
              secondaryTimeZone={secondaryTimeZone}
              commonTimeZones={commonTimeZones}
              timeZoneItems={timeZoneItems}
              peopleWithTimeZone={peopleWithTimeZone}
              compareItems={compareItems}
              compareSelectValue={compareSelectValue}
              onPrimaryTimeZoneChange={(val) => void handlePrimaryTimeZoneChange(val)}
              onCompareZoneChange={(val) => void handleCompareZoneChange(val)}
            />
            {loading && (
              <Loader2
                className="h-3.5 w-3.5 animate-spin text-muted-foreground shrink-0"
                aria-label={tCommon("loading")}
              />
            )}
          </div>
        </TooltipProvider>

        {/* Right: View switcher, Filter, More menu (Colors + Availability), + New */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <ToggleGroup
            value={[view]}
            onValueChange={(val: string[]) => {
              const next = val.find((v) => v !== view) as CalendarView | undefined;
              if (!next) return;
              setView(next);
              setHighlightedItemId(null);
              setExpandedMonthWeeks(new Map());
              setSelected(next === "day" ? startOfLocalDay(anchor) : null);
            }}
            className="border rounded-full bg-background p-0.5 shrink-0"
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

          <CalendarFilter filters={filters} onChange={setFilters} options={filterOptions} />

          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  ref={moreMenuTriggerRef}
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label={t("moreOptions")}
                  className="h-8 w-8 cursor-pointer"
                  data-testid="calendar-more-trigger"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              }
            />
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuItem
                onClick={() => setColorsOpen(true)}
                className="text-xs gap-2 cursor-pointer"
                data-testid="calendar-menu-colors"
              >
                <Palette className="h-3.5 w-3.5" />
                <span className="flex-1">{t("colorsButton")}</span>
                <span className="flex items-center gap-0.5" aria-hidden="true">
                  <span
                    className="size-2 rounded-full"
                    style={{ backgroundColor: colorPrefs.tasks }}
                  />
                  <span
                    className="size-2 rounded-full"
                    style={{ backgroundColor: colorPrefs.work }}
                  />
                  <span
                    className="size-2 rounded-full"
                    style={{ backgroundColor: colorPrefs.afterHours }}
                  />
                </span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => router.push("/dashboard/settings?tab=availability")}
                className="text-xs gap-2 cursor-pointer"
                data-testid="calendar-menu-availability"
              >
                <Settings2 className="h-3.5 w-3.5" />
                <span>{t("manageAvailability")}</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <CalendarColorsPopover
            prefs={colorPrefs}
            onChange={setColorPrefs}
            open={colorsOpen}
            onOpenChange={setColorsOpen}
            anchor={moreMenuTriggerRef}
            hideTrigger
          />

          <Button
            type="button"
            size="sm"
            onClick={() => openNewComposer(selected ?? anchor)}
            className="h-8 text-xs gap-1.5 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            {t("newEvent")}
          </Button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-start gap-4 sm:gap-6 flex-1 min-h-0">
        <div className="workspace-calendar flex-1 min-w-0 flex flex-col gap-3 rounded-2xl border bg-card p-3 sm:p-4">

          {view === "month" && (
            <>
              <div className="grid grid-cols-7 text-center">
                {WEEKDAY_KEYS.map((key) => (
                  <div key={key} className="text-xs font-medium text-muted-foreground py-1">
                    {tWeekdays(key)}
                  </div>
                ))}
              </div>
              <div className="flex flex-col gap-1">
                {monthWeeks.map((week, weekIdx) => {
                  const spanLayout = monthWeekLayouts[weekIdx]!;
                  const expandedCol = expandedMonthWeeks.get(weekIdx);
                  const isWeekExpanded = expandedCol !== undefined;
                  const visibleBars = isWeekExpanded ? spanLayout.allBars : spanLayout.bars;
                  const hasOverflow = spanLayout.overflowByDay.some((c) => c > 0);
                  const canCollapse =
                    isWeekExpanded && spanLayout.totalLaneCount > MONTH_MAX_LANES;
                  const firstOverflowCol = spanLayout.overflowByDay.findIndex((c) => c > 0);
                  const collapseColIdx =
                    expandedCol !== undefined && week[expandedCol] !== null
                      ? expandedCol
                      : firstOverflowCol !== -1
                        ? firstOverflowCol
                        : week.findIndex((d) => d !== null);

                  return (
                    <div key={`week-${weekIdx}`} className="relative min-h-14 sm:min-h-32">
                      {/* Background day cells stretched to the week row height */}
                      <div className="grid grid-cols-7 gap-1 absolute inset-0">
                        {week.map((date, colIdx) => {
                          if (!date) {
                            return (
                              <div
                                key={`empty-${weekIdx}-${colIdx}`}
                                className="rounded-lg bg-muted/15"
                              />
                            );
                          }
                          const isToday = isSameDay(date, today);
                          const isSelected = selected ? isSameDay(date, selected) : false;

                          return (
                            <button
                              key={date.toDateString()}
                              type="button"
                              aria-label={date.toLocaleDateString(loc, {
                                weekday: "long",
                                day: "numeric",
                                month: "long",
                                year: "numeric",
                              })}
                              aria-pressed={isSelected}
                              onClick={() => {
                                setHighlightedItemId(null);
                                setSelected(isSelected ? null : date);
                              }}
                              className={cn(
                                "rounded-lg border transition-colors cursor-pointer",
                                isSelected
                                  ? "workspace-selected-day bg-primary/10 border-primary"
                                  : isToday
                                    ? "bg-primary/5 border-primary/40"
                                    : "hover:bg-muted/60 border-border/40",
                              )}
                            />
                          );
                        })}
                      </div>

                      {/* Foreground flow: day headers, continuous bars, and +N more / Show less */}
                      <div className="relative z-10 pointer-events-none flex flex-col gap-1 py-1 sm:py-1.5">
                        <div className="grid grid-cols-7 gap-1" aria-hidden="true">
                          {week.map((date, colIdx) => {
                            if (!date) {
                              return <div key={`hdr-empty-${weekIdx}-${colIdx}`} />;
                            }
                            const dayItems = spanLayout.dayItems[colIdx] ?? [];
                            const isToday = isSameDay(date, today);
                            const isSelected = selected ? isSameDay(date, selected) : false;

                            return (
                              <div
                                key={`hdr-${date.toDateString()}`}
                                className="flex flex-col items-center sm:items-start px-1 sm:px-1.5"
                              >
                                <span
                                  className={cn(
                                    "text-xs font-medium w-6 h-6 flex items-center justify-center rounded-full shrink-0",
                                    isSelected
                                      ? "bg-primary text-primary-foreground"
                                      : isToday
                                        ? "bg-primary/20 text-primary font-semibold"
                                        : "",
                                  )}
                                >
                                  {date.getDate()}
                                </span>
                                {dayItems.length > 0 && (
                                  <span
                                    className={cn(
                                      "sm:hidden w-1.5 h-1.5 rounded-full mt-1 shrink-0",
                                      isSelected ? "bg-primary" : "bg-primary/80",
                                    )}
                                  />
                                )}
                              </div>
                            );
                          })}
                        </div>

                        {visibleBars.length > 0 && (
                          <div className="hidden sm:grid grid-cols-7 gap-x-1 gap-y-0.5">
                            {visibleBars.map((bar) => {
                              const busy = isBusyOnly(bar.item);
                              const barTitle = displayTitle(bar.item, t("busyBlock"));
                              const barColor = resolveCalendarItemColor(bar.item, colorPrefs);
                              const firstLabel =
                                !busy && bar.item.kind === "tickets"
                                  ? bar.item.labels?.[0]
                                  : undefined;
                              const statusLabel = busy
                                ? null
                                : bar.item.kind === "tickets"
                                  ? bar.item.list.title
                                  : isEventItem(bar.item) && bar.item.itemType === "task"
                                    ? bar.item.completed
                                      ? t("statusDone")
                                      : t("statusPending")
                                    : null;
                              const targetDay =
                                week[bar.colStart] ?? week.find((d): d is Date => Boolean(d));

                              return (
                                <button
                                  key={`mbar-${bar.item.kind}-${bar.item.id}-${bar.colStart}`}
                                  type="button"
                                  onClick={() => {
                                    if (targetDay) setSelected(targetDay);
                                    setHighlightedItemId(`${bar.item.kind}-${bar.item.id}`);
                                  }}
                                  style={{
                                    gridColumn: `${bar.colStart + 1} / span ${bar.colSpan}`,
                                    gridRow: bar.lane + 1,
                                    ...(busy
                                      ? {}
                                      : {
                                          backgroundColor: barColor.surfaceBg,
                                          borderTopColor: barColor.borderColor,
                                          borderRightColor: barColor.borderColor,
                                          borderBottomColor: barColor.borderColor,
                                          borderLeftColor: barColor.accentColor,
                                          color: barColor.textColor,
                                        }),
                                  }}
                                  className={cn(
                                    "pointer-events-auto flex items-center gap-1 px-1.5 py-0.5 text-xs border text-left min-w-0 transition-opacity hover:opacity-90 cursor-pointer",
                                    bar.isStartClipped
                                      ? "rounded-l-none border-l"
                                      : "ml-1 sm:ml-1.5 rounded-l-md border-l-[3px]",
                                    bar.isEndClipped ? "rounded-r-none" : "mr-1 sm:mr-1.5 rounded-r-md",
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
                                      !busy &&
                                        "completed" in bar.item &&
                                        bar.item.completed &&
                                        "line-through opacity-70",
                                    )}
                                  >
                                    {barTitle}
                                  </span>
                                  {statusLabel && (
                                    <span className="text-xs text-muted-foreground shrink-0 truncate max-w-20">
                                      {statusLabel}
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {((!isWeekExpanded && hasOverflow) || canCollapse) && (
                          <div className="hidden sm:grid grid-cols-7 gap-x-1">
                            {week.map((date, colIdx) => {
                              if (!isWeekExpanded && hasOverflow) {
                                const overflow = spanLayout.overflowByDay[colIdx] ?? 0;
                                if (!date || overflow <= 0) {
                                  return <div key={`ov-${weekIdx}-${colIdx}`} />;
                                }
                                return (
                                  <button
                                    key={`week-toggle-${weekIdx}-${colIdx}`}
                                    type="button"
                                    onClick={() => {
                                      setExpandedMonthWeeks((prev) => {
                                        const next = new Map(prev);
                                        next.set(weekIdx, colIdx);
                                        return next;
                                      });
                                      setHighlightedItemId(null);
                                      setSelected(date);
                                    }}
                                    className="pointer-events-auto text-xs font-medium text-muted-foreground hover:text-foreground px-1.5 sm:px-2 text-left truncate cursor-pointer"
                                  >
                                    {t("moreItems", { count: overflow })}
                                  </button>
                                );
                              }

                              if (canCollapse && colIdx === collapseColIdx) {
                                return (
                                  <button
                                    key={`week-toggle-${weekIdx}-${colIdx}`}
                                    type="button"
                                    onClick={() => {
                                      setExpandedMonthWeeks((prev) => {
                                        const next = new Map(prev);
                                        next.delete(weekIdx);
                                        return next;
                                      });
                                    }}
                                    className="pointer-events-auto text-xs font-medium text-muted-foreground hover:text-foreground px-1.5 sm:px-2 text-left truncate cursor-pointer"
                                  >
                                    {t("showLess")}
                                  </button>
                                );
                              }

                              return <div key={`ov-${weekIdx}-${colIdx}`} />;
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {view === "week" && (
            <CalendarTimeGrid
              mode="week"
              days={weekDays}
              items={visibleItems}
              colorPrefs={colorPrefs}
              timeZone={timeZone}
              secondaryTimeZone={secondaryTimeZone}
              workingHours={workingHours}
              selectedDate={selected}
              onSelectDay={(d) => {
                setHighlightedItemId(null);
                setSelected(d);
              }}
              onItemClick={handleGridItemClick}
              onSlotClick={handleSlotClick}
            />
          )}

          {view === "day" && (
            <CalendarTimeGrid
              mode="day"
              days={[selected ?? anchor]}
              items={visibleItems}
              colorPrefs={colorPrefs}
              timeZone={timeZone}
              secondaryTimeZone={secondaryTimeZone}
              workingHours={workingHours}
              selectedDate={selected ?? anchor}
              onSelectDay={(d) => {
                setHighlightedItemId(null);
                setSelected(d);
              }}
              onItemClick={handleGridItemClick}
              onSlotClick={handleSlotClick}
            />
          )}
        </div>

        <Separator className="sm:hidden" />
        <Separator orientation="vertical" className="hidden sm:block self-stretch" />
        <div className="workspace-feature sm:w-80 sm:shrink-0 sm:sticky sm:top-4 sm:max-h-[calc(100svh-10rem)] flex flex-col gap-3 rounded-2xl border p-4 overflow-hidden">
          {activeDay ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold capitalize truncate">
                  {activeDay.toLocaleDateString(loc, {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                  })}
                </h2>
                <div className="flex items-center gap-1.5 shrink-0">
                  <Badge variant="secondary">{activeDayItems.length}</Badge>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6"
                    aria-label={t("newEvent")}
                    onClick={() => openNewComposer(activeDay)}
                  >
                    <Plus size={14} />
                  </Button>
                </div>
              </div>
              {activeDayItems.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t("noTasksForDay")}</p>
              ) : (
                <div className="flex flex-col gap-2 overflow-y-auto min-h-0 flex-1 pr-0.5">
                  {activeDayItems.map(renderItemRow)}
                </div>
              )}
            </>
          ) : (
            <div className="flex flex-col items-center justify-center min-h-48 text-center gap-2 text-muted-foreground">
              <p className="text-sm">{t("selectDay")}</p>
              {daysWithItems > 0 && (
                <p className="text-xs">{t("daysWithTasks", { count: daysWithItems })}</p>
              )}
            </div>
          )}
        </div>
      </div>

      <CalendarComposerModal
        key={
          composerOpen
            ? `${editingEvent?.id ?? `new-${composerDate.toDateString()}-${composerStartTime ?? ""}-${composerEndTime ?? ""}`}`
            : "closed"
        }
        open={composerOpen}
        onOpenChange={setComposerOpen}
        initialDate={composerDate}
        initialStartTime={composerStartTime}
        initialEndTime={composerEndTime}
        editingEvent={editingEvent}
        options={filterOptions}
        ownUserId={ownUserId}
        timeZone={timeZone}
        secondaryTimeZone={secondaryTimeZone}
        onSaved={handleComposerSaved}
      />
    </div>
  );
}
