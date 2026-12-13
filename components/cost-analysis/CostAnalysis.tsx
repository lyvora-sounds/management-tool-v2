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
  connectionSteps,
  defaultR2MbPerUser,
  r2PerUserBreakdown,
  round2,
  scalePoints,
  type ChartSet,
  type Mix,
  type R2Delivery,
} from "@/lib/cost-analysis/model";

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

function Sparkline({
  values,
  labels,
  caption,
}: {
  values: number[];
  labels: string[];
  caption: string;
}) {
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const span = Math.max(max - min, 1);
  const w = 640;
  const h = 160;
  const pts = values
    .map((v, i) => {
      const x = (i / Math.max(values.length - 1, 1)) * (w - 16) + 8;
      const y = h - 12 - ((v - min) / span) * (h - 28);
      return `${x},${y}`;
    })
    .join(" ");
  return (
    <figure className="w-full">
      <svg viewBox={`0 0 ${w} ${h}`} className="h-44 w-full text-foreground" role="img" aria-label={caption}>
        <polyline
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          points={pts}
        />
      </svg>
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>{labels[0]}</span>
        <span>{labels[Math.floor(labels.length / 2)]}</span>
        <span>{labels[labels.length - 1]}</span>
      </div>
      <figcaption className="mt-1 text-xs text-muted-foreground">{caption}</figcaption>
    </figure>
  );
}

function Bars({
  rows,
  caption,
  suffix = "",
  prefix = "$",
}: {
  rows: { label: string; value: number }[];
  caption: string;
  suffix?: string;
  prefix?: string;
}) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <figure className="space-y-2">
      {rows.map((row) => (
        <div key={row.label} className="grid grid-cols-[9rem_1fr_5rem] items-center gap-2 text-xs">
          <span className="truncate text-muted-foreground">{row.label}</span>
          <div className="h-2 rounded-full bg-muted">
            <div
              className="h-2 rounded-full bg-foreground"
              style={{ width: `${Math.max(2, (row.value / max) * 100)}%` }}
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

export function CostAnalysis() {
  const t = useTranslations("costAnalysis");
  const [mix, setMix] = useState<Mix>("balanced");
  const [setId, setSetId] = useState<ChartSet>("users");
  const [compounding, setCompounding] = useState(false);
  const [r2MbPerUser, setR2MbPerUser] = useState<number | null>(null);
  const [r2Delivery, setR2Delivery] = useState<R2Delivery>("proxied");

  const effectiveMbPerUser = r2MbPerUser ?? defaultR2MbPerUser(mix);
  const points = useMemo(
    () => scalePoints(mix, compounding, { r2MbPerUser, r2Delivery }),
    [mix, compounding, r2MbPerUser, r2Delivery],
  );
  const r2Rows = useMemo(
    () => r2PerUserBreakdown(effectiveMbPerUser, r2Delivery),
    [effectiveMbPerUser, r2Delivery],
  );
  const at50 = points.find((p) => p.mau === 50)!;
  const at1k = points.find((p) => p.mau === 1_000)!;
  const at10k = points.find((p) => p.mau === 10_000)!;
  const labels = points.map((p) => (p.mau >= 1000 ? `${p.mau / 1000}k` : String(p.mau)));
  const conn = connectionSteps();
  const fmtGb = (gb: number) => (gb >= 1_000 ? `${round2(gb / 1_000)} TB` : `${round2(gb)} GB`);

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
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-8 sm:px-6">
      <header className="space-y-2">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">{t("kicker")}</p>
        <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
        <p className="max-w-3xl text-sm text-muted-foreground">{t("intro")}</p>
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
          <div key={label} className="rounded-lg border border-border p-3">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-1 text-lg font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      {setId === "users" ? (
        <section className="space-y-4">
          <h2 className="text-lg font-semibold">{t("usersTitle")}</h2>
          <p className="text-sm text-muted-foreground">{t("usersBody")}</p>
          <Sparkline
            labels={labels}
            values={points.map((p) => p.kikiboard)}
            caption={t("usersCaptionOwned")}
          />
          <Sparkline
            labels={labels}
            values={points.map((p) => p.llm)}
            caption={t("usersCaptionLlm")}
          />
        </section>
      ) : null}

      {setId === "perUser" ? (
        <section className="space-y-4">
          <h2 className="text-lg font-semibold">{t("perUserTitle")}</h2>
          <p className="text-sm text-muted-foreground">{t("perUserBody")}</p>
          <Sparkline
            labels={labels}
            values={points.map((p) => p.kikiboard / p.mau)}
            caption={t("perUserCaptionOwned")}
          />
          <Sparkline
            labels={labels}
            values={points.map((p) => p.llm / p.mau)}
            caption={t("perUserCaptionLlm")}
          />
        </section>
      ) : null}

      {setId === "r2" ? (
        <section className="space-y-6">
          <h2 className="text-lg font-semibold">{t("r2Title")}</h2>
          <p className="text-sm text-muted-foreground">{t("r2Body", { mb: effectiveMbPerUser })}</p>
          <Bars
            rows={r2Rows.map((r) => ({
              label: `${r.mau >= 1000 ? `${r.mau / 1000}k` : r.mau} (${fmtGb(r.totalGb)})`,
              value: r.r2Usd,
            }))}
            caption={t("r2StorageCaption", { mb: effectiveMbPerUser })}
          />
          <Bars
            rows={r2Rows.map((r) => ({
              label: `${r.mau >= 1000 ? `${r.mau / 1000}k` : r.mau} (${fmtGb(r.totalGb)})`,
              value: r.egressUsd,
            }))}
            caption={t("r2EgressCaption")}
          />
          <Sparkline
            labels={labels}
            values={points.map((p) => round2(p.r2 + p.attachmentEgress))}
            caption={t("r2TotalCaption", { mb: effectiveMbPerUser })}
          />
          <p className="text-xs text-muted-foreground">
            {t("r2RateNote", {
              rate2026: R2_STORAGE.toFixed(3),
              rate2027: R2_STORAGE_2027.toFixed(4),
            })}
          </p>
        </section>
      ) : null}

      {setId === "volume" ? (
        <section className="space-y-6">
          <h2 className="text-lg font-semibold">{t("volumeTitle")}</h2>
          <p className="text-sm text-muted-foreground">{t("volumeBody")}</p>
          <Bars
            rows={conn.map((c) => ({
              label: `${c.connections}`,
              value: c.usd,
            }))}
            caption={t("volumeConnCaption")}
          />
          <Bars
            rows={[1, 10, 50, 100, 500, 1000].map((gb) => ({
              label: `${gb} GB`,
              value: gb * NEON_STORAGE,
            }))}
            caption={t("volumeNeonCaption")}
          />
          <Bars
            rows={[1, 10, 50, 100, 500, 1000].map((gb) => ({
              label: `${gb} GB`,
              value: gb * R2_STORAGE,
            }))}
            caption={t("volumeR2Caption")}
          />
          <Bars
            rows={[0.25, 0.5, 1, 2, 4, 8].map((cu) => ({
              label: `${cu} CU`,
              value: cu * 730 * NEON_CU_HOUR,
            }))}
            caption={t("volumeCuCaption")}
          />
          <p className="text-xs text-muted-foreground">
            {t("volumeAiNote", { perCall: LLM_PER_CALL.toFixed(3) })}
          </p>
        </section>
      ) : null}

      {setId === "shape" ? (
        <section className="space-y-4">
          <h2 className="text-lg font-semibold">{t("shapeTitle")}</h2>
          <p className="text-sm text-muted-foreground">{t("shapeBody")}</p>
          <Bars
            prefix=""
            suffix="×"
            rows={[
              { label: "Cloud Run", value: at10k.cloudRun / at50.cloudRun },
              { label: "Vercel", value: at10k.vercel / at50.vercel },
              {
                label: "Neon",
                value: at10k.neonCompute / Math.max(at50.neonCompute, 0.01),
              },
              { label: "R2", value: at10k.r2Gb / Math.max(at50.r2Gb, 0.001) },
              { label: "LLM", value: at10k.llm / Math.max(at50.llm, 0.01) },
            ]}
            caption={t("shapeCaption")}
          />
        </section>
      ) : null}

      <section className="space-y-2 border-t border-border pt-6 text-sm text-muted-foreground">
        <h2 className="text-base font-semibold text-foreground">{t("actionsTitle")}</h2>
        <p>{t("actionsExpensive")}</p>
        <p>{t("actionsCheap")}</p>
        <p>
          {t("capNote", {
            instance: round2(API_INSTANCE_USD),
            cap: round2(MAX_INSTANCES * API_INSTANCE_USD),
          })}
        </p>
        <p className="text-xs">{t("disclaimer")}</p>
      </section>
    </div>
  );
}
