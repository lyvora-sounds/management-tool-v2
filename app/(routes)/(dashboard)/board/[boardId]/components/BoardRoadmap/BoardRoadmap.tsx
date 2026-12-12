"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Sparkles, TriangleAlert } from "lucide-react";
import { ActivateKikiDialog } from "@/components/Kiki/ActivateKikiDialog";
import { dateLocale } from "@/i18n/routing";
import { apiFetch } from "@/lib/apiClient";
import { assignmentMismatch, toQuarterRanges, type BoardQuarterDto } from "@/lib/boardQuarters";
import { boardTaskHref } from "@/lib/boardTaskUrl";
import {
  BAR_HEIGHT,
  chainOf,
  criticalPath,
  dayToDate,
  edgeKey,
  edgePath,
  findConflicts,
  groupTasks,
  layoutRoadmap,
  localDay,
  PX_PER_DAY,
  scheduleOf,
  type Bar,
  type GroupBy,
  type RoadmapEdge,
  type RoadmapTask,
  type Zoom,
} from "@/lib/roadmap";
import { formatTicketKey } from "@/lib/ticketLinks";
import { cn } from "@/lib/utils";
import { useBoardAccess } from "../BoardAccess";
import { useBoardRelations } from "../BoardRelations";
import { RelationSuggestionList } from "../RelationSuggestionList";
import { useBoardStore } from "../../store/useBoardStore";
import type { BoardUser, ListWithTasks } from "../TaskCard/TaskCard.types";
import { RoadmapWeekList } from "./RoadmapWeekList";

const HEADER_HEIGHT = 32;
/** A bar narrower than this shows its name beside it instead of inside. */
const LABEL_INSIDE_MIN = 96;

type Drag = { id: string; startX: number; days: number; moved: boolean };

function addDays(value: Date | string | null, days: number): Date | null {
  if (!value) return null;
  const d = new Date(value);
  d.setDate(d.getDate() + days);
  return d;
}

type Props = {
  lists: ListWithTasks[];
  boardUsers: BoardUser[];
  epics: { id: string; title: string; color: string }[];
  boardQuarters: BoardQuarterDto[];
};

/**
 * The board in time: every ticket with dates (or a quarter) is a bar, grouped by epic or person, and the "blocks"
 * relations are lines from the end of one bar to the start of the next. A ticket that starts before its blocker ends is
 * flagged in red and listed on top; the chain that sets the last delivery date is drawn in amber. Hovering or focusing a
 * ticket lights its whole chain. Dragging a bar moves its dates through the same route as the ticket's date picker.
 * On a phone the same data is a list by week.
 */
export function BoardRoadmap({ lists, boardUsers, epics, boardQuarters }: Props) {
  const t = useTranslations("roadmap");
  const tSuggest = useTranslations("relationSuggestions");
  const tQuarters = useTranslations("quarters");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { canEdit, boardKey } = useBoardAccess();
  const { relations, suggestions: proposed, suggestStatus, suggest } = useBoardRelations();
  const [activating, setActivating] = useState(false);
  const updateTask = useBoardStore((s) => s.updateTask);

  const [zoom, setZoom] = useState<Zoom>("month");
  const [groupBy, setGroupBy] = useState<GroupBy>("epic");
  const [focusId, setFocusId] = useState<string | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const barRefs = useRef(new Map<string, HTMLButtonElement>());
  const dragRef = useRef<Drag | null>(null);
  const suppressClick = useRef(false);

  const quarterRanges = useMemo(() => toQuarterRanges(boardQuarters), [boardQuarters]);
  const today = useMemo(() => localDay(new Date()), []);

  const { tasks, listOf } = useMemo(() => {
    const listOf = new Map<string, string>();
    const tasks: RoadmapTask[] = [];
    for (const list of lists) {
      for (const task of list.tasks) {
        listOf.set(task.id, list.id);
        tasks.push({
          id: task.id,
          key: boardKey ? formatTicketKey(boardKey, task.number) : `#${task.number}`,
          title: task.title,
          completed: task.completed,
          startDate: task.startDate,
          dueDate: task.dueDate,
          quarter: task.quarter,
          epicId: task.epicId,
          assigneeId: task.assigneeId,
        });
      }
    }
    return { tasks, listOf };
  }, [lists, boardKey]);

  const taskById = useMemo(() => new Map(tasks.map((task) => [task.id, task])), [tasks]);
  const schedules = useMemo(() => {
    const map = new Map<string, NonNullable<ReturnType<typeof scheduleOf>>>();
    for (const task of tasks) {
      const schedule = scheduleOf(task, quarterRanges);
      if (schedule) map.set(task.id, schedule);
    }
    return map;
  }, [tasks, quarterRanges]);
  const completed = useMemo(() => new Map(tasks.map((task) => [task.id, task.completed])), [tasks]);

  // Only "blocks" are lines; related and duplicates say nothing about order. A line needs both tickets on the roadmap.
  const edges = useMemo<RoadmapEdge[]>(
    () =>
      relations
        .filter((r) => r.type === "blocks" && schedules.has(r.fromTaskId) && schedules.has(r.toTaskId))
        .map((r) => ({ from: r.fromTaskId, to: r.toTaskId })),
    [relations, schedules],
  );

  // What Kiki proposed, as far as both tickets are still on the board. Drawn dotted; never part of the dates' checks.
  const suggestions = useMemo(() => proposed.filter((s) => taskById.has(s.from.id) && taskById.has(s.to.id)), [proposed, taskById]);

  const conflicts = useMemo(() => findConflicts(edges, schedules, completed), [edges, schedules, completed]);
  const critical = useMemo(() => criticalPath(edges, schedules, completed), [edges, schedules, completed]);
  const conflictKeys = useMemo(() => new Set(conflicts.map((c) => edgeKey({ from: c.blockerId, to: c.blockedId }))), [conflicts]);
  const conflictedIds = useMemo(() => new Set(conflicts.map((c) => c.blockedId)), [conflicts]);
  const criticalIds = useMemo(() => new Set(critical?.ids ?? []), [critical]);

  const names = useMemo(() => {
    const map = new Map<string, { title: string; color?: string }>();
    if (groupBy === "epic") for (const epic of epics) map.set(epic.id, { title: epic.title, color: epic.color });
    else for (const user of boardUsers) map.set(user.id, { title: user.name || user.email });
    return map;
  }, [groupBy, epics, boardUsers]);

  const groups = useMemo(
    () => groupTasks(tasks, groupBy, names, groupBy === "epic" ? t("noEpic") : t("unassigned")),
    [tasks, groupBy, names, t],
  );
  const layout = useMemo(() => layoutRoadmap({ groups, schedules, zoom, today }), [groups, schedules, zoom, today]);
  const ppd = PX_PER_DAY[zoom];

  // While a bar is dragged it is drawn at its new place and the lines follow it.
  const bars = useMemo(() => {
    if (!drag || drag.days === 0) return layout.bars;
    const moved = new Map(layout.bars);
    const bar = moved.get(drag.id);
    if (bar) moved.set(drag.id, { ...bar, x: bar.x + drag.days * ppd });
    return moved;
  }, [layout.bars, drag, ppd]);

  const chain = useMemo(() => (focusId ? chainOf(focusId, edges) : null), [focusId, edges]);

  useEffect(() => {
    const el = scroller.current;
    if (el && layout.todayX !== null) el.scrollLeft = Math.max(0, layout.todayX - el.clientWidth / 3);
    // Only when the view opens or the scale changes: scrolling again after every edit would pull the view away.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom, groupBy]);

  const open = (taskId: string) => router.replace(boardTaskHref(pathname, searchParams, taskId), { scroll: false });

  const fmtDay = (day: number) => dayToDate(day).toLocaleDateString(dateLocale(locale), { day: "numeric", month: "short" });
  const rangeOf = (id: string) => {
    const schedule = schedules.get(id)!;
    const task = taskById.get(id)!;
    if (schedule.source === "quarter") return t("plannedFor", { quarter: task.quarter ?? "" });
    return schedule.start === schedule.end
      ? fmtDay(schedule.start)
      : t("range", { start: fmtDay(schedule.start), end: fmtDay(schedule.end) });
  };

  const commitMove = async (id: string, days: number) => {
    const task = lists.flatMap((l) => l.tasks).find((x) => x.id === id);
    const listId = listOf.get(id);
    if (!task || !listId || days === 0) return;
    const startDate = addDays(task.startDate, days);
    const dueDate = addDays(task.dueDate, days);
    const mismatch = assignmentMismatch(task.quarter, { startDate, dueDate }, quarterRanges);
    if (mismatch) {
      toast.error(mismatch === "unknown" ? tQuarters("unknownQuarter") : tQuarters("dateMismatch"));
      return;
    }
    const before = { startDate: task.startDate, dueDate: task.dueDate };
    updateTask(listId, id, { startDate, dueDate });
    try {
      const response = await apiFetch(`/api/tasks/updateTask/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ startDate: startDate?.toISOString() ?? null, dueDate: dueDate?.toISOString() ?? null }),
      });
      if (!response.ok) throw new Error(String(response.status));
    } catch {
      updateTask(listId, id, before);
      toast.error(t("moveFailed"));
    }
  };

  const draggable = (id: string) => {
    if (!canEdit) return false;
    const task = lists.flatMap((l) => l.tasks).find((x) => x.id === id);
    return Boolean(task && (task.startDate || task.dueDate));
  };

  const onPointerDown = (event: React.PointerEvent<HTMLButtonElement>, id: string) => {
    if (event.button !== 0 || !draggable(id)) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { id, startX: event.clientX, days: 0, moved: false };
    setDrag(dragRef.current);
  };
  const onPointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    const current = dragRef.current;
    if (!current) return;
    const dx = event.clientX - current.startX;
    if (!current.moved && Math.abs(dx) < 4) return;
    const next = { ...current, moved: true, days: Math.round(dx / ppd) };
    dragRef.current = next;
    setDrag(next);
  };
  const finishDrag = (event: React.PointerEvent<HTMLButtonElement>, cancel = false) => {
    const current = dragRef.current;
    if (!current) return;
    dragRef.current = null;
    setDrag(null);
    event.currentTarget.releasePointerCapture?.(event.pointerId);
    if (cancel || !current.moved) return;
    // The click that follows a drag must not open the ticket.
    suppressClick.current = true;
    setTimeout(() => (suppressClick.current = false), 0);
    void commitMove(current.id, current.days);
  };
  const onKeyDown = (event: React.KeyboardEvent, id: string) => {
    const step = event.key === "ArrowRight" ? "to" : event.key === "ArrowLeft" ? "from" : null;
    if (!step) return;
    const next = edges
      .filter((e) => (step === "to" ? e.from === id : e.to === id))
      .map((e) => (step === "to" ? e.to : e.from))
      .sort((a, b) => (bars.get(a)?.cy ?? 0) - (bars.get(b)?.cy ?? 0))[0];
    if (!next) return;
    event.preventDefault();
    barRefs.current.get(next)?.focus();
  };

  const barLabel = (id: string) => {
    const task = taskById.get(id)!;
    const flags = [
      task.completed ? t("doneMark") : null,
      conflictedIds.has(id) ? t("conflictMark") : null,
      criticalIds.has(id) ? t("criticalMark") : null,
    ].filter(Boolean);
    return [`${task.key} ${task.title}`, rangeOf(id), ...flags].join(", ");
  };

  const monthLabel = (day: number, kind: "month" | "quarter") => {
    const d = dayToDate(day);
    if (kind === "quarter") return `${d.getFullYear()} Q${Math.floor(d.getMonth() / 3) + 1}`;
    return d.toLocaleDateString(dateLocale(locale), { month: "short", year: d.getMonth() === 0 ? "numeric" : undefined });
  };

  const bodyHeight = layout.height;
  const totalHeight = HEADER_HEIGHT + bodyHeight;
  const edgeLines = edges
    .map((edge) => ({ edge, from: bars.get(edge.from), to: bars.get(edge.to) }))
    .filter((e): e is { edge: RoadmapEdge; from: Bar; to: Bar } => Boolean(e.from && e.to));

  const suggestionLines = suggestions
    .map((suggestion) => ({ suggestion, from: bars.get(suggestion.from.id), to: bars.get(suggestion.to.id) }))
    .filter((e): e is { suggestion: (typeof suggestions)[number]; from: Bar; to: Bar } => Boolean(e.from && e.to));
  const suggestMessage = (
    { loading: "loading", done: suggestions.length === 0 ? "none" : null, no_key: "noKey", unavailable: "unavailable", too_few: "tooFew", rate_limited: "rateLimited", error: "error", idle: null } as const
  )[suggestStatus];

  const hasBars = layout.bars.size > 0;
  const barColor = (id: string) => {
    const task = taskById.get(id)!;
    if (groupBy !== "epic" || !task.epicId) return undefined;
    return epics.find((e) => e.id === task.epicId)?.color;
  };

  const segment = (current: string, items: readonly { value: string; label: string }[], onChange: (value: string) => void, label: string) => (
    <div role="group" aria-label={label} className="inline-flex rounded-lg border p-0.5">
      {items.map((item) => (
        <button
          key={item.value}
          type="button"
          aria-pressed={current === item.value}
          onClick={() => onChange(item.value)}
          className={cn(
            "cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors pointer-coarse:min-h-9",
            current === item.value ? "bg-secondary text-secondary-foreground" : "text-muted-foreground hover:bg-muted",
          )}
        >
          {item.label}
        </button>
      ))}
    </div>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3" data-testid="roadmap">
      <div className="flex flex-wrap items-center gap-2">
        <div className="hidden items-center gap-2 md:flex">
          {segment(zoom, [{ value: "month", label: t("zoomMonth") }, { value: "quarter", label: t("zoomQuarter") }], (v) => setZoom(v as Zoom), t("zoom"))}
          {segment(groupBy, [{ value: "epic", label: t("byEpic") }, { value: "person", label: t("byPerson") }], (v) => setGroupBy(v as GroupBy), t("groupBy"))}
          <button
            type="button"
            onClick={() => {
              const el = scroller.current;
              if (el && layout.todayX !== null) el.scrollTo({ left: Math.max(0, layout.todayX - el.clientWidth / 3), behavior: "smooth" });
            }}
            className="cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted"
          >
            {t("today")}
          </button>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => void suggest()}
            disabled={suggestStatus === "loading"}
            title={tSuggest("hint")}
            data-testid="roadmap-suggest"
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors hover:bg-muted disabled:cursor-wait disabled:opacity-60 pointer-coarse:min-h-11"
          >
            <Sparkles size={12} aria-hidden />
            {tSuggest("ask")}
          </button>
        )}
        <span role="status" aria-live="polite" className="text-xs text-muted-foreground" data-testid="roadmap-suggest-status">
          {suggestMessage ? tSuggest(suggestMessage) : ""}
        </span>
        {suggestStatus === "no_key" && (
          <>
            <button type="button" onClick={() => setActivating(true)} className="rounded-full border px-2.5 py-0.5 text-xs font-medium hover:bg-muted" data-testid="roadmap-suggest-activate">
              {tSuggest("turnOn")}
            </button>
            <ActivateKikiDialog open={activating} onOpenChange={setActivating} onActivated={() => void suggest()} />
          </>
        )}
        {critical && (
          <span
            title={t("criticalHint")}
            className="inline-flex items-center rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300"
          >
            {t("critical", { count: critical.ids.length, days: critical.spanDays })}
          </span>
        )}
      </div>

      {suggestions.length > 0 && (
        <section className="flex flex-col gap-2 rounded-lg border px-3 py-2" aria-label={tSuggest("title", { count: suggestions.length })} data-testid="roadmap-suggestions">
          <h3 className="flex items-center gap-2 text-sm font-medium">
            <Sparkles size={14} aria-hidden className="text-primary" />
            {tSuggest("title", { count: suggestions.length })}
          </h3>
          <RelationSuggestionList items={suggestions} onOpenTicket={open} />
          <p className="hidden text-xs text-muted-foreground md:block">{tSuggest("legend")}</p>
        </section>
      )}

      {conflicts.length > 0 && (
        <details className="rounded-lg border border-red-500/40 bg-red-500/5 px-3 py-2 text-sm" data-testid="roadmap-conflicts">
          <summary className="flex cursor-pointer items-center gap-2 font-medium text-red-700 dark:text-red-300">
            <TriangleAlert size={14} aria-hidden />
            {t("conflicts", { count: conflicts.length })}
          </summary>
          <ul role="list" className="mt-2 flex flex-col gap-1">
            {conflicts.map((c) => (
              <li key={edgeKey({ from: c.blockerId, to: c.blockedId })} className="flex flex-wrap items-center gap-x-1.5">
                <button type="button" onClick={() => open(c.blockedId)} className="cursor-pointer font-mono text-xs underline-offset-2 hover:underline">
                  {taskById.get(c.blockedId)?.key}
                </button>
                <span className="text-muted-foreground">{t("conflictLine", { days: c.days })}</span>
                <button type="button" onClick={() => open(c.blockerId)} className="cursor-pointer font-mono text-xs underline-offset-2 hover:underline">
                  {taskById.get(c.blockerId)?.key}
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}

      {!hasBars && layout.unscheduled.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">{t("empty")}</p>}

      {/* Phone: a list by week. */}
      <div className="md:hidden">
        <RoadmapWeekList tasks={tasks} schedules={schedules} edges={edges} conflicts={conflicts} criticalIds={criticalIds} onOpen={open} />
      </div>

      {/* Desktop: the timeline. */}
      {hasBars && (
        <div className="hidden min-h-0 flex-1 flex-col gap-2 md:flex">
          <p id="roadmap-keys" className="sr-only">
            {t("keyboardHint")}
          </p>
          <div ref={scroller} className="relative min-h-0 flex-1 overflow-auto rounded-xl border bg-card" aria-label={t("timeline")} role="region" tabIndex={-1}>
            <div className="relative" style={{ width: layout.width, height: totalHeight }}>
              <svg width={layout.width} height={totalHeight} className="absolute inset-0" aria-hidden focusable="false">
                <defs>
                  {(
                    [
                      ["roadmap-arrow", "fill-muted-foreground"],
                      ["roadmap-arrow-critical", "fill-amber-500"],
                      ["roadmap-arrow-conflict", "fill-red-500"],
                      ["roadmap-arrow-suggested", "fill-primary"],
                    ] as const
                  ).map(([id, fill]) => (
                    <marker key={id} id={id} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5" markerHeight="5" orient="auto">
                      <path d="M0,0 L8,4 L0,8 z" className={fill} />
                    </marker>
                  ))}
                </defs>
                <rect x={0} y={0} width={layout.width} height={HEADER_HEIGHT} className="fill-muted/40" />
                {layout.ticks.map((tick) => (
                  <g key={tick.day}>
                    <line x1={tick.x} x2={tick.x} y1={0} y2={totalHeight} className="stroke-border" />
                    <text x={tick.x + 6} y={14} className="fill-muted-foreground text-xs font-medium">
                      {monthLabel(tick.day, tick.kind)}
                    </text>
                  </g>
                ))}
                {layout.todayX !== null && (
                  <g>
                    <line x1={layout.todayX} x2={layout.todayX} y1={HEADER_HEIGHT - 3} y2={totalHeight} className="stroke-primary" strokeWidth={1.5} strokeDasharray="4 3" />
                    <text x={layout.todayX + 4} y={HEADER_HEIGHT - 5} className="fill-primary text-xs font-semibold">
                      {t("todayLine")}
                    </text>
                  </g>
                )}
                <g transform={`translate(0,${HEADER_HEIGHT})`}>
                  {edgeLines.map(({ edge, from, to }) => {
                    const key = edgeKey(edge);
                    const inConflict = conflictKeys.has(key);
                    const onCritical = critical?.edges.has(key) ?? false;
                    const lit = !chain || chain.edges.has(key);
                    return (
                      <g key={key} className={cn(inConflict ? "text-red-500" : onCritical ? "text-amber-500" : "text-muted-foreground", !lit && "opacity-15")}>
                        <path
                          d={edgePath(from, to)}
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={inConflict || onCritical ? 2.25 : chain && lit ? 2 : 1.25}
                          strokeDasharray={inConflict ? "5 3" : undefined}
                          markerEnd={`url(#${inConflict ? "roadmap-arrow-conflict" : onCritical ? "roadmap-arrow-critical" : "roadmap-arrow"})`}
                          data-testid="roadmap-edge"
                          data-conflict={inConflict || undefined}
                          data-critical={onCritical || undefined}
                        />
                      </g>
                    );
                  })}
                  {suggestionLines.map(({ suggestion, from, to }) => (
                    <g key={`${suggestion.from.id}>${suggestion.to.id}`} className={cn("text-primary", chain && "opacity-15")}>
                      <path
                        d={edgePath(from, to)}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2}
                        strokeLinecap="round"
                        strokeDasharray="1 5"
                        markerEnd="url(#roadmap-arrow-suggested)"
                        data-testid="roadmap-suggested-edge"
                      />
                    </g>
                  ))}
                </g>
              </svg>

              {layout.headers.map((header) => (
                <div key={header.id} className="absolute left-0 flex items-end" style={{ top: HEADER_HEIGHT + header.y, width: layout.width, height: 30 }}>
                  <span className="sticky left-3 mb-1 inline-flex items-center gap-1.5 rounded-md bg-card/90 px-1.5 text-xs font-semibold text-foreground">
                    {header.color && <span aria-hidden className="size-2 rounded-full" style={{ background: header.color }} />}
                    {header.title}
                  </span>
                </div>
              ))}

              {[...bars.values()].map((bar) => {
                const task = taskById.get(bar.id)!;
                const dim = chain && !chain.ids.has(bar.id);
                const inConflict = conflictedIds.has(bar.id);
                const onCritical = criticalIds.has(bar.id);
                const fromQuarter = bar.schedule.source === "quarter";
                const inside = bar.width >= LABEL_INSIDE_MIN;
                const color = barColor(bar.id);
                return (
                  <div
                    key={bar.id}
                    className={cn("absolute transition-opacity", dim && "opacity-25")}
                    style={{ left: bar.x, top: HEADER_HEIGHT + bar.cy - BAR_HEIGHT / 2, height: BAR_HEIGHT }}
                  >
                    <button
                      type="button"
                      ref={(el) => {
                        if (el) barRefs.current.set(bar.id, el);
                        else barRefs.current.delete(bar.id);
                      }}
                      aria-label={barLabel(bar.id)}
                      aria-describedby="roadmap-keys"
                      title={`${task.key} ${task.title}`}
                      data-testid="roadmap-bar"
                      data-id={bar.id}
                      onPointerEnter={() => setFocusId(bar.id)}
                      onPointerLeave={() => setFocusId((current) => (current === bar.id ? null : current))}
                      onFocus={() => setFocusId(bar.id)}
                      onBlur={() => setFocusId((current) => (current === bar.id ? null : current))}
                      onPointerDown={(event) => onPointerDown(event, bar.id)}
                      onPointerMove={onPointerMove}
                      onPointerUp={(event) => finishDrag(event)}
                      onPointerCancel={(event) => finishDrag(event, true)}
                      onClick={() => {
                        if (!suppressClick.current) open(bar.id);
                      }}
                      onKeyDown={(event) => onKeyDown(event, bar.id)}
                      style={{ width: bar.width, height: BAR_HEIGHT, background: fromQuarter ? undefined : color }}
                      className={cn(
                        "flex touch-none items-center overflow-hidden rounded-md border px-1.5 text-left text-xs font-medium outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-ring",
                        canEdit && !fromQuarter && "cursor-grab active:cursor-grabbing",
                        !canEdit && "cursor-pointer",
                        fromQuarter ? "border-dashed bg-muted/60 text-muted-foreground" : !color && "bg-primary/80 text-primary-foreground",
                        color && !fromQuarter && "text-white",
                        task.completed && "opacity-60",
                        onCritical && "ring-2 ring-amber-500",
                        inConflict && "ring-2 ring-red-500",
                      )}
                    >
                      {inside && (
                        <span className="truncate">
                          <span className="font-mono opacity-80">{task.key}</span> {task.title}
                        </span>
                      )}
                    </button>
                    {!inside && (
                      <span className="pointer-events-none absolute top-0 flex h-full items-center whitespace-nowrap pl-3.5 text-xs text-muted-foreground" style={{ left: bar.width }} aria-hidden>
                        <span className="font-mono">{task.key}</span>&nbsp;{task.title.length > 28 ? `${task.title.slice(0, 27)}…` : task.title}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {edges.length > 0 && (
            <section className="sr-only" aria-label={t("dependencies")}>
              <ul role="list">
                {edges.map((edge) => (
                  <li key={edgeKey(edge)}>
                    {t("edgeLine", { from: taskById.get(edge.from)!.key, to: taskById.get(edge.to)!.key })}
                    {conflictKeys.has(edgeKey(edge)) ? ` ${t("conflictMark")}` : ""}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      {layout.unscheduled.length > 0 && (
        <details className="rounded-lg border px-3 py-2 text-sm" data-testid="roadmap-unscheduled">
          <summary className="cursor-pointer font-medium text-muted-foreground">{t("unscheduled", { count: layout.unscheduled.length })}</summary>
          <p className="mt-1 text-xs text-muted-foreground">{t("unscheduledHint")}</p>
          <ul role="list" className="mt-2 flex flex-wrap gap-1.5">
            {layout.unscheduled.map((task) => (
              <li key={task.id}>
                <button
                  type="button"
                  onClick={() => open(task.id)}
                  className="inline-flex min-h-7 max-w-64 cursor-pointer items-center gap-1.5 rounded-md border bg-muted/40 px-2 py-0.5 text-xs hover:bg-muted pointer-coarse:min-h-11"
                >
                  <span className="shrink-0 font-mono text-muted-foreground">{task.key}</span>
                  <span className="truncate">{task.title}</span>
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
