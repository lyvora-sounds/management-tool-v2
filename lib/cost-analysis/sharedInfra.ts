import {
  defaultR2MbPerUser,
  estimate,
  type Mix,
  type R2Delivery,
} from "@/lib/cost-analysis/model";

export type SharedInfraSettings = {
  mix: Mix;
  compounding: boolean;
  r2MbPerUser: number | null;
  r2Delivery: R2Delivery;
};

export const DEFAULT_SHARED_INFRA: SharedInfraSettings = {
  mix: "balanced",
  compounding: false,
  r2MbPerUser: null,
  r2Delivery: "proxied",
};

/**
 * Total monthly infrastructure dollars at a customer count, using the same
 * estimate the Infrastructure Cost tab shows (owned stack + LLM).
 */
export function estimateMonthlyInfraUsd(
  customers: number,
  settings: SharedInfraSettings,
): number {
  const effectiveMb =
    settings.r2MbPerUser ?? defaultR2MbPerUser(settings.mix);
  const point = estimate({
    mau: Math.max(0, customers),
    mix: settings.mix,
    compounding: settings.compounding,
    r2MbPerUser: effectiveMb,
    r2Delivery: settings.r2Delivery,
  });
  return Math.round((point.kikiboard + point.llm) * 100) / 100;
}

/**
 * Hosting % of revenue that reproduces `infraUsd` on the P&L.
 * Clamped to 0–100 because the field is a percentage of revenue.
 */
export function infraUsdToPct(infraUsd: number, revenue: number): number {
  if (revenue <= 0) return 0;
  const pct = (infraUsd / revenue) * 100;
  return Math.min(100, Math.max(0, Math.round(pct * 10) / 10));
}
