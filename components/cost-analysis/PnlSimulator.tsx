"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, Copy, Download, Link2, Pin, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { InfoBubble } from "@/components/Shared/InfoBubble/InfoBubble";
import { infraUsdToPct } from "@/lib/cost-analysis/sharedInfra";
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
import { sliderCeiling } from "@/lib/pnl-simulator/inputRange";
import { PieChart, formatUsd, formatUsdExact } from "./charts";
import { useInvestorsInfra } from "./InvestorsInfraContext";
import { TierComparisonChart } from "./PnlCharts";

const COST_PIE_COLORS = [
  "#6BA8D1",
  "#3D7EA6",
  "#E09B3D",
  "#C97A2A",
  "#B5521F",
  "#D4B43A",
  "#7A8F4A",
  "#E08A2E",
] as const;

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
  /** Only for fields with a real upper limit, such as a percentage. */
  max?: number;
  /** Top of the slider's default range. It stretches above this when needed. */
  defaultCeiling: number;
  step: number;
  prefix?: string;
  suffix?: string;
  /** Plain-language meaning of the current value, e.g. "10% of revenue · $25,000". */
  detail?: string;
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
  defaultCeiling,
  step,
  prefix,
  suffix,
  detail,
  isPinned,
  pinnedTitle,
  onResetPin,
  onChange,
}: SliderNumericControlProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const [showSlider, setShowSlider] = useState(false);
  const hideSliderTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const commitDraft = () => {
    if (draft === null) return;
    const trimmed = draft.trim();
    const parsed = Number(trimmed);
    if (trimmed !== "" && Number.isFinite(parsed)) {
      const lowerBound = Math.max(min, parsed);
      onChange(max === undefined ? lowerBound : Math.min(max, lowerBound));
    }
    setDraft(null);
  };

  // Close the slider shortly after leaving the field, so a click on the
  // slider itself (which also blurs the number) still registers.
  const scheduleHideSlider = () => {
    hideSliderTimer.current = setTimeout(() => setShowSlider(false), 150);
  };

  const cancelHideSlider = () => {
    if (hideSliderTimer.current) clearTimeout(hideSliderTimer.current);
    hideSliderTimer.current = null;
  };

  const handleNumericChange = (raw: string) => {
    setDraft(raw);
    if (raw.trim() === "") return;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return;
    const lowerBound = Math.max(min, parsed);
    onChange(max === undefined ? lowerBound : Math.min(max, lowerBound));
  };

  const ceiling = sliderCeiling(value, defaultCeiling, max);

  return (
    <div className="rounded-lg border border-border/50 bg-background/70 px-3 py-2 transition-colors focus-within:border-primary/40 focus-within:bg-background">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <label htmlFor={`${id}-num`} className="truncate text-sm font-medium text-foreground">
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
        <div className="flex shrink-0 items-baseline gap-0.5">
          {prefix ? (
            <span className="text-sm text-muted-foreground">{prefix}</span>
          ) : null}
          <input
            id={`${id}-num`}
            type="number"
            min={min}
            max={max}
            step={step}
            value={draft ?? String(value)}
            onFocus={() => {
              cancelHideSlider();
              setDraft(String(value));
              setShowSlider(true);
            }}
            onChange={(e) => handleNumericChange(e.target.value)}
            onBlur={() => {
              commitDraft();
              scheduleHideSlider();
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                e.currentTarget.blur();
              }
            }}
            className="w-24 rounded bg-transparent px-1 py-0.5 text-right text-base font-semibold tabular-nums text-foreground hover:bg-muted/50 focus:bg-background focus:outline-none focus:ring-2 focus:ring-ring"
          />
          {suffix ? (
            <span className="text-sm text-muted-foreground">{suffix}</span>
          ) : null}
        </div>
      </div>

      {detail ? (
        <p className="mt-0.5 text-xs text-muted-foreground">{detail}</p>
      ) : null}

      <div
        className={`grid transition-[grid-template-rows,opacity] duration-150 ${
          showSlider ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        }`}
      >
        <div
          className="overflow-hidden"
          onMouseDown={cancelHideSlider}
          onTouchStart={cancelHideSlider}
        >
          <input
            id={`${id}-range`}
            type="range"
            min={min}
            max={ceiling}
            step={step}
            value={value}
            aria-label={label}
            onFocus={cancelHideSlider}
            onChange={(e) => {
              setDraft(null);
              onChange(Number(e.target.value));
            }}
            className="mt-2 h-1.5 w-full cursor-pointer accent-foreground"
          />
          <div className="flex justify-between text-xs leading-4 text-muted-foreground tabular-nums">
            <span>
              {prefix ?? ""}
              {min.toLocaleString("en-US")}
              {suffix ?? ""}
            </span>
            <span>
              {prefix ?? ""}
              {ceiling.toLocaleString("en-US")}
              {suffix ?? ""}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

interface InputGroupProps {
  title: string;
  note: string;
  total: string;
  children: React.ReactNode;
}

/** A titled block of related inputs, with a one-line note and its monthly total. */
function InputGroup({ title, note, total, children }: InputGroupProps) {
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 border-b border-border/50 pb-1.5">
        <div className="min-w-0">
          <h4 className="text-sm font-semibold text-foreground">{title}</h4>
          <p className="text-xs text-muted-foreground">{note}</p>
        </div>
        <span className="shrink-0 text-sm font-semibold tabular-nums text-foreground">
          {total}
        </span>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">{children}</div>
    </div>
  );
}

export function PnlSimulator() {
  const t = useTranslations("pnlSimulator");
  const { estimateAtCustomers } = useInvestorsInfra();

  const [inputs, setInputs] = useState<PnlInputs>(DEFAULT_PNL_INPUTS);
  const [activePreset, setActivePreset] = useState<PnlPresetId | null>("50k-full");
  const [smartAutoAdjust, setSmartAutoAdjust] = useState<boolean>(true);
  const [pinnedFields, setPinnedFields] = useState<
    Partial<Record<AutoAdjustableField, boolean>>
  >({});
  const [tierMode, setTierMode] = useState<TierComparisonMode>("auto");
  const [copied, setCopied] = useState(false);
  const [infraLinked, setInfraLinked] = useState(false);

  const metrics = useMemo(() => computePnl(inputs), [inputs]);
  const tiers = useMemo(
    () => tierComparison(inputs, tierMode),
    [inputs, tierMode],
  );
  const estimatedInfraUsd = useMemo(
    () => estimateAtCustomers(inputs.customers),
    [estimateAtCustomers, inputs.customers],
  );

  const applyLinkedInfra = (
    next: PnlInputs,
    customers = next.customers,
  ): PnlInputs => {
    const usd = estimateAtCustomers(customers);
    const revenue = customers * next.arpu;
    const infraPct = infraUsdToPct(usd, revenue);
    if (next.infraPct === infraPct) return next;
    return { ...next, infraPct };
  };

  // Keep hosting in sync when the Infrastructure tab settings change.
  useEffect(() => {
    if (!infraLinked) return;
    setInputs((prev) => applyLinkedInfra(prev));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only re-run when the estimate changes
  }, [estimatedInfraUsd, infraLinked]);

  const costPieSlices = useMemo(() => {
    const rows = [
      { name: t("rows.infrastructure"), value: metrics.infrastructure },
      ...(inputs.paymentFeesEnabled
        ? [{ name: t("rows.paymentFees"), value: metrics.paymentFees }]
        : []),
      ...(metrics.clerk > 0
        ? [{ name: t("rows.clerk"), value: metrics.clerk }]
        : []),
      { name: t("rows.foundersPayroll"), value: inputs.foundersPayroll },
      { name: t("rows.engineersPayroll"), value: inputs.engineersPayroll },
      { name: t("rows.productPayroll"), value: inputs.productPayroll },
      { name: t("rows.csPayroll"), value: inputs.csPayroll },
      { name: t("rows.marketingSpend"), value: inputs.marketingSpend },
      { name: t("rows.hrSpend"), value: inputs.hrSpend },
      { name: t("rows.legalSpend"), value: inputs.legalSpend },
      { name: t("rows.complianceSpend"), value: inputs.complianceSpend },
    ];
    return rows.map((row, index) => ({
      ...row,
      color: COST_PIE_COLORS[index % COST_PIE_COLORS.length]!,
    }));
  }, [inputs, metrics, t]);

  const handleImportInfra = () => {
    setActivePreset(null);
    setInfraLinked(true);
    setPinnedFields((prev) => ({ ...prev, infraPct: true }));
    setInputs((prev) => applyLinkedInfra(prev));
    toast.success(t("infraImport.applied"));
  };

  const handleScaleChange = (field: "customers" | "arpu", value: number) => {
    setActivePreset(null);
    setInputs((prev) => {
      const nextCustomers = field === "customers" ? value : prev.customers;
      const nextArpu = field === "arpu" ? value : prev.arpu;
      let next: PnlInputs;
      if (!smartAutoAdjust) {
        next = { ...prev, customers: nextCustomers, arpu: nextArpu };
      } else {
        next = autoAdjustForScale(nextCustomers, nextArpu, pinnedFields, prev);
      }
      if (infraLinked) {
        return applyLinkedInfra(next, nextCustomers);
      }
      return next;
    });
  };

  const handleCostFieldChange = (field: AutoAdjustableField, value: number) => {
    setActivePreset(null);
    if (field === "infraPct") {
      setInfraLinked(false);
    }
    if (smartAutoAdjust) {
      setPinnedFields((prev) => ({ ...prev, [field]: true }));
    }
    setInputs((prev) => ({ ...prev, [field]: value }));
  };

  const handlePreset = (presetId: PnlPresetId) => {
    const preset = PNL_PRESETS.find((item) => item.id === presetId);
    if (!preset) return;
    setActivePreset(preset.id);
    // Keep auto-adjust on so switching scenarios stays easy to manage.
    // Clear pins so the new customer count can rescale costs if needed.
    setSmartAutoAdjust(true);
    setPinnedFields(infraLinked ? { infraPct: true } : {});
    setInputs((prev) => {
      const next = {
        ...preset.inputs,
        paymentFeesEnabled: prev.paymentFeesEnabled,
      };
      const scaled = autoAdjustForScale(next.customers, next.arpu, {}, next);
      return infraLinked ? applyLinkedInfra(scaled) : scaled;
    });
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
      key: "hr",
      label: t("rows.hrSpend"),
      monthly: -inputs.hrSpend,
    },
    {
      key: "legal",
      label: t("rows.legalSpend"),
      monthly: -inputs.legalSpend,
    },
    {
      key: "compliance",
      label: t("rows.complianceSpend"),
      monthly: -inputs.complianceSpend,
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
      key: "pretaxProfit",
      label: metrics.pretaxProfit >= 0 ? t("rows.pretaxProfit") : t("rows.pretaxLoss"),
      monthly: metrics.pretaxProfit,
      tone: "subtotal",
    },
    {
      key: "incomeTax",
      label: t("rows.incomeTax"),
      monthly: -metrics.incomeTax,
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
    <div className="space-y-5">
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            <h2 className="text-base font-semibold">{t("title")}</h2>
            <p className="max-w-2xl text-xs text-muted-foreground">{t("subtitle")}</p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleToggleSmartAutoAdjust}
              aria-pressed={smartAutoAdjust}
              className={
                smartAutoAdjust
                  ? "rounded-md border border-foreground bg-foreground px-2.5 py-1 text-xs font-semibold text-background transition"
                  : "rounded-md border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground transition hover:bg-muted"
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
                className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {t("resetPins")}
              </button>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p className="text-sm text-foreground">
            {t.rich("scenarioSummary", {
              customers: inputs.customers.toLocaleString("en-US"),
              price: formatUsd(inputs.arpu),
              strong: (chunks) => (
                <strong className="font-semibold">{chunks}</strong>
              ),
            })}
          </p>
          <span className="hidden text-muted-foreground sm:inline">·</span>
          <p className="text-xs text-muted-foreground">{t("scenarioNote")}</p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-medium text-muted-foreground">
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
                    ? "rounded-full bg-foreground px-2.5 py-0.5 text-xs font-medium text-background"
                    : "rounded-full border border-border px-2.5 py-0.5 text-xs text-muted-foreground hover:text-foreground"
                }
              >
                {t(`presets.${preset.id}`)}
              </button>
            );
          })}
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

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="mb-2 flex items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold">{t("breakdownTitle")}</h3>
              <p className="text-xs text-muted-foreground">{t("breakdownSubtitle")}</p>
            </div>
            <div
              className={
                isProfitable
                  ? "rounded-lg bg-emerald-500/10 px-2.5 py-1 text-right"
                  : "rounded-lg bg-red-500/10 px-2.5 py-1 text-right"
              }
            >
              <div className="text-xs text-muted-foreground">
                {metrics.netProfit >= 0 ? t("rows.netProfit") : t("rows.netLoss")}
              </div>
              <div
                className={
                  isProfitable
                    ? "font-mono text-sm font-semibold tabular-nums text-emerald-600 dark:text-emerald-400"
                    : "font-mono text-sm font-semibold tabular-nums text-red-600 dark:text-red-400"
                }
              >
                {formatSignedExact(metrics.netProfit)}
              </div>
            </div>
          </div>
          <PieChart
            slices={costPieSlices}
            center={formatUsd(metrics.totalCosts)}
            centerHint={t("breakdownCenterHint")}
            caption={t("breakdownCaption")}
            totalLabel={t("kpis.totalCosts")}
          />
        </div>

        <div className="rounded-xl border border-border bg-card p-4">
          <div className="mb-2 flex flex-wrap items-start justify-between gap-3">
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

        <div className="space-y-4">
          <InputGroup
            title={t("groups.business")}
            note={t("groupNotes.business")}
            total={t("inputs.businessTotal", { revenue: formatUsd(metrics.revenue) })}
          >
            <SliderNumericControl
              id="pnl-customers"
              label={t("inputs.customers")}
              value={inputs.customers}
              min={PNL_INPUT_SPECS.customers.min}
              step={PNL_INPUT_SPECS.customers.step}
              defaultCeiling={1_000_000}
              detail={t("inputs.customersDetail", { revenue: formatUsd(metrics.revenue) })}
              onChange={(val) => handleScaleChange("customers", val)}
            />
            <SliderNumericControl
              id="pnl-arpu"
              label={t("inputs.arpu")}
              value={inputs.arpu}
              min={PNL_INPUT_SPECS.arpu.min}
              step={PNL_INPUT_SPECS.arpu.step}
              prefix="$"
              defaultCeiling={50}
              detail={t("inputs.arpuDetail", { annual: formatUsd(inputs.arpu * 12) })}
              onChange={(val) => handleScaleChange("arpu", val)}
            />
          </InputGroup>
          <InputGroup
            title={t("groups.costOfRevenue")}
            note={t("groupNotes.costOfRevenue")}
            total={t("inputs.costOfRevenueTotal", {
              amount: formatUsd(metrics.byCategory.cogs + metrics.paymentFees),
            })}
          >
            <div className="space-y-2">
              <SliderNumericControl
                id="pnl-infra"
                label={t("inputs.infraPct")}
                value={inputs.infraPct}
                min={PNL_INPUT_SPECS.infraPct.min}
                max={PNL_INPUT_SPECS.infraPct.max}
                step={PNL_INPUT_SPECS.infraPct.step}
                suffix="%"
                defaultCeiling={50}
                detail={t("inputs.infraPctDetail", {
                  amount: formatUsd((inputs.infraPct / 100) * metrics.revenue),
                })}
                isPinned={Boolean(pinnedFields.infraPct)}
                pinnedTitle={t("pinnedField")}
                onResetPin={() => {
                  setInfraLinked(false);
                  setPinnedFields((prev) => ({ ...prev, infraPct: false }));
                  if (smartAutoAdjust) {
                    setInputs((prev) =>
                      autoAdjustForScale(
                        prev.customers,
                        prev.arpu,
                        { ...pinnedFields, infraPct: false },
                        prev,
                      ),
                    );
                  }
                }}
                onChange={(val) => handleCostFieldChange("infraPct", val)}
              />
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-border/70 bg-muted/30 px-3 py-2">
                <Link2 className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                <p className="min-w-0 flex-1 text-xs text-muted-foreground">
                  {infraLinked
                    ? t("infraImport.linked", {
                        amount: formatUsd(estimatedInfraUsd),
                      })
                    : t("infraImport.hint", {
                        amount: formatUsd(estimatedInfraUsd),
                      })}
                </p>
                <button
                  type="button"
                  onClick={handleImportInfra}
                  className="shrink-0 rounded-md border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground hover:bg-muted"
                >
                  {infraLinked ? t("infraImport.refresh") : t("infraImport.action")}
                </button>
              </div>
            </div>
            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-border/50 bg-background/70 px-3 py-2">
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-sm font-medium text-foreground">
                  {t("inputs.paymentFeesToggle")}
                </span>
                <span className="text-xs text-muted-foreground">
                  {inputs.paymentFeesEnabled
                    ? t("inputs.paymentFeesDetail", {
                        amount: formatUsd(metrics.paymentFees),
                      })
                    : t("inputs.paymentFeesOff")}
                </span>
              </span>
              <input
                type="checkbox"
                checked={inputs.paymentFeesEnabled}
                onChange={(e) =>
                  setInputs((prev) => ({
                    ...prev,
                    paymentFeesEnabled: e.target.checked,
                  }))
                }
                className="h-4 w-4 shrink-0 accent-foreground"
              />
            </label>
          </InputGroup>
          <InputGroup
            title={t("groups.payroll")}
            note={t("groupNotes.payroll")}
            total={t("inputs.payrollTotal", {
              amount: formatUsd(metrics.byCategory.payroll),
            })}
          >
            <SliderNumericControl
              id="pnl-founders"
              label={t("inputs.foundersPayroll")}
              value={inputs.foundersPayroll}
              min={PNL_INPUT_SPECS.foundersPayroll.min}
              step={PNL_INPUT_SPECS.foundersPayroll.step}
              prefix="$"
              defaultCeiling={50_000}
              detail={t("inputs.perMonthDetail")}
              isPinned={Boolean(pinnedFields.foundersPayroll)}
              pinnedTitle={t("pinnedField")}
              onResetPin={() => {
                setPinnedFields((prev) => ({ ...prev, foundersPayroll: false }));
                if (smartAutoAdjust) {
                  setInputs((prev) =>
                    autoAdjustForScale(
                      prev.customers,
                      prev.arpu,
                      { ...pinnedFields, foundersPayroll: false },
                      prev,
                    ),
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
              step={PNL_INPUT_SPECS.engineersPayroll.step}
              prefix="$"
              defaultCeiling={50_000}
              detail={t("inputs.perMonthDetail")}
              isPinned={Boolean(pinnedFields.engineersPayroll)}
              pinnedTitle={t("pinnedField")}
              onResetPin={() => {
                setPinnedFields((prev) => ({
                  ...prev,
                  engineersPayroll: false,
                }));
                if (smartAutoAdjust) {
                  setInputs((prev) =>
                    autoAdjustForScale(
                      prev.customers,
                      prev.arpu,
                      { ...pinnedFields, engineersPayroll: false },
                      prev,
                    ),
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
              step={PNL_INPUT_SPECS.productPayroll.step}
              prefix="$"
              defaultCeiling={15_000}
              detail={t("inputs.perMonthDetail")}
              isPinned={Boolean(pinnedFields.productPayroll)}
              pinnedTitle={t("pinnedField")}
              onResetPin={() => {
                setPinnedFields((prev) => ({ ...prev, productPayroll: false }));
                if (smartAutoAdjust) {
                  setInputs((prev) =>
                    autoAdjustForScale(
                      prev.customers,
                      prev.arpu,
                      { ...pinnedFields, productPayroll: false },
                      prev,
                    ),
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
              step={PNL_INPUT_SPECS.csPayroll.step}
              prefix="$"
              defaultCeiling={100_000}
              detail={t("inputs.perMonthDetail")}
              isPinned={Boolean(pinnedFields.csPayroll)}
              pinnedTitle={t("pinnedField")}
              onResetPin={() => {
                setPinnedFields((prev) => ({ ...prev, csPayroll: false }));
                if (smartAutoAdjust) {
                  setInputs((prev) =>
                    autoAdjustForScale(
                      prev.customers,
                      prev.arpu,
                      { ...pinnedFields, csPayroll: false },
                      prev,
                    ),
                  );
                }
              }}
              onChange={(val) => handleCostFieldChange("csPayroll", val)}
            />
          </InputGroup>
          <InputGroup
            title={t("groups.marketing")}
            note={t("groupNotes.marketing")}
            total={t("inputs.marketingTotal", {
              amount: formatUsd(metrics.byCategory.marketing),
            })}
          >
            <SliderNumericControl
              id="pnl-marketing"
              label={t("inputs.marketingSpend")}
              value={inputs.marketingSpend}
              min={PNL_INPUT_SPECS.marketingSpend.min}
              step={PNL_INPUT_SPECS.marketingSpend.step}
              prefix="$"
              defaultCeiling={50_000}
              detail={t("inputs.marketingDetail", {
                revenue: formatUsd(metrics.revenue),
                percent: Number(
                  ((inputs.marketingSpend / (metrics.revenue || 1)) * 100).toFixed(1),
                ),
              })}
              isPinned={Boolean(pinnedFields.marketingSpend)}
              pinnedTitle={t("pinnedField")}
              onResetPin={() => {
                setPinnedFields((prev) => ({
                  ...prev,
                  marketingSpend: false,
                }));
                if (smartAutoAdjust) {
                  setInputs((prev) =>
                    autoAdjustForScale(
                      prev.customers,
                      prev.arpu,
                      { ...pinnedFields, marketingSpend: false },
                      prev,
                    ),
                  );
                }
              }}
              onChange={(val) => handleCostFieldChange("marketingSpend", val)}
            />
          </InputGroup>
          <InputGroup
            title={t("groups.ops")}
            note={t("groupNotes.ops")}
            total={t("inputs.opsTotal", {
              amount: formatUsd(metrics.byCategory.other),
            })}
          >
            <SliderNumericControl
              id="pnl-hr"
              label={t("inputs.hrSpend")}
              value={inputs.hrSpend}
              min={PNL_INPUT_SPECS.hrSpend.min}
              step={PNL_INPUT_SPECS.hrSpend.step}
              prefix="$"
              defaultCeiling={10_000}
              detail={t("inputs.opsDetail", {
                amount: formatUsd(inputs.hrSpend),
              })}
              isPinned={Boolean(pinnedFields.hrSpend)}
              pinnedTitle={t("pinnedField")}
              onResetPin={() => {
                setPinnedFields((prev) => ({ ...prev, hrSpend: false }));
                if (smartAutoAdjust) {
                  setInputs((prev) =>
                    autoAdjustForScale(
                      prev.customers,
                      prev.arpu,
                      { ...pinnedFields, hrSpend: false },
                      prev,
                    ),
                  );
                }
              }}
              onChange={(val) => handleCostFieldChange("hrSpend", val)}
            />
            <SliderNumericControl
              id="pnl-legal"
              label={t("inputs.legalSpend")}
              value={inputs.legalSpend}
              min={PNL_INPUT_SPECS.legalSpend.min}
              step={PNL_INPUT_SPECS.legalSpend.step}
              prefix="$"
              defaultCeiling={5_000}
              detail={t("inputs.opsDetail", {
                amount: formatUsd(inputs.legalSpend),
              })}
              isPinned={Boolean(pinnedFields.legalSpend)}
              pinnedTitle={t("pinnedField")}
              onResetPin={() => {
                setPinnedFields((prev) => ({ ...prev, legalSpend: false }));
                if (smartAutoAdjust) {
                  setInputs((prev) =>
                    autoAdjustForScale(
                      prev.customers,
                      prev.arpu,
                      { ...pinnedFields, legalSpend: false },
                      prev,
                    ),
                  );
                }
              }}
              onChange={(val) => handleCostFieldChange("legalSpend", val)}
            />
            <SliderNumericControl
              id="pnl-compliance"
              label={t("inputs.complianceSpend")}
              value={inputs.complianceSpend}
              min={PNL_INPUT_SPECS.complianceSpend.min}
              step={PNL_INPUT_SPECS.complianceSpend.step}
              prefix="$"
              defaultCeiling={5_000}
              detail={t("inputs.opsDetail", {
                amount: formatUsd(inputs.complianceSpend),
              })}
              isPinned={Boolean(pinnedFields.complianceSpend)}
              pinnedTitle={t("pinnedField")}
              onResetPin={() => {
                setPinnedFields((prev) => ({
                  ...prev,
                  complianceSpend: false,
                }));
                if (smartAutoAdjust) {
                  setInputs((prev) =>
                    autoAdjustForScale(
                      prev.customers,
                      prev.arpu,
                      { ...pinnedFields, complianceSpend: false },
                      prev,
                    ),
                  );
                }
              }}
              onChange={(val) => handleCostFieldChange("complianceSpend", val)}
            />
          </InputGroup>
          <InputGroup
            title={t("groups.tax")}
            note={t("groupNotes.tax")}
            total={t("inputs.taxTotal", {
              amount: formatUsd(metrics.incomeTax),
            })}
          >
            <SliderNumericControl
              id="pnl-incomeTaxPct"
              label={t("inputs.incomeTaxPct")}
              value={inputs.incomeTaxPct}
              min={PNL_INPUT_SPECS.incomeTaxPct.min}
              max={PNL_INPUT_SPECS.incomeTaxPct.max}
              step={PNL_INPUT_SPECS.incomeTaxPct.step}
              suffix="%"
              defaultCeiling={30}
              detail={t("inputs.incomeTaxPctDetail", {
                amount: formatUsd(metrics.incomeTax),
                pretax: formatUsd(metrics.pretaxProfit),
              })}
              onChange={(val) =>
                setInputs((prev) => ({ ...prev, incomeTaxPct: val }))
              }
            />
            <SliderNumericControl
              id="pnl-incomeTaxFreeAnnual"
              label={t("inputs.incomeTaxFreeAnnual")}
              value={inputs.incomeTaxFreeAnnual}
              min={PNL_INPUT_SPECS.incomeTaxFreeAnnual.min}
              step={PNL_INPUT_SPECS.incomeTaxFreeAnnual.step}
              prefix="$"
              suffix="/yr"
              defaultCeiling={250_000}
              detail={t("inputs.incomeTaxFreeDetail")}
              onChange={(val) =>
                setInputs((prev) => ({ ...prev, incomeTaxFreeAnnual: val }))
              }
            />
          </InputGroup>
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
                        row.key === "netProfit" ||
                          row.key === "grossProfit" ||
                          row.key === "pretaxProfit"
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
