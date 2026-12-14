"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, Copy, Download, Pin, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { InfoBubble } from "@/components/Shared/InfoBubble/InfoBubble";
import {
  AUTO_ADJUSTABLE_FIELDS,
  DEFAULT_PNL_INPUTS,
  PNL_INPUT_SPECS,
  PNL_PRESETS,
  autoAdjustForScale,
  computePnl,
  pnlToCsv,
  tierComparison,
  type AutoAdjustableField,
  type PnlInputs,
  type PnlPresetId,
  type TierComparisonMode,
} from "@/lib/pnl-simulator/model";
import { formatUsd, formatUsdExact } from "./charts";
import {
  PnlBreakdownChart,
  TierComparisonChart,
  type BreakdownBarItem,
} from "./PnlCharts";

function formatSignedExact(n: number): string {
  return n < 0 ? `-${formatUsdExact(Math.abs(n))}` : formatUsdExact(n);
}

function formatSignedCompact(n: number): string {
  return n < 0 ? `-${formatUsd(Math.abs(n))}` : formatUsd(n);
}

interface SliderNumericControlProps {
  id: string;
  label: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  prefix?: string;
  suffix?: string;
  isPinned?: boolean;
  pinnedTitle?: string;
  onResetPin?: () => void;
  onChange: (value: number) => void;
}

function SliderNumericControl({
  id,
  label,
  hint,
  value,
  min,
  max,
  step,
  prefix,
  suffix,
  isPinned,
  pinnedTitle,
  onResetPin,
  onChange,
}: SliderNumericControlProps) {
  const [draft, setDraft] = useState<string | null>(null);

  const commitDraft = () => {
    if (draft === null) return;
    const trimmed = draft.trim();
    const parsed = Number(trimmed);
    if (trimmed !== "" && Number.isFinite(parsed)) {
      const clamped = Math.min(max, Math.max(min, parsed));
      onChange(clamped);
    }
    setDraft(null);
  };

  const handleNumericChange = (raw: string) => {
    setDraft(raw);
    if (raw.trim() === "") return;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return;
    if (parsed >= min && parsed <= max) {
      onChange(parsed);
    }
  };

  return (
    <div className="space-y-1.5 rounded-lg border border-border bg-background/60 p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <label htmlFor={`${id}-num`} className="text-xs font-medium text-foreground">
            {label}
          </label>
          {hint ? <InfoBubble label={label} text={hint} /> : null}
          {isPinned && onResetPin ? (
            <button
              type="button"
              onClick={onResetPin}
              title={pinnedTitle}
              className="inline-flex items-center gap-1 rounded bg-muted px-1.5 py-0.5 text-xs font-medium text-foreground hover:bg-muted/80"
            >
              <Pin className="h-3 w-3" />
            </button>
          ) : null}
        </div>
        <div className="flex items-center gap-1">
          {prefix ? (
            <span className="text-xs font-medium text-muted-foreground">{prefix}</span>
          ) : null}
          <input
            id={`${id}-num`}
            type="number"
            min={min}
            max={max}
            step={step}
            value={draft ?? String(value)}
            onFocus={() => setDraft(String(value))}
            onChange={(e) => handleNumericChange(e.target.value)}
            onBlur={commitDraft}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
            }}
            className="w-24 rounded-md border border-border bg-background px-2 py-1 text-right font-mono text-xs font-semibold tabular-nums text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />
          {suffix ? (
            <span className="text-xs font-medium text-muted-foreground">{suffix}</span>
          ) : null}
        </div>
      </div>

      <input
        id={`${id}-range`}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        onChange={(e) => {
          setDraft(null);
          onChange(Number(e.target.value));
        }}
        className="h-2 w-full cursor-pointer accent-foreground"
      />

      <div className="flex justify-between text-xs text-muted-foreground tabular-nums">
        <span>
          {prefix ?? ""}
          {min.toLocaleString("en-US")}
          {suffix ?? ""}
        </span>
        <span>
          {prefix ?? ""}
          {max.toLocaleString("en-US")}
          {suffix ?? ""}
        </span>
      </div>
    </div>
  );
}

export function PnlSimulator() {
  const t = useTranslations("pnlSimulator");

  const [inputs, setInputs] = useState<PnlInputs>(DEFAULT_PNL_INPUTS);
  const [activePreset, setActivePreset] = useState<PnlPresetId | null>("50k-full");
  const [smartAutoAdjust, setSmartAutoAdjust] = useState<boolean>(true);
  const [pinnedFields, setPinnedFields] = useState<
    Partial<Record<AutoAdjustableField, boolean>>
  >({});
  const [tierMode, setTierMode] = useState<TierComparisonMode>("fixed");
  const [copied, setCopied] = useState(false);

  const metrics = useMemo(() => computePnl(inputs), [inputs]);
  const tiers = useMemo(
    () => tierComparison(inputs, tierMode),
    [inputs, tierMode],
  );

  const breakdownItems = useMemo<BreakdownBarItem[]>(() => {
    const rev = metrics.revenue;
    const pct = (val: number) => (rev > 0 ? (val / rev) * 100 : 0);
    const items: BreakdownBarItem[] = [
      {
        key: "netProfit",
        label:
          metrics.netProfit >= 0
            ? t("rows.netProfit")
            : t("rows.netLoss"),
        amount: metrics.netProfit,
        pctOfRevenue: pct(metrics.netProfit),
        kind: metrics.netProfit >= 0 ? "profit" : "loss",
      },
      {
        key: "infrastructure",
        label: t("rows.infrastructure"),
        amount: metrics.infrastructure,
        pctOfRevenue: pct(metrics.infrastructure),
        kind: "cost",
      },
      ...(inputs.paymentFeesEnabled
        ? [
            {
              key: "paymentFees",
              label: t("rows.paymentFees"),
              amount: metrics.paymentFees,
              pctOfRevenue: pct(metrics.paymentFees),
              kind: "cost" as const,
            },
          ]
        : []),
      {
        key: "foundersPayroll",
        label: t("rows.foundersPayroll"),
        amount: inputs.foundersPayroll,
        pctOfRevenue: pct(inputs.foundersPayroll),
        kind: "cost",
      },
      {
        key: "engineersPayroll",
        label: t("rows.engineersPayroll"),
        amount: inputs.engineersPayroll,
        pctOfRevenue: pct(inputs.engineersPayroll),
        kind: "cost",
      },
      {
        key: "productPayroll",
        label: t("rows.productPayroll"),
        amount: inputs.productPayroll,
        pctOfRevenue: pct(inputs.productPayroll),
        kind: "cost",
      },
      {
        key: "csPayroll",
        label: t("rows.csPayroll"),
        amount: inputs.csPayroll,
        pctOfRevenue: pct(inputs.csPayroll),
        kind: "cost",
      },
      {
        key: "marketingSpend",
        label: t("rows.marketingSpend"),
        amount: inputs.marketingSpend,
        pctOfRevenue: pct(inputs.marketingSpend),
        kind: "cost",
      },
    ];
    return items;
  }, [inputs, metrics, t]);

  const handleScaleChange = (field: "customers" | "arpu", value: number) => {
    setActivePreset(null);
    setInputs((prev) => {
      const nextCustomers = field === "customers" ? value : prev.customers;
      const nextArpu = field === "arpu" ? value : prev.arpu;
      if (!smartAutoAdjust) {
        return { ...prev, customers: nextCustomers, arpu: nextArpu };
      }
      return autoAdjustForScale(nextCustomers, nextArpu, pinnedFields, prev);
    });
  };

  const handleCostFieldChange = (field: AutoAdjustableField, value: number) => {
    setActivePreset(null);
    if (smartAutoAdjust) {
      setPinnedFields((prev) => ({ ...prev, [field]: true }));
    }
    setInputs((prev) => ({ ...prev, [field]: value }));
  };

  const handlePreset = (presetId: PnlPresetId) => {
    const preset = PNL_PRESETS.find((item) => item.id === presetId);
    if (!preset) return;
    setActivePreset(preset.id);
    setSmartAutoAdjust(false);
    setPinnedFields({});
    setInputs((prev) => ({
      ...preset.inputs,
      paymentFeesEnabled: prev.paymentFeesEnabled,
    }));
  };

  const handleToggleSmartAutoAdjust = () => {
    const next = !smartAutoAdjust;
    setSmartAutoAdjust(next);
    if (next) {
      setActivePreset(null);
      setInputs((prev) =>
        autoAdjustForScale(prev.customers, prev.arpu, pinnedFields, prev),
      );
    }
  };

  const handleResetPins = () => {
    setPinnedFields({});
    if (smartAutoAdjust) {
      setInputs((prev) => autoAdjustForScale(prev.customers, prev.arpu, {}, prev));
    }
  };

  const handleCopyCsv = async () => {
    const csv = pnlToCsv(inputs, metrics);
    try {
      await navigator.clipboard.writeText(csv);
      setCopied(true);
      toast.success(t("csvCopied"));
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(t("csvCopyFailed"));
    }
  };

  const handleExportCsv = () => {
    const csv = pnlToCsv(inputs, metrics);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `kikiboard-pnl-${inputs.customers}-customers.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const hasPinnedFields = AUTO_ADJUSTABLE_FIELDS.some((key) => pinnedFields[key]);
  const pctOfRev = (monthly: number) =>
    metrics.revenue > 0
      ? `${((monthly / metrics.revenue) * 100).toFixed(1)}%`
      : t("noRevenue");

  const tableRows: Array<{
    key: string;
    label: string;
    monthly: number;
    tone?: "default" | "subtotal" | "profit" | "loss";
  }> = [
    {
      key: "revenue",
      label: t("rows.revenue"),
      monthly: metrics.revenue,
      tone: "subtotal",
    },
    {
      key: "infra",
      label: t("rows.infrastructure"),
      monthly: -metrics.infrastructure,
    },
    {
      key: "paymentFees",
      label: t("rows.paymentFees"),
      monthly: -metrics.paymentFees,
    },
    {
      key: "grossProfit",
      label: t("rows.grossProfit"),
      monthly: metrics.grossProfit,
      tone: "subtotal",
    },
    {
      key: "founders",
      label: t("rows.foundersPayroll"),
      monthly: -inputs.foundersPayroll,
    },
    {
      key: "engineers",
      label: t("rows.engineersPayroll"),
      monthly: -inputs.engineersPayroll,
    },
    {
      key: "product",
      label: t("rows.productPayroll"),
      monthly: -inputs.productPayroll,
    },
    {
      key: "cs",
      label: t("rows.csPayroll"),
      monthly: -inputs.csPayroll,
    },
    {
      key: "totalPayroll",
      label: t("rows.totalPayroll"),
      monthly: -metrics.totalPayroll,
      tone: "subtotal",
    },
    {
      key: "marketing",
      label: t("rows.marketingSpend"),
      monthly: -inputs.marketingSpend,
    },
    {
      key: "totalOpEx",
      label: t("rows.totalOpEx"),
      monthly: -metrics.totalOpEx,
      tone: "subtotal",
    },
    {
      key: "totalCosts",
      label: t("rows.totalCosts"),
      monthly: -metrics.totalCosts,
      tone: "subtotal",
    },
    {
      key: "netProfit",
      label: metrics.netProfit >= 0 ? t("rows.netProfit") : t("rows.netLoss"),
      monthly: metrics.netProfit,
      tone: metrics.netProfit >= 0 ? "profit" : "loss",
    },
  ];

  const isProfitable = metrics.netProfit >= 0;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold">{t("title")}</h2>
            <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleToggleSmartAutoAdjust}
              aria-pressed={smartAutoAdjust}
              className={
                smartAutoAdjust
                  ? "rounded-lg border border-foreground bg-foreground px-3 py-1.5 text-xs font-semibold text-background transition"
                  : "rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground transition hover:bg-muted"
              }
            >
              {t("smartAutoAdjustLabel")}:{" "}
              {smartAutoAdjust ? t("on") : t("off")}
            </button>
            <InfoBubble
              label={t("smartAutoAdjustLabel")}
              text={t("smartAutoAdjustHint")}
            />
            {hasPinnedFields ? (
              <button
                type="button"
                onClick={handleResetPins}
                className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {t("resetPins")}
              </button>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
          <span className="text-xs font-medium text-muted-foreground">
            {t("presetsLabel")}:
          </span>
          {PNL_PRESETS.map((preset) => {
            const active = activePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handlePreset(preset.id)}
                className={
                  active
                    ? "rounded-full bg-foreground px-3 py-1 text-xs font-medium text-background"
                    : "rounded-full border border-border px-3 py-1 text-xs text-muted-foreground hover:text-foreground"
                }
              >
                {t(`presets.${preset.id}`)}
              </button>
            );
          })}

          <label className="ml-auto inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground">
            <input
              type="checkbox"
              checked={inputs.paymentFeesEnabled}
              onChange={(e) =>
                setInputs((prev) => ({
                  ...prev,
                  paymentFeesEnabled: e.target.checked,
                }))
              }
              className="h-3.5 w-3.5 rounded accent-foreground"
            />
            <span>{t("inputs.paymentFeesToggle")}</span>
            <InfoBubble
              label={t("inputs.paymentFeesToggle")}
              text={t("inputs.paymentFeesHint")}
            />
          </label>
        </div>
      </div>

      <section
        aria-label={t("kpiSectionLabel")}
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6"
      >
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">{t("kpis.revenue")}</div>
          <div className="mt-1 font-mono text-lg font-semibold tabular-nums">
            {formatUsdExact(metrics.revenue)}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">{t("kpis.totalCosts")}</div>
          <div className="mt-1 font-mono text-lg font-semibold tabular-nums">
            {formatUsdExact(metrics.totalCosts)}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">{t("kpis.netProfit")}</div>
          <div
            className={
              isProfitable
                ? "mt-1 font-mono text-lg font-semibold tabular-nums text-emerald-600 dark:text-emerald-400"
                : "mt-1 font-mono text-lg font-semibold tabular-nums text-red-600 dark:text-red-400"
            }
          >
            {formatSignedExact(metrics.netProfit)}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">{t("kpis.netMargin")}</div>
          <div
            className={
              isProfitable
                ? "mt-1 font-mono text-lg font-semibold tabular-nums text-emerald-600 dark:text-emerald-400"
                : "mt-1 font-mono text-lg font-semibold tabular-nums text-red-600 dark:text-red-400"
            }
          >
            {metrics.revenue > 0 ? `${metrics.netMarginPct.toFixed(1)}%` : t("noRevenue")}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">{t("kpis.annualizedNet")}</div>
          <div
            className={
              isProfitable
                ? "mt-1 font-mono text-lg font-semibold tabular-nums text-emerald-600 dark:text-emerald-400"
                : "mt-1 font-mono text-lg font-semibold tabular-nums text-red-600 dark:text-red-400"
            }
          >
            {formatSignedCompact(metrics.annualizedNet)}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <span>{t("kpis.breakEven")}</span>
            <InfoBubble
              label={t("kpis.breakEven")}
              text={t("kpis.breakEvenHint")}
            />
          </div>
          <div className="mt-1 font-mono text-lg font-semibold tabular-nums">
            {metrics.breakEvenCustomers === null
              ? t("unreachable")
              : Math.ceil(metrics.breakEvenCustomers).toLocaleString("en-US")}
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-border bg-card p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold">{t("controlsHeading")}</h3>
            <p className="text-xs text-muted-foreground">{t("controlsSubheading")}</p>
          </div>
          <div className="text-xs font-mono text-muted-foreground tabular-nums">
            {t("contributionMarginLabel")}:{" "}
            <span className="font-semibold text-foreground">
              {formatSignedExact(metrics.contributionMarginPerCustomer)}
            </span>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          <SliderNumericControl
            id="pnl-customers"
            label={t("inputs.customers")}
            value={inputs.customers}
            min={PNL_INPUT_SPECS.customers.min}
            max={PNL_INPUT_SPECS.customers.max}
            step={PNL_INPUT_SPECS.customers.step}
            onChange={(val) => handleScaleChange("customers", val)}
          />
          <SliderNumericControl
            id="pnl-arpu"
            label={t("inputs.arpu")}
            value={inputs.arpu}
            min={PNL_INPUT_SPECS.arpu.min}
            max={PNL_INPUT_SPECS.arpu.max}
            step={PNL_INPUT_SPECS.arpu.step}
            prefix="$"
            onChange={(val) => handleScaleChange("arpu", val)}
          />
          <SliderNumericControl
            id="pnl-infra"
            label={t("inputs.infraPct")}
            value={inputs.infraPct}
            min={PNL_INPUT_SPECS.infraPct.min}
            max={PNL_INPUT_SPECS.infraPct.max}
            step={PNL_INPUT_SPECS.infraPct.step}
            suffix="%"
            isPinned={Boolean(pinnedFields.infraPct)}
            pinnedTitle={t("pinnedField")}
            onResetPin={() => {
              setPinnedFields((prev) => ({ ...prev, infraPct: false }));
              if (smartAutoAdjust) {
                setInputs((prev) =>
                  autoAdjustForScale(prev.customers, prev.arpu, { ...pinnedFields, infraPct: false }, prev),
                );
              }
            }}
            onChange={(val) => handleCostFieldChange("infraPct", val)}
          />
          <SliderNumericControl
            id="pnl-founders"
            label={t("inputs.foundersPayroll")}
            value={inputs.foundersPayroll}
            min={PNL_INPUT_SPECS.foundersPayroll.min}
            max={PNL_INPUT_SPECS.foundersPayroll.max}
            step={PNL_INPUT_SPECS.foundersPayroll.step}
            prefix="$"
            isPinned={Boolean(pinnedFields.foundersPayroll)}
            pinnedTitle={t("pinnedField")}
            onResetPin={() => {
              setPinnedFields((prev) => ({ ...prev, foundersPayroll: false }));
              if (smartAutoAdjust) {
                setInputs((prev) =>
                  autoAdjustForScale(prev.customers, prev.arpu, { ...pinnedFields, foundersPayroll: false }, prev),
                );
              }
            }}
            onChange={(val) => handleCostFieldChange("foundersPayroll", val)}
          />
          <SliderNumericControl
            id="pnl-engineers"
            label={t("inputs.engineersPayroll")}
            value={inputs.engineersPayroll}
            min={PNL_INPUT_SPECS.engineersPayroll.min}
            max={PNL_INPUT_SPECS.engineersPayroll.max}
            step={PNL_INPUT_SPECS.engineersPayroll.step}
            prefix="$"
            isPinned={Boolean(pinnedFields.engineersPayroll)}
            pinnedTitle={t("pinnedField")}
            onResetPin={() => {
              setPinnedFields((prev) => ({ ...prev, engineersPayroll: false }));
              if (smartAutoAdjust) {
                setInputs((prev) =>
                  autoAdjustForScale(prev.customers, prev.arpu, { ...pinnedFields, engineersPayroll: false }, prev),
                );
              }
            }}
            onChange={(val) => handleCostFieldChange("engineersPayroll", val)}
          />
          <SliderNumericControl
            id="pnl-product"
            label={t("inputs.productPayroll")}
            value={inputs.productPayroll}
            min={PNL_INPUT_SPECS.productPayroll.min}
            max={PNL_INPUT_SPECS.productPayroll.max}
            step={PNL_INPUT_SPECS.productPayroll.step}
            prefix="$"
            isPinned={Boolean(pinnedFields.productPayroll)}
            pinnedTitle={t("pinnedField")}
            onResetPin={() => {
              setPinnedFields((prev) => ({ ...prev, productPayroll: false }));
              if (smartAutoAdjust) {
                setInputs((prev) =>
                  autoAdjustForScale(prev.customers, prev.arpu, { ...pinnedFields, productPayroll: false }, prev),
                );
              }
            }}
            onChange={(val) => handleCostFieldChange("productPayroll", val)}
          />
          <SliderNumericControl
            id="pnl-cs"
            label={t("inputs.csPayroll")}
            value={inputs.csPayroll}
            min={PNL_INPUT_SPECS.csPayroll.min}
            max={PNL_INPUT_SPECS.csPayroll.max}
            step={PNL_INPUT_SPECS.csPayroll.step}
            prefix="$"
            isPinned={Boolean(pinnedFields.csPayroll)}
            pinnedTitle={t("pinnedField")}
            onResetPin={() => {
              setPinnedFields((prev) => ({ ...prev, csPayroll: false }));
              if (smartAutoAdjust) {
                setInputs((prev) =>
                  autoAdjustForScale(prev.customers, prev.arpu, { ...pinnedFields, csPayroll: false }, prev),
                );
              }
            }}
            onChange={(val) => handleCostFieldChange("csPayroll", val)}
          />
          <SliderNumericControl
            id="pnl-marketing"
            label={t("inputs.marketingSpend")}
            value={inputs.marketingSpend}
            min={PNL_INPUT_SPECS.marketingSpend.min}
            max={PNL_INPUT_SPECS.marketingSpend.max}
            step={PNL_INPUT_SPECS.marketingSpend.step}
            prefix="$"
            isPinned={Boolean(pinnedFields.marketingSpend)}
            pinnedTitle={t("pinnedField")}
            onResetPin={() => {
              setPinnedFields((prev) => ({ ...prev, marketingSpend: false }));
              if (smartAutoAdjust) {
                setInputs((prev) =>
                  autoAdjustForScale(prev.customers, prev.arpu, { ...pinnedFields, marketingSpend: false }, prev),
                );
              }
            }}
            onChange={(val) => handleCostFieldChange("marketingSpend", val)}
          />
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-border bg-card p-5">
          <div className="mb-3 flex items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold">{t("breakdownTitle")}</h3>
              <p className="text-xs text-muted-foreground">{t("breakdownSubtitle")}</p>
            </div>
          </div>
          <PnlBreakdownChart
            items={breakdownItems}
            revenue={metrics.revenue}
            monthlyLabel={t("table.monthly")}
            annualizedLabel={t("table.annualized")}
            shareLabel={t("table.pctOfRevenue")}
            noRevenueLabel={t("noRevenue")}
          />
        </div>

        <div className="rounded-xl border border-border bg-card p-5">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold">{t("tierTitle")}</h3>
              <p className="text-xs text-muted-foreground">
                {tierMode === "fixed"
                  ? t("tierSubtitleFixed", { opEx: formatUsdExact(metrics.totalOpEx) })
                  : t("tierSubtitleAuto", { arpu: formatUsdExact(inputs.arpu) })}
              </p>
            </div>
            <div className="flex items-center gap-1 rounded-full border border-border p-0.5">
              <button
                type="button"
                onClick={() => setTierMode("fixed")}
                className={
                  tierMode === "fixed"
                    ? "rounded-full bg-foreground px-2.5 py-1 text-xs font-medium text-background"
                    : "rounded-full px-2.5 py-1 text-xs text-muted-foreground hover:text-foreground"
                }
              >
                {t("tierFixed")}
              </button>
              <button
                type="button"
                onClick={() => setTierMode("auto")}
                className={
                  tierMode === "auto"
                    ? "rounded-full bg-foreground px-2.5 py-1 text-xs font-medium text-background"
                    : "rounded-full px-2.5 py-1 text-xs text-muted-foreground hover:text-foreground"
                }
              >
                {t("tierAuto")}
              </button>
            </div>
          </div>

          <TierComparisonChart
            points={tiers}
            revenueLabel={t("kpis.revenue")}
            totalCostsLabel={t("kpis.totalCosts")}
            netProfitLabel={t("kpis.netProfit")}
            netMarginLabel={t("kpis.netMargin")}
            costOfRevenueLabel={t("tierCostOfRevenue")}
            opExLabel={t("rows.totalOpEx")}
            hostingLabel={t("rows.infrastructure")}
            paymentFeesLabel={t("rows.paymentFees")}
            clerkLabel={t("rows.clerk")}
            payrollLabel={t("rows.totalPayroll")}
            marketingLabel={t("rows.marketingSpend")}
            otherLabel={t("rows.other")}
            customersSuffix={t("customersSuffix")}
            title={t("tierTitle")}
          />
        </div>
      </section>

      <section className="rounded-xl border border-border bg-card p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold">{t("table.title")}</h3>
            <p className="text-xs text-muted-foreground">{t("table.subtitle")}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {t("copyCsv")}
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg bg-foreground px-3 py-1.5 text-xs font-medium text-background hover:opacity-90"
            >
              <Download className="h-3.5 w-3.5" />
              {t("exportCsv")}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="py-2 pr-4 font-medium">{t("table.lineItem")}</th>
                <th className="py-2 px-4 text-right font-medium">
                  {t("table.monthly")}
                </th>
                <th className="py-2 px-4 text-right font-medium">
                  {t("table.annualized")}
                </th>
                <th className="py-2 pl-4 text-right font-medium">
                  {t("table.pctOfRevenue")}
                </th>
              </tr>
            </thead>
            <tbody>
              {tableRows.map((row) => {
                const isSubtotal = row.tone === "subtotal";
                const isProfitRow = row.tone === "profit";
                const isLossRow = row.tone === "loss";
                const rowClass = isProfitRow || isLossRow
                  ? "border-t-2 border-border font-semibold"
                  : isSubtotal
                    ? "border-t border-border bg-muted/30 font-medium"
                    : "border-t border-border/60";
                const valueClass = isProfitRow
                  ? "text-emerald-600 dark:text-emerald-400"
                  : isLossRow
                    ? "text-red-600 dark:text-red-400"
                    : "";

                return (
                  <tr key={row.key} className={rowClass}>
                    <td className="py-2.5 pr-4">{row.label}</td>
                    <td
                      className={`py-2.5 px-4 text-right font-mono tabular-nums ${valueClass}`}
                    >
                      {formatSignedExact(row.monthly)}
                    </td>
                    <td
                      className={`py-2.5 px-4 text-right font-mono tabular-nums ${valueClass}`}
                    >
                      {formatSignedExact(row.monthly * 12)}
                    </td>
                    <td
                      className={`py-2.5 pl-4 text-right font-mono tabular-nums ${valueClass}`}
                    >
                      {pctOfRev(
                        row.key === "netProfit" || row.key === "grossProfit"
                          ? row.monthly
                          : Math.abs(row.monthly),
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
