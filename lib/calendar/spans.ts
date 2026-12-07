import { isBusyOnly, isEventItem, type CalendarItem } from "@/lib/calendar/items";
import { startOfLocalDay } from "@/lib/calendar/range";
import { getDateKeyInZone, getLocalDateKey } from "@/lib/calendar/timeZones";

export type WeekSpanBar = {
  item: CalendarItem;
  colStart: number;
  colSpan: number;
  lane: number;
  isStartClipped: boolean;
  isEndClipped: boolean;
};

export type WeekSpanDayBucket = {
  date: Date | null;
  items: CalendarItem[];
  overflowCount: number;
};

export type WeekSpanLayout = {
  bars: WeekSpanBar[];
  allBars: WeekSpanBar[];
  visibleLaneCount: number;
  totalLaneCount: number;
  days: WeekSpanDayBucket[];
  overflowByDay: number[];
  dayItems: CalendarItem[][];
};

type SpanCandidate = {
  item: CalendarItem;
  colStart: number;
  colSpan: number;
  isStartClipped: boolean;
  isEndClipped: boolean;
  isAllDayOrMulti: boolean;
  sortTime: number;
};

function isMultiOrAllDay(item: CalendarItem, colSpan: number): boolean {
  if (colSpan > 1) return true;
  if (isEventItem(item)) return item.allDay;
  return item.kind === "tickets";
}

function itemBoundsForWeek(
  item: CalendarItem,
  dayKeys: (string | null)[],
  dayTimestamps: (number | null)[],
  timeZone?: string,
): { startKey: string; endKey: string; startMs: number; endMs: number } | null {
  const a = item.startDate ? new Date(item.startDate) : null;
  const b = item.dueDate ? new Date(item.dueDate) : null;
  const rawStart = a && !Number.isNaN(a.getTime()) ? a : b && !Number.isNaN(b.getTime()) ? b : null;
  const rawEnd = b && !Number.isNaN(b.getTime()) ? b : a && !Number.isNaN(a.getTime()) ? a : null;
  if (!rawStart || !rawEnd) return null;

  const orderedStart = rawStart.getTime() <= rawEnd.getTime() ? rawStart : rawEnd;
  const orderedEnd = rawStart.getTime() <= rawEnd.getTime() ? rawEnd : rawStart;

  if (timeZone) {
    const startKey = getDateKeyInZone(orderedStart, timeZone);
    const endKey = getDateKeyInZone(orderedEnd, timeZone);
    return {
      startKey,
      endKey,
      startMs: orderedStart.getTime(),
      endMs: orderedEnd.getTime(),
    };
  }

  const startLocal = startOfLocalDay(orderedStart);
  const endLocal = startOfLocalDay(orderedEnd);
  return {
    startKey: getLocalDateKey(startLocal),
    endKey: getLocalDateKey(endLocal),
    startMs: orderedStart.getTime(),
    endMs: orderedEnd.getTime(),
  };
}

/**
 * Assign stable continuous multi-day track/lane indices across a week row (`weekDays`),
 * returning visible bars up to `maxLanes`, per-day `overflowCount`, and sorted `dayItems`.
 */
export function buildWeekSpanLayout(
  weekDays: (Date | null)[],
  items: CalendarItem[],
  maxLanes = Number.POSITIVE_INFINITY,
  options?: { timeZone?: string },
): WeekSpanLayout {
  const colCount = weekDays.length;
  const dayKeys = weekDays.map((d) => (d ? getLocalDateKey(d) : null));
  const dayTimestamps = weekDays.map((d) => (d ? startOfLocalDay(d).getTime() : null));

  const candidates: SpanCandidate[] = [];
  const perDayItems: CalendarItem[][] = Array.from({ length: colCount }, () => []);

  for (const item of items) {
    const bounds = itemBoundsForWeek(item, dayKeys, dayTimestamps, options?.timeZone);
    if (!bounds) continue;

    let firstCol = -1;
    let lastCol = -1;
    for (let col = 0; col < colCount; col++) {
      const key = dayKeys[col];
      if (!key) continue;
      if (bounds.startKey <= key && key <= bounds.endKey) {
        if (firstCol === -1) firstCol = col;
        lastCol = col;
      }
    }

    if (firstCol === -1 || lastCol === -1) continue;

    // Collect contiguous column runs (skipping null gaps if a month row has null cells).
    let runStart = firstCol;
    while (runStart <= lastCol) {
      if (!dayKeys[runStart]) {
        runStart++;
        continue;
      }
      let runEnd = runStart;
      while (runEnd + 1 <= lastCol && dayKeys[runEnd + 1]) {
        runEnd++;
      }
      const colSpan = runEnd - runStart + 1;
      const startColKey = dayKeys[runStart]!;
      const endColKey = dayKeys[runEnd]!;
      candidates.push({
        item,
        colStart: runStart,
        colSpan,
        isStartClipped: bounds.startKey < startColKey,
        isEndClipped: bounds.endKey > endColKey,
        isAllDayOrMulti: isMultiOrAllDay(item, colSpan),
        sortTime: bounds.startMs,
      });
      runStart = runEnd + 1;
    }
  }

  candidates.sort((a, b) => {
    if (a.colStart !== b.colStart) return a.colStart - b.colStart;
    if (a.colSpan !== b.colSpan) return b.colSpan - a.colSpan;
    if (a.isAllDayOrMulti !== b.isAllDayOrMulti) return a.isAllDayOrMulti ? -1 : 1;
    if (a.sortTime !== b.sortTime) return a.sortTime - b.sortTime;
    const busyA = isBusyOnly(a.item) ? 1 : 0;
    const busyB = isBusyOnly(b.item) ? 1 : 0;
    if (busyA !== busyB) return busyA - busyB;
    return a.item.id.localeCompare(b.item.id);
  });

  const laneEndCol: number[] = [];
  const allBars: WeekSpanBar[] = [];

  for (const cand of candidates) {
    let lane = laneEndCol.findIndex((endCol) => endCol < cand.colStart);
    if (lane === -1) {
      lane = laneEndCol.length;
      laneEndCol.push(cand.colStart + cand.colSpan - 1);
    } else {
      laneEndCol[lane] = cand.colStart + cand.colSpan - 1;
    }

    const bar: WeekSpanBar = {
      item: cand.item,
      colStart: cand.colStart,
      colSpan: cand.colSpan,
      lane,
      isStartClipped: cand.isStartClipped,
      isEndClipped: cand.isEndClipped,
    };
    allBars.push(bar);

    for (let col = cand.colStart; col < cand.colStart + cand.colSpan; col++) {
      perDayItems[col]!.push(cand.item);
    }
  }

  const overflowByDay = Array.from({ length: colCount }, () => 0);
  const bars: WeekSpanBar[] = [];
  let visibleLaneCount = 0;

  for (const bar of allBars) {
    if (bar.lane < maxLanes) {
      bars.push(bar);
      visibleLaneCount = Math.max(visibleLaneCount, bar.lane + 1);
    } else {
      for (let col = bar.colStart; col < bar.colStart + bar.colSpan; col++) {
        overflowByDay[col] = (overflowByDay[col] ?? 0) + 1;
      }
    }
  }

  const days: WeekSpanDayBucket[] = weekDays.map((date, col) => ({
    date,
    items: perDayItems[col] ?? [],
    overflowCount: overflowByDay[col] ?? 0,
  }));

  return {
    bars,
    allBars,
    visibleLaneCount,
    totalLaneCount: laneEndCol.length,
    days,
    overflowByDay,
    dayItems: perDayItems,
  };
}
