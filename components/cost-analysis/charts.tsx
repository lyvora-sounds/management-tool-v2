"use client";

import { useState } from "react";
import { round2 } from "@/lib/cost-analysis/model";

export const SERVICE_COLORS = {
  cloudRun: "#6BA8D1",
  vercel: "#3D7EA6",
  neonCompute: "#E09B3D",
  neonStore: "#C97A2A",
  clerk: "#B5521F",
  r2: "#D4B43A",
  other: "#7A8F4A",
  llm: "#E08A2E",
  owned: "#5B9BD5",
} as const;

export function formatUsd(n: number): string {
  if (n >= 10_000) return `$${Math.round(n / 1000)}K`;
  if (n >= 1000) return `$${(n / 1000).toFixed(1).replace(/\.0$/, "")}K`;
  if (n >= 100) return `$${Math.round(n)}`;
  return `$${round2(n)}`;
}

export function formatUsdExact(n: number): string {
  if (n === 0) return "$0";
  if (n >= 1_000) return `$${Number(n.toFixed(1)).toLocaleString("en-US")}`;
  if (n >= 10) return `$${Number(n.toFixed(1))}`;
  return `$${round2(n)}`;
}

function niceMax(n: number): number {
  if (n <= 0) return 1;
  const exp = 10 ** Math.floor(Math.log10(n));
  const f = n / exp;
  const nice = f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10;
  return nice * exp;
}

function ticks(max: number, count = 4): number[] {
  return Array.from({ length: count + 1 }, (_, i) => (max * i) / count);
}

function shouldShowXLabel(i: number, n: number) {
  return n <= 6 || i % 2 === 0 || i === n - 1;
}

export type ChartSeries = {
  name: string;
  color: string;
  data: number[];
};

function Legend({ series }: { series: { name: string; color: string }[] }) {
  return (
    <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
      {series.map((s) => (
        <li key={s.name} className="inline-flex items-center gap-1.5">
          <span
            className="size-2.5 shrink-0 rounded-full"
            style={{ background: s.color }}
            aria-hidden
          />
          {s.name}
        </li>
      ))}
    </ul>
  );
}

function ChartTooltipCard({
  title,
  items,
  total,
  totalLabel = "Total",
  anchorPct,
  placement = "auto",
}: {
  title: string;
  items: { name: string; color: string; value: number; pct?: number }[];
  total?: number;
  totalLabel?: string;
  anchorPct: number;
  placement?: "auto" | "above-center";
}) {
  const alignRight = anchorPct > 55;
  const rightOffset = Math.min(42, Math.max(2, 100 - anchorPct + 2));
  const leftOffset = Math.min(42, Math.max(2, anchorPct + 2));
  const posStyle =
    placement === "above-center"
      ? undefined
      : alignRight
        ? { right: `${rightOffset}%`, top: "12%" }
        : { left: `${leftOffset}%`, top: "12%" };

  return (
    <div
      style={posStyle}
      className={`pointer-events-none absolute z-30 min-w-[13.5rem] max-w-[calc(100%-1rem)] rounded-xl border border-zinc-700/80 bg-zinc-900/95 px-3.5 py-2.5 text-xs text-zinc-100 shadow-2xl backdrop-blur-sm ${
        placement === "above-center" ? "left-1/2 bottom-full mb-2 -translate-x-1/2" : ""
      }`}
    >
      <div className="mb-2 text-sm font-semibold text-white">{title}</div>
      <div className="space-y-1">
        {items.map((item) => (
          <div key={item.name} className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-zinc-300">
              <span
                className="size-2.5 shrink-0 rounded-full"
                style={{ background: item.color }}
                aria-hidden
              />
              {item.name}
            </span>
            <span className="ml-4 inline-flex items-center tabular-nums">
              <span className="font-semibold text-white">{formatUsdExact(item.value)}</span>
              {item.pct !== undefined ? (
                <span className="ml-1.5 w-8 text-right text-xs text-zinc-400">
                  {item.pct}%
                </span>
              ) : null}
            </span>
          </div>
        ))}
      </div>
      {total !== undefined ? (
        <div className="mt-2 flex items-center justify-between border-t border-zinc-700/80 pt-1.5">
          <span className="text-zinc-300">{totalLabel}</span>
          <span className="font-semibold tabular-nums text-white">{formatUsdExact(total)}</span>
        </div>
      ) : null}
    </div>
  );
}

const ML = 58;
const MR = 18;
const MT = 34;
const MB = 34;

export function StackedBarChart({
  categories,
  series,
  caption,
  yLabel = "USD / month",
  height = 300,
  width = 920,
  totalLabel = "Total",
  onSelectIndex,
  selectedIndex,
}: {
  categories: string[];
  series: ChartSeries[];
  caption: string;
  yLabel?: string;
  height?: number;
  width?: number;
  totalLabel?: string;
  onSelectIndex?: (index: number) => void;
  selectedIndex?: number | null;
}) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const w = width;
  const h = height;
  const plotW = w - ML - MR;
  const plotH = h - MT - MB;
  const totals = categories.map((_, i) => series.reduce((sum, s) => sum + (s.data[i] ?? 0), 0));
  const max = niceMax(Math.max(...totals, 1));
  const n = categories.length;
  const gap = plotW / Math.max(n, 1);
  const barW = Math.max(10, gap * 0.62);
  const yTicks = ticks(max);

  const hoveredTotal = hoveredIndex !== null ? (totals[hoveredIndex] ?? 0) : 0;
  const hoveredAnchorPct =
    hoveredIndex !== null ? ((ML + hoveredIndex * gap + gap / 2) / w) * 100 : 0;

  return (
    <figure className="w-full">
      <div className="relative" onMouseLeave={() => setHoveredIndex(null)}>
        <svg viewBox={`0 0 ${w} ${h}`} className="h-auto w-full" role="img" aria-label={caption}>
          <text x={ML} y={15} textAnchor="start" className="fill-muted-foreground" fontSize="12">
            {yLabel}
          </text>
          {yTicks.map((t) => {
            const y = MT + plotH - (t / max) * plotH;
            return (
              <g key={t}>
                <line
                  x1={ML}
                  x2={w - MR}
                  y1={y}
                  y2={y}
                  stroke="currentColor"
                  className="text-border"
                  strokeWidth="1"
                />
                <text
                  x={ML - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-muted-foreground"
                  fontSize="12"
                >
                  {formatUsd(t)}
                </text>
              </g>
            );
          })}
          {categories.map((label, i) => {
            const colX = ML + i * gap;
            const x = colX + (gap - barW) / 2;
            const isHovered = hoveredIndex === i;
            const isSelected = selectedIndex === i;
            let y = MT + plotH;

            return (
              <g key={`${label}-${i}`}>
                {isHovered || isSelected ? (
                  <rect
                    x={colX}
                    y={MT}
                    width={gap}
                    height={plotH}
                    rx={4}
                    fill="currentColor"
                    className={isSelected && !isHovered ? "text-foreground/4" : "text-foreground/6"}
                  />
                ) : null}
                {series.map((s) => {
                  const value = s.data[i] ?? 0;
                  const bh = (value / max) * plotH;
                  y -= bh;
                  if (bh <= 0) return null;
                  return (
                    <rect
                      key={s.name}
                      x={x}
                      y={y}
                      width={barW}
                      height={bh}
                      fill={s.color}
                      opacity={hoveredIndex !== null && !isHovered ? 0.72 : 1}
                    >
                      <title>{`${s.name}: ${formatUsdExact(value)} · ${label}`}</title>
                    </rect>
                  );
                })}
                {shouldShowXLabel(i, n) && (
                  <text
                    x={x + barW / 2}
                    y={h - 10}
                    textAnchor="middle"
                    className={isHovered || isSelected ? "fill-foreground font-medium" : "fill-muted-foreground"}
                    fontSize="12"
                  >
                    {label}
                  </text>
                )}
                <rect
                  x={colX}
                  y={MT}
                  width={gap}
                  height={plotH}
                  fill="transparent"
                  className={onSelectIndex ? "cursor-pointer" : undefined}
                  onMouseEnter={() => setHoveredIndex(i)}
                  onClick={() => onSelectIndex?.(i)}
                />
              </g>
            );
          })}
        </svg>
        {hoveredIndex !== null ? (
          <ChartTooltipCard
            title={`${categories[hoveredIndex]} MAU`}
            anchorPct={hoveredAnchorPct}
            total={hoveredTotal}
            totalLabel={totalLabel}
            items={series.map((s) => {
              const value = s.data[hoveredIndex] ?? 0;
              return {
                name: s.name,
                color: s.color,
                value,
                pct: hoveredTotal > 0 ? Math.round((value / hoveredTotal) * 100) : 0,
              };
            })}
          />
        ) : null}
      </div>
      <Legend series={series} />
      <figcaption className="mt-2 text-xs text-muted-foreground">{caption}</figcaption>
    </figure>
  );
}

export function LineChart({
  categories,
  series,
  caption,
  yLabel = "USD / month",
  fill = false,
  referenceLines = [],
  height = 280,
  width = 920,
  totalLabel = "Total",
  showTotal = false,
}: {
  categories: string[];
  series: ChartSeries[];
  caption: string;
  yLabel?: string;
  fill?: boolean;
  referenceLines?: { value: number; label: string }[];
  height?: number;
  width?: number;
  totalLabel?: string;
  showTotal?: boolean;
}) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const w = width;
  const h = height;
  const plotW = w - ML - MR;
  const plotH = h - MT - MB;
  const maxVal = Math.max(
    ...series.flatMap((s) => s.data),
    ...referenceLines.map((r) => r.value),
    1,
  );
  const max = niceMax(maxVal);
  const n = categories.length;
  const yTicks = ticks(max);
  const xAt = (i: number) => ML + (i / Math.max(n - 1, 1)) * plotW;
  const yAt = (v: number) => MT + plotH - (v / max) * plotH;
  const stepW = n > 1 ? plotW / (n - 1) : plotW;

  const hoveredAnchorPct = hoveredIndex !== null ? (xAt(hoveredIndex) / w) * 100 : 0;
  const hoveredTotal =
    hoveredIndex !== null && showTotal
      ? series.reduce((sum, s) => sum + (s.data[hoveredIndex] ?? 0), 0)
      : undefined;

  return (
    <figure className="w-full">
      <div className="relative" onMouseLeave={() => setHoveredIndex(null)}>
        <svg viewBox={`0 0 ${w} ${h}`} className="h-auto w-full" role="img" aria-label={caption}>
          <text x={ML} y={15} textAnchor="start" className="fill-muted-foreground" fontSize="12">
            {yLabel}
          </text>
          {yTicks.map((t) => {
            const y = yAt(t);
            return (
              <g key={t}>
                <line
                  x1={ML}
                  x2={w - MR}
                  y1={y}
                  y2={y}
                  stroke="currentColor"
                  className="text-border"
                  strokeWidth="1"
                />
                <text
                  x={ML - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-muted-foreground"
                  fontSize="12"
                >
                  {formatUsd(t)}
                </text>
              </g>
            );
          })}
          {referenceLines.map((line) => {
            const y = yAt(line.value);
            const labelY = Math.min(MT + plotH - 8, Math.max(MT + 14, y - 6));
            const labelW = Math.max(80, line.label.length * 6.8 + 12);
            return (
              <g key={line.label}>
                <line
                  x1={ML}
                  x2={w - MR}
                  y1={y}
                  y2={y}
                  stroke="currentColor"
                  className="text-muted-foreground"
                  strokeDasharray="4 4"
                  strokeWidth="1.5"
                />
                <rect
                  x={ML + 4}
                  y={labelY - 12}
                  width={labelW}
                  height={16}
                  rx={4}
                  fill="var(--background)"
                  opacity="0.88"
                />
                <text
                  x={ML + 8}
                  y={labelY}
                  textAnchor="start"
                  className="fill-muted-foreground"
                  fontSize="11"
                >
                  {line.label}
                </text>
              </g>
            );
          })}
          {hoveredIndex !== null ? (
            <line
              x1={xAt(hoveredIndex)}
              x2={xAt(hoveredIndex)}
              y1={MT}
              y2={MT + plotH}
              stroke="currentColor"
              className="text-muted-foreground/50"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
          ) : null}
          {series.map((s) => {
            const pts = s.data.map((v, i) => `${xAt(i)},${yAt(v)}`).join(" ");
            const area = `${xAt(0)},${yAt(0)} ${pts} ${xAt(n - 1)},${yAt(0)}`;
            return (
              <g key={s.name}>
                {fill ? <polygon points={area} fill={s.color} opacity="0.18" /> : null}
                <polyline fill="none" stroke={s.color} strokeWidth="2.5" points={pts} />
                {s.data.map((v, i) => {
                  const active = hoveredIndex === i;
                  return (
                    <circle
                      key={i}
                      cx={xAt(i)}
                      cy={yAt(v)}
                      r={active ? "5" : "3"}
                      fill={s.color}
                      stroke={active ? "var(--background)" : undefined}
                      strokeWidth={active ? "2" : undefined}
                    >
                      <title>{`${s.name}: ${formatUsdExact(v)} · ${categories[i]}`}</title>
                    </circle>
                  );
                })}
              </g>
            );
          })}
          {categories.map((label, i) =>
            shouldShowXLabel(i, n) ? (
              <text
                key={`${label}-${i}`}
                x={xAt(i)}
                y={h - 10}
                textAnchor="middle"
                className={hoveredIndex === i ? "fill-foreground font-medium" : "fill-muted-foreground"}
                fontSize="12"
              >
                {label}
              </text>
            ) : null,
          )}
          {categories.map((label, i) => {
            const hitX = Math.max(ML, xAt(i) - stepW / 2);
            const hitRight = Math.min(w - MR, xAt(i) + stepW / 2);
            return (
              <rect
                key={`hit-${label}-${i}`}
                x={hitX}
                y={MT}
                width={Math.max(4, hitRight - hitX)}
                height={plotH}
                fill="transparent"
                onMouseEnter={() => setHoveredIndex(i)}
              />
            );
          })}
        </svg>
        {hoveredIndex !== null ? (
          <ChartTooltipCard
            title={`${categories[hoveredIndex]} MAU`}
            anchorPct={hoveredAnchorPct}
            total={hoveredTotal}
            totalLabel={totalLabel}
            items={series.map((s) => ({
              name: s.name,
              color: s.color,
              value: s.data[hoveredIndex] ?? 0,
            }))}
          />
        ) : null}
      </div>
      <Legend series={series} />
      <figcaption className="mt-2 text-xs text-muted-foreground">{caption}</figcaption>
    </figure>
  );
}

export function PieChart({
  slices,
  caption,
  center,
  centerHint,
  totalLabel = "Total",
}: {
  slices: { name: string; value: number; color: string }[];
  caption: string;
  center: string;
  centerHint: string;
  totalLabel?: string;
}) {
  const [hoveredName, setHoveredName] = useState<string | null>(null);
  const visible = slices.filter((s) => s.value > 0.05);
  const total = visible.reduce((sum, s) => sum + s.value, 0) || 1;
  const cx = 110;
  const cy = 110;
  const r = 78;
  const inner = 46;
  let angle = -Math.PI / 2;
  const paths: {
    name: string;
    value: number;
    color: string;
    d: string;
    isFullCircle: boolean;
    pct: number;
  }[] = [];

  for (const s of visible) {
    const frac = s.value / total;
    const start = angle;
    const sweep = frac * Math.PI * 2;
    angle += sweep;
    const end = angle;
    const isFullCircle = visible.length === 1 || sweep >= Math.PI * 2 - 1e-4;
    const large = sweep > Math.PI ? 1 : 0;
    const x1 = cx + r * Math.cos(start);
    const y1 = cy + r * Math.sin(start);
    const x2 = cx + r * Math.cos(end);
    const y2 = cy + r * Math.sin(end);
    const ix1 = cx + inner * Math.cos(end);
    const iy1 = cy + inner * Math.sin(end);
    const ix2 = cx + inner * Math.cos(start);
    const iy2 = cy + inner * Math.sin(start);
    const d = `M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} L ${ix1} ${iy1} A ${inner} ${inner} 0 ${large} 0 ${ix2} ${iy2} Z`;
    paths.push({ ...s, d, isFullCircle, pct: Math.round((s.value / total) * 100) });
  }

  const allSlices = slices.map((s) => ({
    ...s,
    pct: s.value > 0.05 ? Math.round((s.value / total) * 100) : 0,
  }));

  const hoveredSlice = hoveredName ? allSlices.find((s) => s.name === hoveredName) : undefined;
  const activeCenter = hoveredSlice ? formatUsdExact(hoveredSlice.value) : center;
  const activeHint = hoveredSlice ? `${hoveredSlice.pct}%` : centerHint;

  return (
    <figure className="space-y-4">
      <div className="flex flex-col items-center sm:flex-row sm:items-center sm:gap-6">
        <div className="relative shrink-0" onMouseLeave={() => setHoveredName(null)}>
          <svg viewBox="0 0 220 220" className="size-52 shrink-0" role="img" aria-label={caption}>
            {paths.map((p) =>
              p.isFullCircle ? (
                <circle
                  key={p.name}
                  cx={cx}
                  cy={cy}
                  r={(r + inner) / 2}
                  fill="none"
                  stroke={p.color}
                  strokeWidth={r - inner}
                  opacity={hoveredName && hoveredName !== p.name ? 0.35 : 1}
                  className="cursor-pointer transition-opacity"
                  onMouseEnter={() => setHoveredName(p.name)}
                >
                  <title>{`${p.name}: ${formatUsdExact(p.value)} (${p.pct}%)`}</title>
                </circle>
              ) : (
                <path
                  key={p.name}
                  d={p.d}
                  fill={p.color}
                  opacity={hoveredName && hoveredName !== p.name ? 0.35 : 1}
                  className="cursor-pointer transition-opacity"
                  onMouseEnter={() => setHoveredName(p.name)}
                >
                  <title>{`${p.name}: ${formatUsdExact(p.value)} (${p.pct}%)`}</title>
                </path>
              ),
            )}
            <text
              x={cx}
              y={cy - 4}
              textAnchor="middle"
              className="fill-foreground"
              fontSize="15"
              fontWeight="600"
            >
              {activeCenter}
            </text>
            <text
              x={cx}
              y={cy + 14}
              textAnchor="middle"
              className="fill-muted-foreground"
              fontSize="11"
            >
              {activeHint}
            </text>
          </svg>
          {hoveredSlice ? (
            <ChartTooltipCard
              title={hoveredSlice.name}
              anchorPct={50}
              placement="above-center"
              total={total}
              totalLabel={totalLabel}
              items={[
                {
                  name: hoveredSlice.name,
                  color: hoveredSlice.color,
                  value: hoveredSlice.value,
                  pct: hoveredSlice.pct,
                },
              ]}
            />
          ) : null}
        </div>
        <div className="w-full space-y-3">
          <div
            className="flex h-3 w-full overflow-hidden rounded-full bg-muted"
            onMouseLeave={() => setHoveredName(null)}
          >
            {paths.map((p) => (
              <div
                key={p.name}
                style={{
                  width: `${(p.value / total) * 100}%`,
                  background: p.color,
                  opacity: hoveredName && hoveredName !== p.name ? 0.35 : 1,
                }}
                className="h-full cursor-pointer transition-opacity"
                title={`${p.name}: ${formatUsdExact(p.value)} (${p.pct}%)`}
                onMouseEnter={() => setHoveredName(p.name)}
              />
            ))}
          </div>
          <ul className="w-full space-y-2 text-xs" onMouseLeave={() => setHoveredName(null)}>
            {allSlices.map((p) => {
              const isZero = p.value <= 0.05;
              const isActive = hoveredName === p.name;
              return (
                <li
                  key={p.name}
                  onMouseEnter={() => setHoveredName(p.name)}
                  className={`cursor-pointer space-y-1 rounded-md px-1.5 py-0.5 transition-colors ${
                    isActive ? "bg-muted/70" : ""
                  } ${isZero ? "opacity-50" : ""}`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                      <span
                        className="size-2.5 shrink-0 rounded-full"
                        style={{ background: p.color }}
                        aria-hidden
                      />
                      {p.name}
                    </span>
                    <span className="tabular-nums text-foreground">
                      {formatUsdExact(p.value)} · {p.pct}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${isZero ? 0 : Math.max(2, (p.value / total) * 100)}%`,
                        background: p.color,
                      }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      <figcaption className="text-xs text-muted-foreground">{caption}</figcaption>
    </figure>
  );
}

export function HorizontalBars({
  rows,
  caption,
  prefix = "$",
  suffix = "",
}: {
  rows: { label: string; value: number; color: string }[];
  caption: string;
  prefix?: string;
  suffix?: string;
}) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <figure className="space-y-3">
      {rows.map((row) => (
        <div key={row.label} className="grid grid-cols-[8.5rem_1fr_5rem] items-center gap-3 text-xs">
          <span className="truncate text-muted-foreground">{row.label}</span>
          <div className="h-3 rounded-full bg-muted">
            <div
              className="h-3 rounded-full"
              style={{
                width: `${Math.max(3, (row.value / max) * 100)}%`,
                background: row.color,
              }}
            />
          </div>
          <span className="text-right tabular-nums">
            {prefix}
            {round2(row.value)}
            {suffix}
          </span>
        </div>
      ))}
      <figcaption className="text-xs text-muted-foreground">{caption}</figcaption>
    </figure>
  );
}
