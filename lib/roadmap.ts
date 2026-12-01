import type { BoardQuarterRange } from "@/lib/boardQuarters";

/** What the roadmap needs of a ticket. */
export type RoadmapTask = {
  id: string;
  key: string;
  title: string;
  completed: boolean;
  startDate: Date | string | null;
  dueDate: Date | string | null;
  quarter: string | null;
  epicId: string | null;
  assigneeId: string | null;
};

/** `from` blocks `to`: `to` cannot start before `from` ends. */
export type RoadmapEdge = { from: string; to: string };

/** Days are whole calendar days counted from 1970-01-01, so two dates the person sees as one day compare equal. */
export type Schedule = {
  start: number;
  end: number;
  /** Where the bar comes from: the ticket's own dates, or the quarter it was given when it has none. */
  source: "dates" | "quarter";
};

const DAY_MS = 86_400_000;

export function localDay(value: Date | string): number {
  const d = new Date(value);
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY_MS);
}

function utcDay(value: Date): number {
  return Math.floor(value.getTime() / DAY_MS);
}

export function dayToDate(day: number): Date {
  const d = new Date(day * DAY_MS);
  return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

/**
 * When a ticket is on the timeline: from its start to its due date; a ticket with only one of them is a single day;
 * a ticket with none takes the range of its quarter. A ticket with nothing to place it on the timeline gets null.
 */
export function scheduleOf(task: RoadmapTask, quarters: readonly BoardQuarterRange[]): Schedule | null {
  const start = task.startDate ? localDay(task.startDate) : null;
  const due = task.dueDate ? localDay(task.dueDate) : null;
  if (start !== null && due !== null) return { start: Math.min(start, due), end: Math.max(start, due), source: "dates" };
  const one = start ?? due;
  if (one !== null) return { start: one, end: one, source: "dates" };
  const range = task.quarter ? quarters.find((q) => q.key === task.quarter) : undefined;
  if (range) return { start: utcDay(range.startDate), end: utcDay(range.endDate), source: "quarter" };
  return null;
}

export type Conflict = { blockerId: string; blockedId: string; blockerEnd: number; blockedStart: number; days: number };

/**
 * The relations where the blocked ticket starts before its blocker ends. A blocker that is done holds nobody, and
 * two tickets that only share a quarter have no real dates to compare, so neither is a conflict.
 */
export function findConflicts(
  edges: readonly RoadmapEdge[],
  schedules: ReadonlyMap<string, Schedule>,
  completed: ReadonlyMap<string, boolean>,
): Conflict[] {
  const found: Conflict[] = [];
  for (const edge of edges) {
    if (completed.get(edge.from) || completed.get(edge.to)) continue;
    const blocker = schedules.get(edge.from);
    const blocked = schedules.get(edge.to);
    if (!blocker || !blocked) continue;
    if (blocker.source === "quarter" && blocked.source === "quarter" && blocker.start === blocked.start) continue;
    if (blocker.end > blocked.start) {
      found.push({
        blockerId: edge.from,
        blockedId: edge.to,
        blockerEnd: blocker.end,
        blockedStart: blocked.start,
        days: blocker.end - blocked.start,
      });
    }
  }
  return found.sort((a, b) => b.days - a.days || a.blockedId.localeCompare(b.blockedId));
}

export const edgeKey = (edge: RoadmapEdge) => `${edge.from}>${edge.to}`;

export type CriticalPath = {
  /** From the first ticket to the one that sets the last delivery date. */
  ids: string[];
  edges: Set<string>;
  /** Days from the first start to the last end, both included. */
  spanDays: number;
};

/**
 * The chain of blocks that sets the last delivery date: among the tickets that are not done and sit in a chain, the
 * one that ends last, followed back through the blocker that ends last each time. Null when there is no chain.
 */
export function criticalPath(
  edges: readonly RoadmapEdge[],
  schedules: ReadonlyMap<string, Schedule>,
  completed: ReadonlyMap<string, boolean>,
): CriticalPath | null {
  const open = (id: string) => schedules.has(id) && !completed.get(id);
  const blockers = new Map<string, string[]>();
  for (const edge of edges) {
    if (!open(edge.from) || !open(edge.to)) continue;
    blockers.set(edge.to, [...(blockers.get(edge.to) ?? []), edge.from]);
  }
  const lastEnding = (ids: Iterable<string>) => {
    let best: string | null = null;
    for (const id of ids) {
      const end = schedules.get(id)!.end;
      const bestEnd = best === null ? -Infinity : schedules.get(best)!.end;
      if (end > bestEnd || (end === bestEnd && best !== null && id < best)) best = id;
    }
    return best;
  };

  const inChain = new Set<string>();
  for (const [to, froms] of blockers) {
    inChain.add(to);
    for (const from of froms) inChain.add(from);
  }
  let current = lastEnding(inChain);
  if (current === null) return null;

  const ids = [current];
  const seen = new Set(ids);
  for (;;) {
    const candidates = (blockers.get(current) ?? []).filter((id) => !seen.has(id));
    const previous = lastEnding(candidates);
    if (previous === null) break;
    ids.unshift(previous);
    seen.add(previous);
    current = previous;
  }
  if (ids.length < 2) return null;

  const chainEdges = new Set<string>();
  for (let i = 0; i < ids.length - 1; i++) chainEdges.add(edgeKey({ from: ids[i], to: ids[i + 1] }));
  return {
    ids,
    edges: chainEdges,
    spanDays: schedules.get(ids[ids.length - 1])!.end - schedules.get(ids[0])!.start + 1,
  };
}

/** Every ticket reachable from `id` through blocks, in both directions, and the relations between them. */
export function chainOf(id: string, edges: readonly RoadmapEdge[]): { ids: Set<string>; edges: Set<string> } {
  const outgoing = new Map<string, string[]>();
  const incoming = new Map<string, string[]>();
  for (const edge of edges) {
    outgoing.set(edge.from, [...(outgoing.get(edge.from) ?? []), edge.to]);
    incoming.set(edge.to, [...(incoming.get(edge.to) ?? []), edge.from]);
  }
  const ids = new Set([id]);
  const walk = (next: ReadonlyMap<string, string[]>) => {
    const queue = [id];
    const seen = new Set(queue);
    while (queue.length) {
      for (const other of next.get(queue.shift()!) ?? []) {
        if (seen.has(other)) continue;
        seen.add(other);
        ids.add(other);
        queue.push(other);
      }
    }
  };
  walk(outgoing);
  walk(incoming);
  return { ids, edges: new Set(edges.filter((e) => ids.has(e.from) && ids.has(e.to)).map(edgeKey)) };
}

export type RoadmapGroup = { id: string; title: string; color?: string; tasks: RoadmapTask[] };

export type GroupBy = "epic" | "person";

/** The tickets under their epic or their assignee, the ones without either last. `none` is the id of that group. */
export function groupTasks(
  tasks: readonly RoadmapTask[],
  by: GroupBy,
  names: ReadonlyMap<string, { title: string; color?: string }>,
  noneTitle: string,
): RoadmapGroup[] {
  const groups = new Map<string, RoadmapGroup>();
  for (const task of tasks) {
    const key = (by === "epic" ? task.epicId : task.assigneeId) ?? "none";
    const known = names.get(key);
    const id = key !== "none" && !known ? "none" : key;
    let group = groups.get(id);
    if (!group) {
      const info = names.get(id);
      group = { id, title: id === "none" ? noneTitle : (info?.title ?? id), color: info?.color, tasks: [] };
      groups.set(id, group);
    }
    group.tasks.push(task);
  }
  return [...groups.values()].sort((a, b) => (a.id === "none" ? 1 : b.id === "none" ? -1 : a.title.localeCompare(b.title)));
}

export type Zoom = "month" | "quarter";
export const PX_PER_DAY: Record<Zoom, number> = { month: 16, quarter: 4 };
export const ROW_HEIGHT = 36;
export const GROUP_HEIGHT = 30;
export const BAR_HEIGHT = 22;
export const MIN_BAR_WIDTH = 8;

export type Bar = {
  id: string;
  x: number;
  width: number;
  /** Vertical middle of the row, where the lines meet the bar. */
  cy: number;
  schedule: Schedule;
};

export type Tick = { x: number; day: number; kind: "month" | "quarter" };

export type RoadmapLayout = {
  origin: number;
  width: number;
  height: number;
  bars: Map<string, Bar>;
  headers: { id: string; title: string; color?: string; y: number }[];
  ticks: Tick[];
  todayX: number | null;
  /** The tickets with nothing to place them on the timeline. */
  unscheduled: RoadmapTask[];
};

/** The first day of the month `day` is in, and of the next one. */
function monthStart(day: number, add = 0): number {
  const d = dayToDate(day);
  return localDay(new Date(d.getFullYear(), d.getMonth() + add, 1));
}

export function layoutRoadmap(input: {
  groups: readonly RoadmapGroup[];
  schedules: ReadonlyMap<string, Schedule>;
  zoom: Zoom;
  today: number;
}): RoadmapLayout {
  const { groups, schedules, zoom, today } = input;
  const ppd = PX_PER_DAY[zoom];
  const unscheduled: RoadmapTask[] = [];

  let min = today;
  let max = today;
  for (const group of groups) {
    for (const task of group.tasks) {
      const schedule = schedules.get(task.id);
      if (!schedule) continue;
      min = Math.min(min, schedule.start);
      max = Math.max(max, schedule.end);
    }
  }
  // A little air on both sides, and whole months so the first and last tick are not cut.
  const origin = monthStart(min - 7);
  const last = monthStart(max + 7, 1);
  const width = (last - origin) * ppd;

  const bars = new Map<string, Bar>();
  const headers: RoadmapLayout["headers"] = [];
  let y = 0;
  for (const group of groups) {
    const scheduled = group.tasks.filter((task) => schedules.has(task.id));
    unscheduled.push(...group.tasks.filter((task) => !schedules.has(task.id)));
    if (scheduled.length === 0) continue;
    headers.push({ id: group.id, title: group.title, color: group.color, y });
    y += GROUP_HEIGHT;
    for (const task of scheduled) {
      const schedule = schedules.get(task.id)!;
      bars.set(task.id, {
        id: task.id,
        x: (schedule.start - origin) * ppd,
        width: Math.max((schedule.end - schedule.start + 1) * ppd, MIN_BAR_WIDTH),
        cy: y + ROW_HEIGHT / 2,
        schedule,
      });
      y += ROW_HEIGHT;
    }
  }

  const ticks: Tick[] = [];
  for (let day = origin; day < last; day = monthStart(day, 1)) {
    const month = dayToDate(day).getMonth();
    if (zoom === "month" || month % 3 === 0) ticks.push({ x: (day - origin) * ppd, day, kind: zoom });
  }

  return {
    origin,
    width,
    height: y,
    bars,
    headers,
    ticks,
    todayX: today >= origin && today < last ? (today - origin) * ppd + ppd / 2 : null,
    unscheduled,
  };
}

/** A path through the points with every corner rounded by up to `radius`. */
export function roundedPath(points: readonly [number, number][], radius: number): string {
  if (points.length < 2) return "";
  let d = `M${points[0][0]},${points[0][1]}`;
  for (let i = 1; i < points.length - 1; i++) {
    const [px, py] = points[i - 1];
    const [x, y] = points[i];
    const [nx, ny] = points[i + 1];
    const before = Math.hypot(x - px, y - py);
    const after = Math.hypot(nx - x, ny - y);
    const r = Math.min(radius, before / 2, after / 2);
    if (r <= 0) {
      d += ` L${x},${y}`;
      continue;
    }
    const ax = x + ((px - x) / before) * r;
    const ay = y + ((py - y) / before) * r;
    const bx = x + ((nx - x) / after) * r;
    const by = y + ((ny - y) / after) * r;
    d += ` L${ax},${ay} Q${x},${y} ${bx},${by}`;
  }
  const [lx, ly] = points[points.length - 1];
  return `${d} L${lx},${ly}`;
}

const GAP = 10;

/**
 * The line from the end of the blocker to the start of the blocked ticket, in right angles. When the blocked ticket
 * starts well after the blocker ends the line goes straight across; otherwise it leaves to the right, runs in the
 * space between two rows and enters from the left, so it never crosses the bars it joins.
 */
export function edgePath(from: Bar, to: Bar, radius = 6): string {
  const x1 = from.x + from.width;
  const y1 = from.cy;
  const x2 = to.x;
  const y2 = to.cy;
  if (y1 === y2) return roundedPath([[x1, y1], [x2, y2]], radius);
  if (x2 - x1 >= GAP * 2) {
    const mx = x1 + GAP;
    return roundedPath([[x1, y1], [mx, y1], [mx, y2], [x2, y2]], radius);
  }
  const lane = y2 + (y2 > y1 ? -1 : 1) * (ROW_HEIGHT / 2);
  return roundedPath(
    [[x1, y1], [x1 + GAP, y1], [x1 + GAP, lane], [x2 - GAP, lane], [x2 - GAP, y2], [x2, y2]],
    radius,
  );
}
