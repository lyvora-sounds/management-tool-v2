import {
  DEFAULT_COST_LINES,
  EXPENSE_CATEGORIES,
  clerkMonthlyCost,
  costOfLine,
  expenseTotalsByCategory,
  scaleCostLines,
  type CostLine,
  type ExpenseCategory,
} from "./costLines";

export interface PnlInputs {
  customers: number;
  arpu: number;
  infraPct: number;
  foundersPayroll: number;
  engineersPayroll: number;
  productPayroll: number;
  csPayroll: number;
  marketingSpend: number;
  /** People-ops / HR tooling and contractors (near $0 while the company is tiny). */
  hrSpend: number;
  /** Counsel, filings, contracts — modest in UAE for a small entity. */
  legalSpend: number;
  /** Compliance tooling and audits (SOC 2 / ISO grow later). */
  complianceSpend: number;
  /**
   * Corporate income tax rate applied to taxable profit.
   * UAE federal CT is typically 9% above the free allowance.
   */
  incomeTaxPct: number;
  /**
   * Annual pretax profit that stays tax-free (USD).
   * Defaults near AED 375,000 (~$102k) for UAE corporate tax.
   */
  incomeTaxFreeAnnual: number;
  paymentFeesEnabled: boolean;
  /** When set, costs come from these lines instead of the fixed fields above. */
  costLines?: CostLine[];
}

/** Approx USD for AED 375,000 UAE corporate-tax free allowance. */
export const UAE_CT_FREE_ANNUAL_USD = 102_000;
/** Standard UAE corporate tax rate above the free allowance. */
export const UAE_CT_RATE_PCT = 9;

export type AutoAdjustableField =
  | "infraPct"
  | "foundersPayroll"
  | "engineersPayroll"
  | "productPayroll"
  | "csPayroll"
  | "marketingSpend"
  | "hrSpend"
  | "legalSpend"
  | "complianceSpend";

export const AUTO_ADJUSTABLE_FIELDS: readonly AutoAdjustableField[] = [
  "infraPct",
  "foundersPayroll",
  "engineersPayroll",
  "productPayroll",
  "csPayroll",
  "marketingSpend",
  "hrSpend",
  "legalSpend",
  "complianceSpend",
];

export interface InputFieldSpec {
  key: Exclude<keyof PnlInputs, "paymentFeesEnabled" | "costLines">;
  min: number;
  /** Only set where a higher value has no meaning, such as a percentage. */
  max?: number;
  step: number;
}

export const PNL_INPUT_SPECS: Record<
  Exclude<keyof PnlInputs, "paymentFeesEnabled" | "costLines">,
  InputFieldSpec
> = {
  customers: { key: "customers", min: 0, step: 500 },
  arpu: { key: "arpu", min: 0, step: 0.5 },
  infraPct: { key: "infraPct", min: 0, max: 100, step: 1 },
  foundersPayroll: { key: "foundersPayroll", min: 0, step: 1_000 },
  engineersPayroll: {
    key: "engineersPayroll",
    min: 0,
    step: 1_000,
  },
  productPayroll: { key: "productPayroll", min: 0, step: 500 },
  csPayroll: { key: "csPayroll", min: 0, step: 500 },
  marketingSpend: { key: "marketingSpend", min: 0, step: 1_000 },
  hrSpend: { key: "hrSpend", min: 0, step: 250 },
  legalSpend: { key: "legalSpend", min: 0, step: 100 },
  complianceSpend: { key: "complianceSpend", min: 0, step: 100 },
  incomeTaxPct: { key: "incomeTaxPct", min: 0, max: 100, step: 0.5 },
  incomeTaxFreeAnnual: { key: "incomeTaxFreeAnnual", min: 0, step: 1_000 },
};

export const DEFAULT_PNL_INPUTS: PnlInputs = {
  customers: 50_000,
  arpu: 5,
  infraPct: 10,
  foundersPayroll: 30_000,
  engineersPayroll: 30_000,
  productPayroll: 6_000,
  csPayroll: 8_000,
  marketingSpend: 20_000,
  hrSpend: 3_000,
  legalSpend: 1_500,
  complianceSpend: 1_200,
  incomeTaxPct: UAE_CT_RATE_PCT,
  incomeTaxFreeAnnual: UAE_CT_FREE_ANNUAL_USD,
  paymentFeesEnabled: false,
};

export type PnlPresetId =
  | "1m-scale"
  | "100k-scale"
  | "50k-full"
  | "10k-modest"
  | "5k-modest"
  | "2k-modest";

export interface PnlPreset {
  id: PnlPresetId;
  label: string;
  inputs: Omit<PnlInputs, "paymentFeesEnabled">;
}

const TAX_DEFAULTS = {
  incomeTaxPct: UAE_CT_RATE_PCT,
  incomeTaxFreeAnnual: UAE_CT_FREE_ANNUAL_USD,
} as const;

export const PNL_PRESETS: readonly PnlPreset[] = [
  {
    id: "1m-scale",
    label: "1M customers",
    inputs: {
      customers: 1_000_000,
      arpu: 5,
      infraPct: 11,
      foundersPayroll: 55_000,
      engineersPayroll: 180_000,
      productPayroll: 28_000,
      csPayroll: 90_000,
      marketingSpend: 180_000,
      hrSpend: 25_000,
      legalSpend: 12_000,
      complianceSpend: 10_000,
      ...TAX_DEFAULTS,
    },
  },
  {
    id: "100k-scale",
    label: "100k customers",
    inputs: {
      customers: 100_000,
      arpu: 5,
      infraPct: 11,
      foundersPayroll: 42_000,
      engineersPayroll: 48_000,
      productPayroll: 12_000,
      csPayroll: 16_000,
      marketingSpend: 40_000,
      hrSpend: 6_000,
      legalSpend: 3_000,
      complianceSpend: 2_500,
      ...TAX_DEFAULTS,
    },
  },
  {
    id: "50k-full",
    label: "50k Full",
    inputs: {
      customers: 50_000,
      arpu: 5,
      infraPct: 10,
      foundersPayroll: 30_000,
      engineersPayroll: 30_000,
      productPayroll: 6_000,
      csPayroll: 8_000,
      marketingSpend: 20_000,
      hrSpend: 3_000,
      legalSpend: 1_500,
      complianceSpend: 1_200,
      ...TAX_DEFAULTS,
    },
  },
  {
    id: "10k-modest",
    label: "10k Modest",
    inputs: {
      customers: 10_000,
      arpu: 5,
      infraPct: 9,
      foundersPayroll: 15_000,
      engineersPayroll: 12_000,
      productPayroll: 3_000,
      csPayroll: 4_000,
      marketingSpend: 6_000,
      hrSpend: 500,
      legalSpend: 600,
      complianceSpend: 400,
      ...TAX_DEFAULTS,
    },
  },
  {
    id: "5k-modest",
    label: "5k Modest",
    inputs: {
      customers: 5_000,
      arpu: 5,
      infraPct: 8,
      foundersPayroll: 9_000,
      engineersPayroll: 6_000,
      productPayroll: 0,
      csPayroll: 2_000,
      marketingSpend: 3_000,
      hrSpend: 0,
      legalSpend: 400,
      complianceSpend: 200,
      ...TAX_DEFAULTS,
    },
  },
  {
    id: "2k-modest",
    label: "2k Modest",
    inputs: {
      customers: 2_000,
      arpu: 5,
      infraPct: 7,
      foundersPayroll: 3_000,
      engineersPayroll: 4_000,
      productPayroll: 0,
      csPayroll: 0,
      marketingSpend: 1_000,
      hrSpend: 0,
      legalSpend: 300,
      complianceSpend: 100,
      ...TAX_DEFAULTS,
    },
  },
];

interface ScaleAnchor {
  customers: number;
  infraPct: number;
  foundersPayroll: number;
  engineersPayroll: number;
  productPayroll: number;
  csPayroll: number;
  marketingSpend: number;
  hrSpend: number;
  legalSpend: number;
  complianceSpend: number;
}

/**
 * Calibration curve for a self-serve B2C workspace tool.
 *
 * Customer support assumes ~1 nearshore CS FTE (~$4k loaded / mo) can cover
 * about 12–15k paying customers once the product is past early stage. Founders
 * still cover the first couple thousand. That is leaner than high-touch SaaS,
 * but denser than the previous curve which understated support at scale.
 *
 * Legal stays a light UAE-entity burden early (filings, contracts). HR stays
 * near zero until headcount needs people-ops. Compliance ramps with audits.
 */
const B2C_SCALE_ANCHORS: readonly ScaleAnchor[] = [
  {
    customers: 0,
    infraPct: 6,
    foundersPayroll: 0,
    engineersPayroll: 4_000,
    productPayroll: 0,
    csPayroll: 0,
    marketingSpend: 500,
    hrSpend: 0,
    legalSpend: 200,
    complianceSpend: 0,
  },
  {
    customers: 2_000,
    infraPct: 7,
    foundersPayroll: 3_000,
    engineersPayroll: 4_000,
    productPayroll: 0,
    csPayroll: 0,
    marketingSpend: 1_000,
    hrSpend: 0,
    legalSpend: 300,
    complianceSpend: 100,
  },
  {
    customers: 5_000,
    infraPct: 8,
    foundersPayroll: 9_000,
    engineersPayroll: 6_000,
    productPayroll: 0,
    csPayroll: 2_000,
    marketingSpend: 3_000,
    hrSpend: 0,
    legalSpend: 400,
    complianceSpend: 200,
  },
  {
    customers: 10_000,
    infraPct: 9,
    foundersPayroll: 15_000,
    engineersPayroll: 12_000,
    productPayroll: 3_000,
    csPayroll: 4_000,
    marketingSpend: 6_000,
    hrSpend: 500,
    legalSpend: 600,
    complianceSpend: 400,
  },
  {
    customers: 25_000,
    infraPct: 10,
    foundersPayroll: 24_000,
    engineersPayroll: 20_000,
    productPayroll: 5_000,
    csPayroll: 6_000,
    marketingSpend: 12_000,
    hrSpend: 1_500,
    legalSpend: 1_000,
    complianceSpend: 800,
  },
  {
    customers: 50_000,
    infraPct: 10,
    foundersPayroll: 30_000,
    engineersPayroll: 30_000,
    productPayroll: 6_000,
    csPayroll: 8_000,
    marketingSpend: 20_000,
    hrSpend: 3_000,
    legalSpend: 1_500,
    complianceSpend: 1_200,
  },
  {
    customers: 100_000,
    infraPct: 11,
    foundersPayroll: 42_000,
    engineersPayroll: 48_000,
    productPayroll: 12_000,
    csPayroll: 16_000,
    marketingSpend: 40_000,
    hrSpend: 6_000,
    legalSpend: 3_000,
    complianceSpend: 2_500,
  },
  {
    customers: 1_000_000,
    infraPct: 11,
    foundersPayroll: 55_000,
    engineersPayroll: 180_000,
    productPayroll: 28_000,
    csPayroll: 90_000,
    marketingSpend: 180_000,
    hrSpend: 25_000,
    legalSpend: 12_000,
    complianceSpend: 10_000,
  },
];

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function snapToSpec(
  key: Exclude<keyof PnlInputs, "paymentFeesEnabled" | "costLines">,
  value: number,
): number {
  const spec = PNL_INPUT_SPECS[key];
  const clamped = spec.max === undefined ? Math.max(spec.min, value) : clamp(value, spec.min, spec.max);
  const steps = Math.round((clamped - spec.min) / spec.step);
  const snapped = spec.min + steps * spec.step;
  return Number(
    (spec.max === undefined ? Math.max(spec.min, snapped) : clamp(snapped, spec.min, spec.max)).toFixed(2),
  );
}

/** Highest customer count the scaling curve is calibrated to. */
const SCALE_CURVE_TOP = B2C_SCALE_ANCHORS[B2C_SCALE_ANCHORS.length - 1]!.customers;

function interpolateAnchor(
  customers: number,
  field: AutoAdjustableField,
): number {
  const clamped = Math.max(0, customers);
  for (let i = 0; i < B2C_SCALE_ANCHORS.length - 1; i++) {
    const low = B2C_SCALE_ANCHORS[i]!;
    const high = B2C_SCALE_ANCHORS[i + 1]!;
    if (clamped <= high.customers) {
      const span = high.customers - low.customers || 1;
      const t = (clamped - low.customers) / span;
      return low[field] + (high[field] - low[field]) * t;
    }
  }
  // Past the last anchor, keep growing on the same slope instead of flattening,
  // so a very large customer count is not modelled as free to run.
  const secondLast = B2C_SCALE_ANCHORS[B2C_SCALE_ANCHORS.length - 2]!;
  const last = B2C_SCALE_ANCHORS[B2C_SCALE_ANCHORS.length - 1]!;
  const lastSpan = last.customers - secondLast.customers || 1;
  const slope = (last[field] - secondLast[field]) / lastSpan;
  return last[field] + (clamped - SCALE_CURVE_TOP) * slope;
}

export function autoAdjustForScale(
  customers: number,
  arpu: number,
  pinned: Partial<Record<AutoAdjustableField, boolean>>,
  current: PnlInputs,
): PnlInputs {
  const custSpec = PNL_INPUT_SPECS.customers;
  const arpuSpec = PNL_INPUT_SPECS.arpu;
  const safeCustomers = Math.round(Math.max(custSpec.min, customers));
  const safeArpu = Number(Math.max(arpuSpec.min, arpu).toFixed(2));
  const arpuFactor = safeArpu / 5;
  const teamIncomeMultiplier =
    safeCustomers === 0 ? 1 : clamp(Math.pow(arpuFactor, 0.25), 0.8, 1.25);
  const infraArpuMultiplier = clamp(Math.pow(5 / safeArpu, 0.25), 0.7, 1.3);

  const recommended: Record<AutoAdjustableField, number> = {
    infraPct: snapToSpec(
      "infraPct",
      interpolateAnchor(safeCustomers, "infraPct") * infraArpuMultiplier,
    ),
    foundersPayroll: snapToSpec(
      "foundersPayroll",
      interpolateAnchor(safeCustomers, "foundersPayroll") * teamIncomeMultiplier,
    ),
    engineersPayroll: snapToSpec(
      "engineersPayroll",
      interpolateAnchor(safeCustomers, "engineersPayroll") * teamIncomeMultiplier,
    ),
    productPayroll: snapToSpec(
      "productPayroll",
      interpolateAnchor(safeCustomers, "productPayroll") * teamIncomeMultiplier,
    ),
    csPayroll: snapToSpec(
      "csPayroll",
      interpolateAnchor(safeCustomers, "csPayroll") * teamIncomeMultiplier,
    ),
    marketingSpend: snapToSpec(
      "marketingSpend",
      interpolateAnchor(safeCustomers, "marketingSpend") * teamIncomeMultiplier,
    ),
    hrSpend: snapToSpec(
      "hrSpend",
      interpolateAnchor(safeCustomers, "hrSpend") * teamIncomeMultiplier,
    ),
    legalSpend: snapToSpec(
      "legalSpend",
      interpolateAnchor(safeCustomers, "legalSpend") * teamIncomeMultiplier,
    ),
    complianceSpend: snapToSpec(
      "complianceSpend",
      interpolateAnchor(safeCustomers, "complianceSpend") * teamIncomeMultiplier,
    ),
  };

  return {
    ...current,
    customers: safeCustomers,
    arpu: safeArpu,
    infraPct: pinned.infraPct ? current.infraPct : recommended.infraPct,
    foundersPayroll: pinned.foundersPayroll
      ? current.foundersPayroll
      : recommended.foundersPayroll,
    engineersPayroll: pinned.engineersPayroll
      ? current.engineersPayroll
      : recommended.engineersPayroll,
    productPayroll: pinned.productPayroll
      ? current.productPayroll
      : recommended.productPayroll,
    csPayroll: pinned.csPayroll ? current.csPayroll : recommended.csPayroll,
    marketingSpend: pinned.marketingSpend
      ? current.marketingSpend
      : recommended.marketingSpend,
    hrSpend: pinned.hrSpend ? current.hrSpend : recommended.hrSpend,
    legalSpend: pinned.legalSpend ? current.legalSpend : recommended.legalSpend,
    complianceSpend: pinned.complianceSpend
      ? current.complianceSpend
      : recommended.complianceSpend,
  };
}

/**
 * Monthly corporate income tax from annual pretax profit, free annual allowance,
 * and a flat rate (UAE-style: 0% under the allowance, then `ratePct`).
 */
export function computeIncomeTaxMonthly(
  pretaxMonthly: number,
  ratePct: number,
  freeAnnualUsd: number,
): number {
  if (ratePct <= 0 || pretaxMonthly <= 0) return 0;
  const annualPretax = pretaxMonthly * 12;
  const taxable = Math.max(0, annualPretax - Math.max(0, freeAnnualUsd));
  return (taxable * (ratePct / 100)) / 12;
}

export interface PnlMetrics {
  revenue: number;
  infrastructure: number;
  paymentFees: number;
  grossProfit: number;
  totalPayroll: number;
  totalOpEx: number;
  /** Operating costs only (no income tax). */
  totalCosts: number;
  /** Profit after operating costs, before income tax. */
  pretaxProfit: number;
  /** Monthly income tax estimate. */
  incomeTax: number;
  /** Profit after income tax. */
  netProfit: number;
  netMarginPct: number;
  annualizedNet: number;
  contributionMarginPerCustomer: number;
  breakEvenCustomers: number | null;
  /** Clerk's monthly charge when the scenario has a Clerk line; otherwise 0. */
  clerk: number;
  /** Every cost line except the hosting line, including Clerk. */
  otherCosts: number;
  /** Monthly cost per line id when cost lines are in use. */
  lineCosts: Record<string, number>;
  /** Monthly spend per expense category. */
  byCategory: Record<ExpenseCategory, number>;
}
/** Monthly cost of every line with this driver. */
function sumDriver(
  lines: CostLine[],
  driver: CostLine["driver"],
  lineCosts: Record<string, number>,
): number {
  return lines
    .filter((line) => line.driver === driver)
    .reduce((total, line) => total + (lineCosts[line.id] ?? 0), 0);
}

/** Monthly cost of every line in this category. */
function sumCategory(
  lines: CostLine[],
  category: ExpenseCategory,
  lineCosts: Record<string, number>,
): number {
  return lines
    .filter((line) => line.category === category)
    .reduce((total, line) => total + (lineCosts[line.id] ?? 0), 0);
}

export function computePnl(inputs: PnlInputs): PnlMetrics {
  const revenue = inputs.customers * inputs.arpu;
  const paymentFees = inputs.paymentFeesEnabled
    ? revenue * 0.029 + inputs.customers * 0.3
    : 0;
  const lineContext = { revenue, customers: inputs.customers };
  const lines = inputs.costLines;

  let infrastructure: number;
  let totalPayroll: number;
  let totalOpEx: number;
  let clerk = 0;
  let lineCosts: Record<string, number> = {};
  let byCategory: Record<ExpenseCategory, number> = {
    cogs: 0,
    payroll: 0,
    marketing: 0,
    other: 0,
  };

  if (lines) {
    lineCosts = Object.fromEntries(
      lines.map((line) => [line.id, costOfLine(line, lineContext)]),
    );
    clerk = sumDriver(lines, "clerk", lineCosts);
    // Cost of revenue: hosting (percent of revenue) and anything filed under COGS.
    // Clerk sits here too because it is usage-based, like payment fees.
    byCategory = {
      cogs: sumCategory(lines, "cogs", lineCosts),
      payroll: sumCategory(lines, "payroll", lineCosts),
      marketing: sumCategory(lines, "marketing", lineCosts),
      other: sumCategory(lines, "other", lineCosts),
    };
    infrastructure = Math.round((byCategory.cogs - clerk) * 100) / 100;
    totalPayroll = byCategory.payroll;
    totalOpEx = totalPayroll + byCategory.marketing + byCategory.other;
  } else {
    infrastructure = revenue * (inputs.infraPct / 100);
    totalPayroll =
      inputs.foundersPayroll +
      inputs.engineersPayroll +
      inputs.productPayroll +
      inputs.csPayroll;
    const opsSpend =
      inputs.hrSpend + inputs.legalSpend + inputs.complianceSpend;
    totalOpEx = totalPayroll + inputs.marketingSpend + opsSpend;
    byCategory = {
      cogs: infrastructure,
      payroll: totalPayroll,
      marketing: inputs.marketingSpend,
      other: opsSpend,
    };
  }

  const grossProfit = revenue - infrastructure - paymentFees;
  const totalCosts = infrastructure + paymentFees + totalOpEx + clerk;
  const pretaxProfit = revenue - totalCosts;
  const incomeTax = computeIncomeTaxMonthly(
    pretaxProfit,
    inputs.incomeTaxPct,
    inputs.incomeTaxFreeAnnual,
  );
  const netProfit = pretaxProfit - incomeTax;
  const netMarginPct = revenue > 0 ? (netProfit / revenue) * 100 : 0;
  const annualizedNet = netProfit * 12;
  const revenueBasedPct = lines
    ? (infrastructure / Math.max(revenue, 1)) * 100
    : inputs.infraPct;
  const contributionMarginPerCustomer =
    inputs.arpu * (1 - revenueBasedPct / 100) -
    (inputs.paymentFeesEnabled ? inputs.arpu * 0.029 + 0.3 : 0);
  const breakEvenCustomers =
    contributionMarginPerCustomer > 0
      ? (totalOpEx + clerk) / contributionMarginPerCustomer
      : null;

  return {
    revenue,
    infrastructure,
    paymentFees,
    grossProfit,
    totalPayroll,
    totalOpEx,
    totalCosts,
    pretaxProfit,
    incomeTax,
    netProfit,
    netMarginPct,
    annualizedNet,
    contributionMarginPerCustomer,
    breakEvenCustomers,
    clerk,
    otherCosts: totalCosts - infrastructure - paymentFees - clerk,
    lineCosts,
    byCategory,
  };
}

export const COMPARISON_CUSTOMER_TIERS = [
  1_000_000,
  100_000,
  50_000,
  10_000,
  5_000,
  2_000,
] as const;

function formatTierLabel(customers: number): string {
  if (customers >= 1_000_000) {
    const millions = customers / 1_000_000;
    return Number.isInteger(millions) ? `${millions}M` : `${millions}M`;
  }
  if (customers >= 1_000) return `${customers / 1_000}k`;
  return String(customers);
}

export type TierComparisonMode = "fixed" | "auto";

/** Where a tier's money goes each month. Sums to `totalCosts`. */
export interface TierCostBreakdown {
  hosting: number;
  paymentFees: number;
  clerk: number;
  payroll: number;
  marketing: number;
  other: number;
}

export interface TierComparisonPoint {
  customers: number;
  label: string;
  revenue: number;
  variableCosts: number;
  opEx: number;
  totalCosts: number;
  netProfit: number;
  netMarginPct: number;
  breakdown: TierCostBreakdown;
  inputs: PnlInputs;
}

export function tierComparison(
  baseInputs: PnlInputs,
  mode: TierComparisonMode = "fixed",
): TierComparisonPoint[] {
  return COMPARISON_CUSTOMER_TIERS.map((tierCustomers) => {
    const scenarioInputs =
      mode === "auto"
        ? autoAdjustForScale(tierCustomers, baseInputs.arpu, {}, baseInputs)
        : { ...baseInputs, customers: tierCustomers };
    const metrics = computePnl(scenarioInputs);
    return {
      customers: tierCustomers,
      label: formatTierLabel(tierCustomers),
      revenue: metrics.revenue,
      variableCosts: metrics.infrastructure + metrics.paymentFees + metrics.clerk,
      opEx: metrics.totalOpEx,
      totalCosts: metrics.totalCosts,
      netProfit: metrics.netProfit,
      netMarginPct: metrics.netMarginPct,
      breakdown: {
        hosting: metrics.infrastructure,
        paymentFees: metrics.paymentFees,
        clerk: metrics.clerk,
        payroll: metrics.totalPayroll,
        marketing: metrics.byCategory.marketing,
        other: metrics.byCategory.other,
      },
      inputs: scenarioInputs,
    };
  });
}

const CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  cogs: "Cost of revenue",
  payroll: "Payroll",
  marketing: "Marketing",
  other: "Other",
};

export function pnlToCsv(inputs: PnlInputs, metrics: PnlMetrics): string {
  const pct = (monthly: number) =>
    metrics.revenue > 0 ? `${((monthly / metrics.revenue) * 100).toFixed(1)}%` : "0.0%";
  const money = (monthly: number) => monthly.toFixed(2);

  // Cost rows: one per cost line grouped by category when the scenario has lines,
  // otherwise the fixed payroll and marketing fields.
  const costRows: Array<[string, number]> = [];
  if (inputs.costLines) {
    for (const category of EXPENSE_CATEGORIES) {
      const categoryLines = inputs.costLines.filter((line) => line.category === category);
      if (categoryLines.length === 0) continue;
      costRows.push([`Category: ${CATEGORY_LABELS[category]}`, -metrics.byCategory[category]]);
      for (const line of categoryLines) {
        costRows.push([`  ${line.name}`, -(metrics.lineCosts[line.id] ?? 0)]);
      }
    }
  } else {
    costRows.push(
      ["Founders Payroll (3 founders)", -inputs.foundersPayroll],
      ["Engineers Payroll", -inputs.engineersPayroll],
      ["Product Payroll", -inputs.productPayroll],
      ["Customer Service Payroll", -inputs.csPayroll],
      ["Total Payroll", -metrics.totalPayroll],
      ["Marketing Spend", -inputs.marketingSpend],
      ["HR", -inputs.hrSpend],
      ["Legal", -inputs.legalSpend],
      ["Compliance", -inputs.complianceSpend],
    );
  }

  const rows: Array<[string, number]> = [
    ["Revenue", metrics.revenue],
    ["Cost of Revenue (hosting)", -metrics.infrastructure],
    ["Payment Processing Fees", -metrics.paymentFees],
    ...(metrics.clerk > 0
      ? ([["Clerk (authentication)", -metrics.clerk]] as Array<[string, number]>)
      : []),
    ["Gross Profit", metrics.grossProfit],
    ...costRows,
    ["Total OpEx", -metrics.totalOpEx],
    ["Total Operating Costs", -metrics.totalCosts],
    ["Pretax Profit / (Loss)", metrics.pretaxProfit],
    [
      `Income Tax (${inputs.incomeTaxPct}% above $${inputs.incomeTaxFreeAnnual.toLocaleString("en-US")}/yr free)`,
      -metrics.incomeTax,
    ],
    ["Net Profit / (Loss)", metrics.netProfit],
  ];

  const lines = [
    "Line Item,Monthly (USD),Annualized (USD),% of Revenue",
    ...rows.map(([label, monthly]) => {
      const escaped = `"${label.replaceAll('"', '""')}"`;
      return `${escaped},${money(monthly)},${money(monthly * 12)},${pct(monthly)}`;
    }),
    `"Active Customers",${inputs.customers},${inputs.customers},""`,
    `"ARPU (USD)",${inputs.arpu.toFixed(2)},${inputs.arpu.toFixed(2)},""`,
    `"Net Margin %",${metrics.netMarginPct.toFixed(1)}%,${metrics.netMarginPct.toFixed(1)}%,""`,
    `"Break-Even Customers",${metrics.breakEvenCustomers === null ? "N/A" : Math.ceil(metrics.breakEvenCustomers)},${metrics.breakEvenCustomers === null ? "N/A" : Math.ceil(metrics.breakEvenCustomers)},""`,
  ];

  return lines.join("\n");
}
