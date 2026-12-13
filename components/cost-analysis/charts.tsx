"use client";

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

const ML = 52;
const MR = 16;
const MT = 12;
const MB = 36;

export function StackedBarChart({
  categories,
  series,
  caption,
  yLabel = "USD / month",
  height = 280,
}: {
  categories: string[];
  series: ChartSeries[];
  caption: string;
  yLabel?: string;
  height?: number;
}) {
  const w = 720;
  const h = height;
  const plotW = w - ML - MR;
  const plotH = h - MT - MB;
  const totals = categories.map((_, i) => series.reduce((sum, s) => sum + s.data[i], 0));
  const max = niceMax(Math.max(...totals, 1));
  const n = categories.length;
  const gap = plotW / n;
  const barW = Math.max(8, gap * 0.62);
  const yTicks = ticks(max);

  return (
    <figure className="w-full">
      <svg viewBox={`0 0 ${w} ${h}`} className="h-[280px] w-full" role="img" aria-label={caption}>
        <text x={8} y={14} className="fill-muted-foreground" fontSize="12">
          {yLabel}
        </text>
        {yTicks.map((t) => {
          const y = MT + plotH - (t / max) * plotH;
          return (
            <g key={t}>
              <line x1={ML} x2={w - MR} y1={y} y2={y} stroke="currentColor" className="text-border" strokeWidth="1" />
              <text x={ML - 8} y={y + 4} textAnchor="end" className="fill-muted-foreground" fontSize="12">
                {formatUsd(t)}
              </text>
            </g>
          );
        })}
        {categories.map((label, i) => {
          const x = ML + i * gap + (gap - barW) / 2;
          let y = MT + plotH;
          return (
            <g key={`${label}-${i}`}>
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
                  >
                    <title>{`${s.name}: ${formatUsd(value)} · ${label}`}</title>
                  </rect>
                );
              })}
              {(i === 0 || i === n - 1 || i % 2 === 1) && (
                <text
                  x={x + barW / 2}
                  y={h - 12}
                  textAnchor="middle"
                  className="fill-muted-foreground"
                  fontSize="12"
                >
                  {label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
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
}: {
  categories: string[];
  series: ChartSeries[];
  caption: string;
  yLabel?: string;
  fill?: boolean;
  referenceLines?: { value: number; label: string }[];
  height?: number;
}) {
  const w = 720;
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

  return (
    <figure className="w-full">
      <svg viewBox={`0 0 ${w} ${h}`} className="h-[280px] w-full" role="img" aria-label={caption}>
        <text x={8} y={14} className="fill-muted-foreground" fontSize="12">
          {yLabel}
        </text>
        {yTicks.map((t) => {
          const y = yAt(t);
          return (
            <g key={t}>
              <line x1={ML} x2={w - MR} y1={y} y2={y} stroke="currentColor" className="text-border" strokeWidth="1" />
              <text x={ML - 8} y={y + 4} textAnchor="end" className="fill-muted-foreground" fontSize="12">
                {formatUsd(t)}
              </text>
            </g>
          );
        })}
        {referenceLines.map((line) => {
          const y = yAt(line.value);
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
              <text x={w - MR} y={y - 6} textAnchor="end" className="fill-muted-foreground" fontSize="12">
                {line.label}
              </text>
            </g>
          );
        })}
        {series.map((s) => {
          const pts = s.data.map((v, i) => `${xAt(i)},${yAt(v)}`).join(" ");
          const area = `${xAt(0)},${yAt(0)} ${pts} ${xAt(n - 1)},${yAt(0)}`;
          return (
            <g key={s.name}>
              {fill ? <polygon points={area} fill={s.color} opacity="0.18" /> : null}
              <polyline fill="none" stroke={s.color} strokeWidth="2.5" points={pts} />
              {s.data.map((v, i) => (
                <circle key={i} cx={xAt(i)} cy={yAt(v)} r="3" fill={s.color}>
                  <title>{`${s.name}: ${formatUsd(v)} · ${categories[i]}`}</title>
                </circle>
              ))}
            </g>
          );
        })}
        {categories.map((label, i) =>
          i === 0 || i === n - 1 || i % 2 === 1 ? (
            <text
              key={`${label}-${i}`}
              x={xAt(i)}
              y={h - 12}
              textAnchor="middle"
              className="fill-muted-foreground"
              fontSize="12"
            >
              {label}
            </text>
          ) : null,
        )}
      </svg>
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
}: {
  slices: { name: string; value: number; color: string }[];
  caption: string;
  center: string;
  centerHint: string;
}) {
  const visible = slices.filter((s) => s.value > 0.05);
  const total = visible.reduce((sum, s) => sum + s.value, 0) || 1;
  const cx = 110;
  const cy = 110;
  const r = 78;
  const inner = 46;
  let angle = -Math.PI / 2;
  const paths = visible.map((s) => {
    const frac = s.value / total;
    const start = angle;
    const sweep = frac * Math.PI * 2;
    angle += sweep;
    const end = angle;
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
    return { ...s, d, pct: Math.round((s.value / total) * 100) };
  });

  return (
    <figure className="flex flex-col items-center sm:flex-row sm:items-center sm:gap-6">
      <svg viewBox="0 0 220 220" className="size-56 shrink-0" role="img" aria-label={caption}>
        {paths.map((p) => (
          <path key={p.name} d={p.d} fill={p.color}>
            <title>{`${p.name}: ${formatUsd(p.value)} (${p.pct}%)`}</title>
          </path>
        ))}
        <text x={cx} y={cy - 4} textAnchor="middle" className="fill-foreground" fontSize="16" fontWeight="600">
          {center}
        </text>
        <text x={cx} y={cy + 14} textAnchor="middle" className="fill-muted-foreground" fontSize="12">
          {centerHint}
        </text>
      </svg>
      <ul className="mt-2 w-full space-y-1.5 text-xs sm:mt-0">
        {paths.map((p) => (
          <li key={p.name} className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <span className="size-2.5 shrink-0 rounded-full" style={{ background: p.color }} aria-hidden />
              {p.name}
            </span>
            <span className="tabular-nums text-foreground">
              {formatUsd(p.value)} · {p.pct}%
            </span>
          </li>
        ))}
      </ul>
      <figcaption className="sr-only">{caption}</figcaption>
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
