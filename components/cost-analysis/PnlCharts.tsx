"use client";

import { useId, useState, type ReactNode } from "react";
import { formatUsd, formatUsdExact } from "./charts";
import type { TierComparisonPoint } from "@/lib/pnl-simulator/model";

function PnlTooltipCard({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-[13.5rem] rounded-xl border border-zinc-700/80 bg-zinc-900/95 px-3.5 py-2.5 text-xs text-zinc-100 shadow-2xl backdrop-blur-sm">
      <div className="mb-2 text-sm font-semibold text-white">{title}</div>
      {children}
    </div>
  );
}

export interface BreakdownBarItem {
  key: string;
  label: string;
  amount: number;
  pctOfRevenue: number;
  kind: "profit" | "loss" | "cost";
}

function formatSignedUsd(n: number, compact = false): string {
  const fmt = compact ? formatUsd : formatUsdExact;
  if (n < 0) return `-${fmt(Math.abs(n))}`;
  return fmt(n);
}

/** One cost row in the tier tooltip: name, share of revenue, and amount. */
function TooltipLine({
  label,
  amount,
  revenue,
}: {
  label: string;
  amount: number;
  revenue: number;
}) {
  const share = revenue > 0 ? Math.min(100, (amount / revenue) * 100) : 0;
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-zinc-300">{label}</span>
          <span className="font-mono text-[11px] tabular-nums text-zinc-400">
            {share.toFixed(1)}%
          </span>
        </div>
        <div className="mt-0.5 h-1 w-full overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full bg-zinc-300" style={{ width: `${share}%` }} />
        </div>
      </div>
      <span className="font-mono font-semibold tabular-nums text-white">
        {formatUsdExact(amount)}
      </span>
    </div>
  );
}

export function PnlBreakdownChart({
  items,
  revenue,
  monthlyLabel,
  annualizedLabel,
  shareLabel,
  noRevenueLabel,
}: {
  items: BreakdownBarItem[];
  revenue: number;
  monthlyLabel: string;
  annualizedLabel: string;
  shareLabel: string;
  noRevenueLabel: string;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const titleId = useId();

  const width = 680;
  const rowH = 38;
  const padTop = 10;
  const padBottom = 16;
  const labelW = 188;
  const metricsW = 148;
  const plotLeft = labelW;
  const plotRight = width - metricsW;
  const plotW = plotRight - plotLeft;
  const height = padTop + items.length * rowH + padBottom;

  const minVal = Math.min(0, ...items.map((item) => item.amount));
  const maxVal = Math.max(0, ...items.map((item) => item.amount));
  const span = Math.max(1, maxVal - minVal);
  const zeroX = plotLeft + ((0 - minVal) / span) * plotW;

  const hovered = hoverIdx !== null ? items[hoverIdx] : null;
  const hoveredAnchor = hovered
    ? (() => {
        const y = padTop + hoverIdx! * rowH + rowH / 2;
        const valX = plotLeft + ((hovered.amount - minVal) / span) * plotW;
        return {
          leftPct: Math.min(82, Math.max(18, (Math.max(zeroX, valX) / width) * 100)),
          topPx: (y / height) * 100,
        };
      })()
    : null;

  return (
    <div className="relative select-none" onMouseLeave={() => setHoverIdx(null)}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-labelledby={titleId}
      >
        <title id={titleId}>{monthlyLabel}</title>
        <line
          x1={zeroX}
          x2={zeroX}
          y1={padTop - 4}
          y2={height - padBottom + 4}
          stroke="currentColor"
          strokeOpacity={0.22}
          strokeWidth={1}
        />

        {items.map((item, idx) => {
          const yCenter = padTop + idx * rowH + rowH / 2;
          const barH = idx === 0 ? 20 : 16;
          const barY = yCenter - barH / 2;
          const endX = plotLeft + ((item.amount - minVal) / span) * plotW;
          const x = Math.min(zeroX, endX);
          const barW = Math.max(item.amount === 0 ? 0 : 2, Math.abs(endX - zeroX));
          const isHovered = hoverIdx === idx;
          const fill =
            item.kind === "profit"
              ? "#16a34a"
              : item.kind === "loss"
                ? "#dc2626"
                : "#64748b";
          const valueColor =
            item.kind === "profit"
              ? "#16a34a"
              : item.kind === "loss"
                ? "#dc2626"
                : "currentColor";

          return (
            <g
              key={item.key}
              className="cursor-pointer"
              onMouseEnter={() => setHoverIdx(idx)}
              onClick={() => setHoverIdx(idx)}
            >
              <rect
                x={0}
                y={padTop + idx * rowH}
                width={width}
                height={rowH}
                rx={6}
                fill="currentColor"
                fillOpacity={isHovered ? 0.05 : 0}
              />

              <text
                x={6}
                y={yCenter + 4}
                fontSize={12}
                fontWeight={idx === 0 ? 600 : 500}
                fill="currentColor"
                opacity={idx === 0 ? 0.95 : 0.8}
              >
                {item.label}
              </text>

              <rect
                x={plotLeft}
                y={barY}
                width={plotW}
                height={barH}
                rx={4}
                fill="currentColor"
                fillOpacity={0.04}
              />

              {barW > 0 ? (
                <rect
                  x={x}
                  y={barY}
                  width={barW}
                  height={barH}
                  rx={4}
                  fill={fill}
                  opacity={hoverIdx === null || isHovered ? 0.9 : 0.45}
                />
              ) : null}

              <text
                x={width - 6}
                y={yCenter + 4}
                textAnchor="end"
                fontSize={12}
                fontWeight={600}
                fill={valueColor}
                opacity={idx === 0 ? 1 : 0.88}
              >
                {formatSignedUsd(item.amount, true)}
                {" · "}
                {revenue > 0 ? `${item.pctOfRevenue.toFixed(1)}%` : noRevenueLabel}
              </text>
            </g>
          );
        })}
      </svg>

      {hovered && hoveredAnchor ? (
        <div
          className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-full"
          style={{
            left: `${hoveredAnchor.leftPct}%`,
            top: `max(4px, calc(${hoveredAnchor.topPx}% - 10px))`,
          }}
        >
          <PnlTooltipCard title={hovered.label}>
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-4">
                <span className="text-zinc-300">{monthlyLabel}</span>
                <span className="font-mono font-semibold tabular-nums text-white">
                  {formatSignedUsd(hovered.amount)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-zinc-300">{annualizedLabel}</span>
                <span className="font-mono font-semibold tabular-nums text-white">
                  {formatSignedUsd(hovered.amount * 12)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4 border-t border-white/10 pt-1">
                <span className="text-zinc-300">{shareLabel}</span>
                <span className="font-mono font-semibold tabular-nums text-white">
                  {revenue > 0 ? `${hovered.pctOfRevenue.toFixed(1)}%` : noRevenueLabel}
                </span>
              </div>
            </div>
          </PnlTooltipCard>
        </div>
      ) : null}
    </div>
  );
}

export function TierComparisonChart({
  points,
  revenueLabel,
  totalCostsLabel,
  netProfitLabel,
  netMarginLabel,
  costOfRevenueLabel,
  opExLabel,
  hostingLabel,
  paymentFeesLabel,
  clerkLabel,
  payrollLabel,
  marketingLabel,
  otherLabel,
  customersSuffix,
  title,
}: {
  points: TierComparisonPoint[];
  revenueLabel: string;
  totalCostsLabel: string;
  netProfitLabel: string;
  netMarginLabel: string;
  costOfRevenueLabel: string;
  opExLabel: string;
  hostingLabel: string;
  paymentFeesLabel: string;
  clerkLabel: string;
  payrollLabel: string;
  marketingLabel: string;
  otherLabel: string;
  customersSuffix: string;
  title: string;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const titleId = useId();

  const width = 560;
  const height = 270;
  const pad = { top: 24, right: 20, bottom: 42, left: 68 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const rawMin = Math.min(0, ...points.map((p) => p.netProfit));
  const rawMax = Math.max(0, ...points.map((p) => p.netProfit));
  const paddedMin = rawMin < 0 ? rawMin * 1.15 : 0;
  const paddedMax = rawMax > 0 ? rawMax * 1.15 : rawMin < 0 ? 0 : 1_000;
  const span = Math.max(1, paddedMax - paddedMin);

  const yFor = (value: number) =>
    pad.top + ((paddedMax - value) / span) * plotH;
  const zeroY = yFor(0);

  const ticks = [paddedMax, paddedMax > 0 && paddedMin < 0 ? 0 : (paddedMax + paddedMin) / 2, paddedMin];
  const stepW = plotW / Math.max(1, points.length);
  const barW = Math.min(64, stepW * 0.56);

  const hovered = hoverIdx !== null ? points[hoverIdx] : null;
  const hoveredAnchor =
    hovered && hoverIdx !== null
      ? {
          leftPct: Math.min(
            82,
            Math.max(18, ((pad.left + stepW * (hoverIdx + 0.5)) / width) * 100),
          ),
          topPx: (Math.min(zeroY, yFor(hovered.netProfit)) / height) * 100,
        }
      : null;

  return (
    <div className="relative select-none" onMouseLeave={() => setHoverIdx(null)}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-labelledby={titleId}
      >
        <title id={titleId}>{title}</title>

        {ticks.map((tick, idx) => {
          const y = yFor(tick);
          const isZero = Math.abs(tick) < 1e-6;
          return (
            <g key={idx}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y}
                y2={y}
                stroke="currentColor"
                strokeOpacity={isZero ? 0.3 : 0.1}
                strokeDasharray={isZero ? undefined : "3 4"}
              />
              <text
                x={pad.left - 8}
                y={y + 4}
                textAnchor="end"
                fontSize={12}
                fill="currentColor"
                opacity={0.65}
              >
                {formatSignedUsd(tick, true)}
              </text>
            </g>
          );
        })}

        {points.map((point, idx) => {
          const cx = pad.left + stepW * (idx + 0.5);
          const valY = yFor(point.netProfit);
          const topY = Math.min(zeroY, valY);
          const barH = Math.max(point.netProfit === 0 ? 2 : 4, Math.abs(valY - zeroY));
          const isProfit = point.netProfit >= 0;
          const isHovered = hoverIdx === idx;
          const fill = isProfit ? "#16a34a" : "#dc2626";
          const labelY = isProfit ? Math.max(14, topY - 7) : Math.min(height - 26, topY + barH + 14);

          return (
            <g
              key={point.customers}
              className="cursor-pointer"
              onMouseEnter={() => setHoverIdx(idx)}
              onClick={() => setHoverIdx(idx)}
            >
              <rect
                x={cx - stepW / 2}
                y={pad.top}
                width={stepW}
                height={plotH}
                fill="currentColor"
                fillOpacity={isHovered ? 0.04 : 0}
                rx={6}
              />
              <rect
                x={cx - barW / 2}
                y={topY}
                width={barW}
                height={barH}
                rx={5}
                fill={fill}
                opacity={hoverIdx === null || isHovered ? 0.92 : 0.45}
              />
              <text
                x={cx}
                y={labelY}
                textAnchor="middle"
                fontSize={12}
                fontWeight={600}
                fill={fill}
              >
                {formatSignedUsd(point.netProfit, true)}
              </text>
              <text
                x={cx}
                y={height - 10}
                textAnchor="middle"
                fontSize={12}
                fontWeight={600}
                fill="currentColor"
                opacity={isHovered ? 1 : 0.72}
              >
                {point.label}
              </text>
            </g>
          );
        })}
      </svg>

      {hovered && hoveredAnchor ? (
        <div
          className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-full"
          style={{
            left: `${hoveredAnchor.leftPct}%`,
            top: `max(6px, calc(${hoveredAnchor.topPx}% - 8px))`,
          }}
        >
          <PnlTooltipCard
            title={`${hovered.customers.toLocaleString("en-US")} ${customersSuffix}`}
          >
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-4">
                <span className="text-zinc-300">{revenueLabel}</span>
                <span className="font-mono font-semibold tabular-nums text-white">
                  {formatUsdExact(hovered.revenue)}
                </span>
              </div>

              <div className="space-y-1 border-t border-white/10 pt-1.5">
                <div className="text-[11px] font-medium uppercase tracking-wide text-zinc-400">
                  {costOfRevenueLabel}
                </div>
                <TooltipLine
                  label={hostingLabel}
                  amount={hovered.breakdown.hosting}
                  revenue={hovered.revenue}
                />
                {hovered.breakdown.paymentFees > 0 ? (
                  <TooltipLine
                    label={paymentFeesLabel}
                    amount={hovered.breakdown.paymentFees}
                    revenue={hovered.revenue}
                  />
                ) : null}
                {hovered.breakdown.clerk > 0 ? (
                  <TooltipLine
                    label={clerkLabel}
                    amount={hovered.breakdown.clerk}
                    revenue={hovered.revenue}
                  />
                ) : null}
              </div>

              <div className="space-y-1 border-t border-white/10 pt-1.5">
                <div className="text-[11px] font-medium uppercase tracking-wide text-zinc-400">
                  {opExLabel}
                </div>
                <TooltipLine
                  label={payrollLabel}
                  amount={hovered.breakdown.payroll}
                  revenue={hovered.revenue}
                />
                <TooltipLine
                  label={marketingLabel}
                  amount={hovered.breakdown.marketing}
                  revenue={hovered.revenue}
                />
                {hovered.breakdown.other > 0 ? (
                  <TooltipLine
                    label={otherLabel}
                    amount={hovered.breakdown.other}
                    revenue={hovered.revenue}
                  />
                ) : null}
              </div>

              <div className="space-y-1 border-t border-white/10 pt-1.5">
                <div className="flex items-center justify-between gap-4">
                  <span className="text-zinc-300">{totalCostsLabel}</span>
                  <span className="font-mono font-semibold tabular-nums text-white">
                    {formatUsdExact(hovered.totalCosts)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span className="text-zinc-300">{netProfitLabel}</span>
                  <span
                    className={
                      hovered.netProfit >= 0
                        ? "font-mono font-semibold tabular-nums text-emerald-400"
                        : "font-mono font-semibold tabular-nums text-red-400"
                    }
                  >
                    {formatSignedUsd(hovered.netProfit)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span className="text-zinc-300">{netMarginLabel}</span>
                  <span className="font-mono font-semibold tabular-nums text-white">
                    {hovered.netMarginPct.toFixed(1)}%
                  </span>
                </div>
              </div>
            </div>
          </PnlTooltipCard>
        </div>
      ) : null}

      <div className="mt-3 grid grid-cols-2 gap-2 border-t border-border pt-3 sm:grid-cols-4">
        {points.map((point) => {
          const isProfit = point.netProfit >= 0;
          return (
            <div
              key={point.customers}
              className="rounded-lg border border-border/80 bg-background/60 px-2.5 py-2 text-xs"
            >
              <div className="flex items-center justify-between gap-1 font-semibold">
                <span>{point.label}</span>
                <span
                  className={
                    isProfit
                      ? "font-mono tabular-nums text-emerald-600 dark:text-emerald-400"
                      : "font-mono tabular-nums text-red-600 dark:text-red-400"
                  }
                >
                  {point.netMarginPct.toFixed(1)}%
                </span>
              </div>
              <div className="mt-1 flex items-center justify-between gap-1 text-muted-foreground">
                <span>{revenueLabel}</span>
                <span className="font-mono tabular-nums text-foreground">
                  {formatUsd(point.revenue)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-1 text-muted-foreground">
                <span>{opExLabel}</span>
                <span className="font-mono tabular-nums text-foreground">
                  {formatUsd(point.opEx)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-1 text-muted-foreground">
                <span>{totalCostsLabel}</span>
                <span className="font-mono tabular-nums text-foreground">
                  {formatUsd(point.totalCosts)}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
