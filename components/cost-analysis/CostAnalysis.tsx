"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import {
  API_INSTANCE_USD,
  LLM_PER_CALL,
  MAX_INSTANCES,
  NEON_CU_HOUR,
  NEON_STORAGE,
  R2_MB_PRESETS,
  R2_STORAGE,
  R2_STORAGE_2027,
  cloudRunExcludingAttachment,
  connectionSteps,
  defaultR2MbPerUser,
  ownedBreakdown,
  r2PerUserBreakdown,
  round2,
  scalePoints,
  type ChartSet,
  type Mix,
  type R2Delivery,
} from "@/lib/cost-analysis/model";
import {
  HorizontalBars,
  LineChart,
  PieChart,
  SERVICE_COLORS,
  StackedBarChart,
  formatUsd,
} from "./charts";
import { InfoBubble } from "@/components/Shared/InfoBubble/InfoBubble";

function Pill({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
        active
          ? "border-foreground bg-foreground text-background"
          : "border-border bg-background text-muted-foreground hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

function stackedSeries(points: ReturnType<typeof scalePoints>) {
  return [
    {
      name: "Cloud Run API ($/mo)",
      color: SERVICE_COLORS.cloudRun,
      data: points.map((p) => ownedBreakdown(p).cloudRun),
    },
    { name: "Vercel ($/mo)", color: SERVICE_COLORS.vercel, data: points.map((p) => p.vercel) },
    { name: "Neon compute ($/mo)", color: SERVICE_COLORS.neonCompute, data: points.map((p) => p.neonCompute) },
    { name: "Neon storage ($/mo)", color: SERVICE_COLORS.neonStore, data: points.map((p) => p.neonStore) },
    { name: "Clerk ($/mo)", color: SERVICE_COLORS.clerk, data: points.map((p) => p.clerk) },
    {
      name: "R2 + email + other ($/mo)",
      color: SERVICE_COLORS.r2,
      data: points.map((p) => ownedBreakdown(p).r2),
    },
  ];
}

function pieSlices(point: ReturnType<typeof scalePoints>[number]) {
  const parts = ownedBreakdown(point);
  return [
    { name: "Cloud Run API", value: parts.cloudRun, color: SERVICE_COLORS.cloudRun },
    { name: "Vercel", value: parts.vercel, color: SERVICE_COLORS.vercel },
    { name: "Neon compute", value: parts.neonCompute, color: SERVICE_COLORS.neonCompute },
    { name: "Neon storage", value: parts.neonStore, color: SERVICE_COLORS.neonStore },
    { name: "Clerk", value: parts.clerk, color: SERVICE_COLORS.clerk },
    { name: "R2 + email + other", value: parts.r2, color: SERVICE_COLORS.r2 },
  ];
}

function SectionHeading({
  title,
  info,
  as = "h2",
}: {
  title: string;
  info: React.ReactNode;
  as?: "h1" | "h2";
}) {
  const Heading = as;
  const headingClass =
    as === "h1" ? "text-2xl font-semibold tracking-tight" : "text-lg font-semibold";
  return (
    <div className="flex items-center gap-1.5">
      <Heading className={headingClass}>{title}</Heading>
      <InfoBubble label={title} align="start" contentClassName="w-80 space-y-2">
        {info}
      </InfoBubble>
    </div>
  );
}

const PIE_MAU = [50, 1_000, 10_000, 50_000, 100_000] as const;

export function CostAnalysis() {
  const t = useTranslations("costAnalysis");
  const [mix, setMix] = useState<Mix>("balanced");
  const [setId, setSetId] = useState<ChartSet>("users");
  const [compounding, setCompounding] = useState(false);
  const [r2MbPerUser, setR2MbPerUser] = useState<number | null>(null);
  const [r2Delivery, setR2Delivery] = useState<R2Delivery>("proxied");
  const [pieMau, setPieMau] = useState<number>(10_000);

  const effectiveMbPerUser = r2MbPerUser ?? defaultR2MbPerUser(mix);
  const points = useMemo(
    () =>
      scalePoints(mix, compounding, {
        r2MbPerUser: effectiveMbPerUser,
        r2Delivery,
      }),
    [mix, compounding, effectiveMbPerUser, r2Delivery],
  );
  const r2Rows = useMemo(
    () => r2PerUserBreakdown(effectiveMbPerUser, r2Delivery),
    [effectiveMbPerUser, r2Delivery],
  );
  const at50 = points.find((p) => p.mau === 50)!;
  const at1k = points.find((p) => p.mau === 1_000)!;
  const at10k = points.find((p) => p.mau === 10_000)!;
  const piePoint = points.find((p) => p.mau === pieMau) ?? at10k;
  const piePresetHasCurrent = (PIE_MAU as readonly number[]).includes(pieMau);
  const selectedBarIndex = points.findIndex((p) => p.mau === pieMau);
  const labels = points.map((p) => (p.mau >= 1000 ? `${p.mau / 1000}k` : String(p.mau)));
  const conn = connectionSteps();
  const capUsd = round2(MAX_INSTANCES * API_INSTANCE_USD);

  const mixes: [Mix, string][] = [
    ["balanced", t("mixBalanced")],
    ["sse", t("mixSse")],
    ["ai", t("mixAi")],
    ["files", t("mixFiles")],
  ];
  const sets: [ChartSet, string][] = [
    ["users", t("setUsers")],
    ["perUser", t("setPerUser")],
    ["r2", t("setR2")],
    ["volume", t("setVolume")],
    ["shape", t("setShape")],
  ];

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-5 py-10 sm:px-8">
      <header className="space-y-1.5">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">{t("kicker")}</p>
        <SectionHeading as="h1" title={t("title")} info={<p>{t("intro")}</p>} />
      </header>

      <div className="flex flex-wrap gap-2">
        {sets.map(([id, label]) => (
          <Pill key={id} active={setId === id} onClick={() => setSetId(id)}>
            {label}
          </Pill>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-muted-foreground">{t("mix")}</span>
        {mixes.map(([id, label]) => (
          <Pill key={id} active={mix === id} onClick={() => setMix(id)}>
            {label}
          </Pill>
        ))}
        <label className="ml-2 flex items-center gap-2 text-xs text-muted-foreground">
          <input
            type="checkbox"
            checked={compounding}
            onChange={(e) => setCompounding(e.target.checked)}
          />
          {t("compounding")}
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-muted-foreground">{t("r2PerUser")}</span>
        <Pill active={r2MbPerUser === null} onClick={() => setR2MbPerUser(null)}>
          {t("r2Default")}
        </Pill>
        {R2_MB_PRESETS.map((mb) => (
          <Pill key={mb} active={r2MbPerUser === mb} onClick={() => setR2MbPerUser(mb)}>
            {mb >= 1_000 ? `${mb / 1_000} GB` : `${mb} MB`}
          </Pill>
        ))}
        <label className="ml-1 flex items-center gap-1.5 text-xs text-muted-foreground">
          <span>{t("r2CustomLabel")}</span>
          <input
            type="number"
            min={0}
            max={10000}
            step={10}
            value={r2MbPerUser ?? ""}
            placeholder={String(defaultR2MbPerUser(mix))}
            onChange={(e) => {
              const raw = e.target.value.trim();
              if (!raw) return setR2MbPerUser(null);
              const parsed = Number(raw);
              if (Number.isFinite(parsed) && parsed >= 0) setR2MbPerUser(Math.min(10_000, parsed));
            }}
            className="w-20 rounded-md border border-border bg-background px-2 py-0.5 text-xs tabular-nums text-foreground"
          />
          <span>MB</span>
        </label>
        <label className="ml-2 flex items-center gap-2 text-xs text-muted-foreground">
          <input
            type="checkbox"
            checked={r2Delivery === "presigned"}
            onChange={(e) => setR2Delivery(e.target.checked ? "presigned" : "proxied")}
          />
          {t("r2Presigned")}
        </label>
      </div>

      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          [t("stat50"), `$${round2(at50.kikiboard / 50)}`],
          [t("stat1k"), `$${round2(at1k.kikiboard / 1000)}`],
          [t("stat10k"), `$${round2(at10k.kikiboard / 10_000)}`],
          [t("statLlm"), `$${round2(at10k.llm / 10_000)}`],
        ].map(([label, value]) => (
          <div key={label} className="rounded-lg border border-border p-4">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-1 text-lg font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      {setId === "users" ? (
        <section className="space-y-6">
          <div className="space-y-3 rounded-xl border border-border bg-card p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <SectionHeading
                title={t("stackedTitle")}
                info={
                  <>
                    <p>{t("usersBody")}</p>
                    <p>{t("usersCallout")}</p>
                  </>
                }
              />
              <span className="text-xs text-muted-foreground">{t("distributionHint")}</span>
            </div>
            <StackedBarChart
              categories={labels}
              series={stackedSeries(points)}
              caption={t("usersCaptionOwned")}
              yLabel={t("axisUsd")}
              totalLabel={t("tooltipTotal")}
              selectedIndex={selectedBarIndex}
              onSelectIndex={(i) => {
                const pt = points[i];
                if (pt) setPieMau(pt.mau);
              }}
            />
          </div>
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:items-start">
            <div className="space-y-4 rounded-xl border border-border bg-card p-4 sm:p-5">
              <SectionHeading title={t("pieTitle")} info={<p>{t("pieBody")}</p>} />
              <div className="flex flex-wrap gap-2">
                {PIE_MAU.map((mau) => (
                  <Pill key={mau} active={pieMau === mau} onClick={() => setPieMau(mau)}>
                    {mau >= 1000 ? `${mau / 1000}k MAU` : `${mau} MAU`}
                  </Pill>
                ))}
                {!piePresetHasCurrent ? (
                  <Pill active onClick={() => setPieMau(pieMau)}>
                    {pieMau >= 1000 ? `${pieMau / 1000}k MAU` : `${pieMau} MAU`}
                  </Pill>
                ) : null}
              </div>
              <PieChart
                slices={pieSlices(piePoint)}
                center={formatUsd(piePoint.kikiboard)}
                centerHint={t("pieCenterHint")}
                totalLabel={t("tooltipTotal")}
                caption={t("pieCaption", { mau: pieMau >= 1000 ? `${pieMau / 1000}k` : String(pieMau) })}
              />
            </div>
            <div className="space-y-4 rounded-xl border border-border bg-card p-4 sm:p-5">
              <SectionHeading title={t("lineTitle")} info={<p>{t("lineBody")}</p>} />
              <LineChart
                fill
                width={560}
                categories={labels}
                yLabel={t("axisUsd")}
                caption={t("usersCaptionLlm")}
                totalLabel={t("tooltipTotal")}
                referenceLines={[{ value: capUsd, label: t("cloudRunCap") }]}
                series={[
                  {
                    name: t("legendOwned"),
                    color: SERVICE_COLORS.owned,
                    data: points.map((p) => p.kikiboard),
                  },
                  {
                    name: t("legendLlm"),
                    color: SERVICE_COLORS.llm,
                    data: points.map((p) => p.llm),
                  },
                ]}
              />
            </div>
          </div>
        </section>
      ) : null}

      {setId === "perUser" ? (
        <section className="space-y-4 rounded-xl border border-border bg-card p-4 sm:p-5">
          <SectionHeading title={t("perUserTitle")} info={<p>{t("perUserBody")}</p>} />
          <LineChart
            categories={labels}
            yLabel={t("axisUsdMau")}
            caption={t("perUserCaptionOwned")}
            totalLabel={t("tooltipTotal")}
            series={[
              {
                name: "Cloud Run $ / MAU",
                color: SERVICE_COLORS.cloudRun,
                data: points.map((p) => cloudRunExcludingAttachment(p) / p.mau),
              },
              {
                name: "Vercel $ / MAU",
                color: SERVICE_COLORS.vercel,
                data: points.map((p) => p.vercel / p.mau),
              },
              {
                name: "Neon $ / MAU",
                color: SERVICE_COLORS.neonCompute,
                data: points.map((p) => (p.neonCompute + p.neonStore) / p.mau),
              },
              {
                name: "Clerk $ / MAU",
                color: SERVICE_COLORS.clerk,
                data: points.map((p) => p.clerk / p.mau),
              },
              {
                name: "R2 $ / MAU",
                color: SERVICE_COLORS.r2,
                data: points.map((p) => (p.r2 + p.attachmentEgress) / p.mau),
              },
              {
                name: t("legendLlmPerUser"),
                color: SERVICE_COLORS.llm,
                data: points.map((p) => p.llm / p.mau),
              },
            ]}
          />
        </section>
      ) : null}

      {setId === "r2" ? (
        <section className="space-y-6 rounded-xl border border-border bg-card p-4 sm:p-5">
          <SectionHeading
            title={t("r2Title")}
            info={
              <>
                <p>{t("r2Body", { mb: effectiveMbPerUser })}</p>
                <p>
                  {t("r2RateNote", {
                    rate2026: R2_STORAGE.toFixed(3),
                    rate2027: R2_STORAGE_2027.toFixed(4),
                  })}
                </p>
              </>
            }
          />
          <LineChart
            fill
            categories={r2Rows.map((r) => (r.mau >= 1000 ? `${r.mau / 1000}k` : String(r.mau)))}
            yLabel={t("axisUsd")}
            caption={t("r2StorageCaption", { mb: effectiveMbPerUser })}
            totalLabel={t("tooltipTotal")}
            showTotal
            series={[
              {
                name: t("legendR2Storage"),
                color: SERVICE_COLORS.r2,
                data: r2Rows.map((r) => r.r2Usd),
              },
              {
                name: t("legendR2Egress"),
                color: SERVICE_COLORS.clerk,
                data: r2Rows.map((r) => r.egressUsd),
              },
            ]}
          />
          <LineChart
            categories={labels}
            yLabel={t("axisUsd")}
            caption={t("r2TotalCaption", { mb: effectiveMbPerUser })}
            totalLabel={t("tooltipTotal")}
            series={[
              {
                name: t("legendR2Total"),
                color: SERVICE_COLORS.r2,
                data: points.map((p) => round2(p.r2 + p.attachmentEgress)),
              },
            ]}
          />
        </section>
      ) : null}

      {setId === "volume" ? (
        <section className="space-y-8 rounded-xl border border-border bg-card p-4 sm:p-5">
          <SectionHeading
            title={t("volumeTitle")}
            info={
              <>
                <p>{t("volumeBody")}</p>
                <p>{t("volumeAiNote", { perCall: LLM_PER_CALL.toFixed(3) })}</p>
              </>
            }
          />
          <HorizontalBars
            rows={conn.map((c) => ({
              label: `${c.connections} conn.`,
              value: c.usd,
              color: SERVICE_COLORS.cloudRun,
            }))}
            caption={t("volumeConnCaption")}
          />
          <HorizontalBars
            rows={[1, 10, 50, 100, 500, 1000].map((gb) => ({
              label: `${gb} GB Neon`,
              value: gb * NEON_STORAGE,
              color: SERVICE_COLORS.neonStore,
            }))}
            caption={t("volumeNeonCaption")}
          />
          <HorizontalBars
            rows={[1, 10, 50, 100, 500, 1000].map((gb) => ({
              label: `${gb} GB R2`,
              value: gb * R2_STORAGE,
              color: SERVICE_COLORS.r2,
            }))}
            caption={t("volumeR2Caption")}
          />
          <HorizontalBars
            rows={[0.25, 0.5, 1, 2, 4, 8].map((cu) => ({
              label: `${cu} CU`,
              value: cu * 730 * NEON_CU_HOUR,
              color: SERVICE_COLORS.neonCompute,
            }))}
            caption={t("volumeCuCaption")}
          />
        </section>
      ) : null}

      {setId === "shape" ? (
        <section className="space-y-4 rounded-xl border border-border bg-card p-4 sm:p-5">
          <SectionHeading title={t("shapeTitle")} info={<p>{t("shapeBody")}</p>} />
          <HorizontalBars
            prefix=""
            suffix="×"
            rows={[
              { label: "Cloud Run", value: at10k.cloudRun / at50.cloudRun, color: SERVICE_COLORS.cloudRun },
              { label: "Vercel", value: at10k.vercel / at50.vercel, color: SERVICE_COLORS.vercel },
              {
                label: "Neon",
                value: at10k.neonCompute / Math.max(at50.neonCompute, 0.01),
                color: SERVICE_COLORS.neonCompute,
              },
              { label: "R2", value: at10k.r2Gb / Math.max(at50.r2Gb, 0.001), color: SERVICE_COLORS.r2 },
              { label: "LLM", value: at10k.llm / Math.max(at50.llm, 0.01), color: SERVICE_COLORS.llm },
            ]}
            caption={t("shapeCaption")}
          />
        </section>
      ) : null}

      <section className="space-y-3 border-t border-border pt-6 text-sm text-muted-foreground">
        <div className="flex items-center gap-1.5">
          <h2 className="text-base font-semibold text-foreground">{t("actionsTitle")}</h2>
          <InfoBubble label={t("actionsTitle")} align="start" contentClassName="w-80 space-y-2">
            <p>
              {t("capNote", {
                instance: round2(API_INSTANCE_USD),
                cap: capUsd,
              })}
            </p>
            <p>{t("disclaimer")}</p>
          </InfoBubble>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <p className="rounded-lg border border-border bg-muted/30 p-3 text-xs leading-relaxed">
            {t("actionsExpensive")}
          </p>
          <p className="rounded-lg border border-border bg-muted/30 p-3 text-xs leading-relaxed">
            {t("actionsCheap")}
          </p>
        </div>
      </section>
    </div>
  );
}
