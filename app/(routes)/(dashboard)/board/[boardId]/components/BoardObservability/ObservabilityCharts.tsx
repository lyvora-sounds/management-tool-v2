"use client";

import { useEffect, useState, type KeyboardEvent } from "react";
import { labelIndexes } from "@/lib/metrics/observabilityDashboard";
import type { Burndown, VelocityTrendBucket, VelocityTrendsResult } from "@/lib/metrics/storyPoints";
import { Empty, useObservabilityFormat } from "./ObservabilityParts";

const H = 220;
const PAD = { top: 12, right: 12, bottom: 28, left: 40 };
const PLOT_H = H - PAD.top - PAD.bottom;

/** The width the chart is drawn at, so its labels keep their size on narrow screens. */
function useChartWidth() {
  const [node, ref] = useState<HTMLElement | null>(null);
  const [width, setWidth] = useState(560);
  useEffect(() => {
    if (!node || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      const next = Math.round(entry?.contentRect.width ?? 0);
      if (next > 0) setWidth(Math.max(240, next));
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [node]);
  return { ref, W: width, PLOT_W: width - PAD.left - PAD.right };
}

/** Enter or Space opens a point; the arrow keys move between points, so a chart is one tab stop. */
function onPointKey(action: () => void) {
  return (event: KeyboardEvent<SVGGElement>) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      action();
      return;
    }
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const points = Array.from(event.currentTarget.ownerSVGElement?.querySelectorAll<SVGGElement>('[role="button"]') ?? []);
    points[points.indexOf(event.currentTarget) + step]?.focus();
  };
}

function niceMax(value: number) {
  if (value <= 4) return 4;
  const raw = value / 4;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map((m) => m * magnitude).find((s) => s >= raw) ?? magnitude * 10;
  return step * 4;
}

function YAxis({ max, width, format }: { max: number; width: number; format: (n: number) => string }) {
  return (
    <g aria-hidden>
      {[0, 1, 2, 3, 4].map((i) => {
        const y = PAD.top + PLOT_H - (PLOT_H * i) / 4;
        return (
          <g key={i}>
            <line x1={PAD.left} x2={width - PAD.right} y1={y} y2={y} className="stroke-border" strokeDasharray={i === 0 ? undefined : "3 3"} />
            <text x={PAD.left - 6} y={y + 4} textAnchor="end" className="fill-muted-foreground text-xs">
              {format((max * i) / 4)}
            </text>
          </g>
        );
      })}
    </g>
  );
}

export function VelocityChart({ velocity, onSelect }: { velocity: VelocityTrendsResult; onSelect: (bucket: VelocityTrendBucket) => void }) {
  const f = useObservabilityFormat();
  const { t } = f;
  const [active, setActive] = useState<number | null>(null);
  const { ref, W, PLOT_W } = useChartWidth();
  const [focusIndex, setFocusIndex] = useState(0);
  const buckets = velocity.buckets;
  if (buckets.length === 0 || velocity.totalCompletedTasks === 0) return <Empty>{t("emptyVelocity")}</Empty>;

  const max = niceMax(Math.max(...buckets.map((b) => b.achievedPoints)));
  const slot = PLOT_W / buckets.length;
  const barWidth = Math.max(1, Math.min(36, slot * 0.7));
  const x = (i: number) => PAD.left + slot * i + slot / 2;
  const y = (v: number) => PAD.top + PLOT_H - (v / max) * PLOT_H;
  const period = (b: VelocityTrendBucket) => (velocity.interval === "month" ? f.month(b.periodStart) : f.day(b.periodStart));
  const describe = (b: VelocityTrendBucket) =>
    t("velocityPoint", { period: period(b), points: f.number(b.achievedPoints), tasks: b.completedTasks });
  const line = buckets.map((b, i) => `${i === 0 ? "M" : "L"}${x(i)},${y(b.achievedPoints)}`).join(" ");
  const shown = active !== null ? buckets[active] : undefined;

  return (
    <figure ref={ref} className="flex flex-col gap-2">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="group" aria-label={t("velocityChartLabel", { points: f.number(velocity.totalAchievedPoints), periods: buckets.length })} data-testid="velocity-chart">
        <YAxis max={max} width={W} format={f.number} />
        {buckets.map((b, i) => {
          const height = Math.max(b.achievedPoints > 0 ? 2 : 0, PAD.top + PLOT_H - y(b.achievedPoints));
          return (
            <g
              key={b.periodKey}
              role="button"
              tabIndex={i === Math.min(focusIndex, buckets.length - 1) ? 0 : -1}
              aria-label={describe(b)}
              data-testid="velocity-point"
              className="cursor-pointer outline-none"
              onClick={() => onSelect(b)}
              onKeyDown={onPointKey(() => onSelect(b))}
              onMouseEnter={() => setActive(i)}
              onMouseLeave={() => setActive(null)}
              onFocus={() => { setActive(i); setFocusIndex(i); }}
              onBlur={() => setActive(null)}
            >
              <rect x={PAD.left + slot * i} y={PAD.top} width={slot} height={PLOT_H} className={active === i ? "fill-muted" : "fill-transparent"} />
              <rect x={x(i) - barWidth / 2} y={PAD.top + PLOT_H - height} width={barWidth} height={height} rx={Math.min(3, barWidth / 2)} className="fill-primary/70" />
            </g>
          );
        })}
        <path d={line} fill="none" className="pointer-events-none stroke-primary" strokeWidth={1.5} aria-hidden />
        {buckets.length <= 40 &&
          buckets.map((b, i) => <circle key={b.periodKey} cx={x(i)} cy={y(b.achievedPoints)} r={active === i ? 4 : 2.5} className="pointer-events-none fill-primary" aria-hidden />)}
        {labelIndexes(buckets.length, Math.max(2, Math.min(7, Math.floor(PLOT_W / 90)))).map((i) => (
          <text key={i} x={Math.min(Math.max(x(i), PAD.left + 16), W - PAD.right - 20)} y={H - 8} textAnchor="middle" className="fill-muted-foreground text-xs" aria-hidden>
            {period(buckets[i]!)}
          </text>
        ))}
      </svg>
      <figcaption className="min-h-4 text-xs text-muted-foreground" aria-live="polite">
        {shown ? describe(shown) : t("chartHint")}
      </figcaption>
    </figure>
  );
}

export function BurndownChart({ burndown, onSelect }: { burndown: Burndown; onSelect: (periodKey: string) => void }) {
  const f = useObservabilityFormat();
  const { t } = f;
  const [active, setActive] = useState<number | null>(null);
  const { ref, W, PLOT_W } = useChartWidth();
  const [focusIndex, setFocusIndex] = useState(1);
  const points = burndown.points;
  if (points.length < 2 || !burndown.startAt || !burndown.endAt) return <Empty>{t("emptyBurndown")}</Empty>;

  const start = new Date(burndown.startAt).getTime();
  const span = Math.max(1, new Date(burndown.endAt).getTime() - start);
  const max = niceMax(Math.max(burndown.plannedPoints, ...points.map((p) => p.remainingPoints)));
  const x = (iso: string) => PAD.left + ((new Date(iso).getTime() - start) / span) * PLOT_W;
  const y = (v: number) => PAD.top + PLOT_H - (v / max) * PLOT_H;
  const path = (pick: (p: (typeof points)[number]) => number) => points.map((p, i) => `${i === 0 ? "M" : "L"}${x(p.at)},${y(pick(p))}`).join(" ");
  const describe = (p: (typeof points)[number]) =>
    t("burndownPoint", { date: f.day(p.at), points: f.number(p.remainingPoints), tasks: p.remainingTasks, ideal: f.number(p.idealPoints) });
  const shown = active !== null ? points[active] : undefined;
  const last = points[points.length - 1]!;

  return (
    <figure ref={ref} className="flex flex-col gap-2">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="group" aria-label={t("burndownChartLabel", { planned: f.number(burndown.plannedPoints), remaining: f.number(last.remainingPoints) })} data-testid="burndown-chart">
        <YAxis max={max} width={W} format={f.number} />
        <path d={path((p) => p.idealPoints)} fill="none" className="stroke-muted-foreground" strokeDasharray="5 4" strokeWidth={1.5} aria-hidden />
        <path d={path((p) => p.remainingPoints)} fill="none" className="stroke-emerald-500" strokeWidth={2} aria-hidden />
        {points.map((p, i) => {
          if (p.periodKey === null) return <circle key="start" cx={x(p.at)} cy={y(p.remainingPoints)} r={3} className="fill-emerald-500" aria-hidden />;
          const key = p.periodKey;
          return (
            <g
              key={key}
              role="button"
              tabIndex={i === Math.min(focusIndex, points.length - 1) ? 0 : -1}
              aria-label={describe(p)}
              data-testid="burndown-point"
              className="cursor-pointer outline-none"
              onClick={() => onSelect(key)}
              onKeyDown={onPointKey(() => onSelect(key))}
              onMouseEnter={() => setActive(i)}
              onMouseLeave={() => setActive(null)}
              onFocus={() => { setActive(i); setFocusIndex(i); }}
              onBlur={() => setActive(null)}
            >
              <circle cx={x(p.at)} cy={y(p.remainingPoints)} r={9} className="fill-transparent" />
              <circle cx={x(p.at)} cy={y(p.remainingPoints)} r={active === i ? 5 : points.length > 40 ? 2 : 3.5} className="fill-emerald-500" />
            </g>
          );
        })}
        {labelIndexes(points.length, Math.max(2, Math.min(7, Math.floor(PLOT_W / 90)))).map((i) => (
          <text key={i} x={Math.min(Math.max(x(points[i]!.at), PAD.left + 16), W - PAD.right - 20)} y={H - 8} textAnchor="middle" className="fill-muted-foreground text-xs" aria-hidden>
            {f.day(points[i]!.at)}
          </text>
        ))}
      </svg>
      <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 bg-emerald-500" aria-hidden />{t("burndownRemaining")}</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-4 border-t-2 border-dashed border-muted-foreground" aria-hidden />{t("burndownIdeal")}</span>
      </div>
      <figcaption className="min-h-4 text-xs text-muted-foreground" aria-live="polite">
        {shown ? describe(shown) : t("chartHint")}
      </figcaption>
    </figure>
  );
}
