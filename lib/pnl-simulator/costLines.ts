/**
 * Editable cost lines for the P&L simulator.
 *
 * A scenario is a list of lines instead of fixed named fields, so an investor can add,
 * rename, remove, reorder, and recategorize expenses. Three drivers cover the kinds of
 * cost a SaaS P&L has:
 *
 * - `fixed`: a dollar amount per month.
 * - `percentRevenue`: a share of monthly revenue (e.g. hosting at 10% of revenue).
 * - `perCustomer`: a dollar amount per active customer per month.
 *
 * `clerk` is a built-in usage-based line: it charges nothing inside Clerk's free tier and
 * base plus overage above it, following the customer count.
 */

export const EXPENSE_CATEGORIES = ["cogs", "payroll", "marketing", "other"] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export type CostDriver = "fixed" | "percentRevenue" | "perCustomer" | "clerk";

export const CLERK_FREE_MAU = 50_000;
export const CLERK_PRO_BASE = 25;
export const CLERK_OVERAGE_PER_MAU = 0.02;

export interface CostLine {
  /** Stable id; used as React key and to track pins. */
  id: string;
  name: string;
  category: ExpenseCategory;
  driver: CostDriver;
  /** Monthly dollars for `fixed`, dollars per customer for `perCustomer`. */
  amount?: number;
  /** Percent of monthly revenue (0-100). */
  percent?: number;
}

export interface LineCostContext {
  revenue: number;
  customers: number;
}

export function clerkMonthlyCost(customers: number): number {
  if (customers <= CLERK_FREE_MAU) return 0;
  return CLERK_PRO_BASE + (customers - CLERK_FREE_MAU) * CLERK_OVERAGE_PER_MAU;
}

/** Dollar cost of one line for the month. */
export function costOfLine(line: CostLine, ctx: LineCostContext): number {
  switch (line.driver) {
    case "fixed":
      return line.amount ?? 0;
    case "percentRevenue":
      return (ctx.revenue * (line.percent ?? 0)) / 100;
    case "perCustomer":
      return ctx.customers * (line.amount ?? 0);
    case "clerk":
      return clerkMonthlyCost(ctx.customers);
  }
}

/** Cost per line id for the month. */
export function computeLineCosts(
  lines: CostLine[],
  ctx: LineCostContext,
): Record<string, number> {
  const costs: Record<string, number> = {};
  for (const line of lines) {
    costs[line.id] = costOfLine(line, ctx);
  }
  return costs;
}

/** Sum of every line for the month. */
export function totalLineCosts(lines: CostLine[], ctx: LineCostContext): number {
  return lines.reduce((total, line) => total + costOfLine(line, ctx), 0);
}

/**
 * Lines with fixed amounts scaled by `factor`, leaving pinned and usage-based lines
 * untouched. Percent-of-revenue and per-customer lines already follow scale on their own.
 */
export function scaleCostLines(
  lines: CostLine[],
  factor: number,
  pinned: Record<string, boolean>,
): CostLine[] {
  return lines.map((line) =>
    line.driver === "fixed" && !pinned[line.id] && typeof line.amount === "number"
      ? { ...line, amount: Math.max(0, Math.round(line.amount * factor)) }
      : line,
  );
}

/** Add a line, or replace the line that has the same id. */
export function replaceCostLine(lines: CostLine[], line: CostLine): CostLine[] {
  const index = lines.findIndex((item) => item.id === line.id);
  return index === -1
    ? [...lines, line]
    : lines.map((item) => (item.id === line.id ? line : item));
}

/** `lines` with the line `id` removed. */
export function removeCostLine(lines: CostLine[], id: string): CostLine[] {
  return lines.filter((line) => line.id !== id);
}

/** The line with this id, if present. */
export function costLineById(lines: CostLine[], id: string): CostLine | undefined {
  return lines.find((line) => line.id === id);
}

/** One total per category, in `EXPENSE_CATEGORIES` order. */
export function expenseTotalsByCategory(
  lines: CostLine[],
  ctx: LineCostContext,
): Array<{ category: ExpenseCategory; amount: number }> {
  const totals = Object.fromEntries(
    EXPENSE_CATEGORIES.map((category) => [category, 0]),
  ) as Record<ExpenseCategory, number>;
  for (const line of lines) {
    totals[line.category] += costOfLine(line, ctx);
  }
  return EXPENSE_CATEGORIES.map((category) => ({ category, amount: totals[category] }));
}

/** The scenario the simulator opens with. Clerk is priced per monthly active user. */
export const DEFAULT_COST_LINES: CostLine[] = [
  {
    id: "hosting",
    name: "Cloud hosting",
    category: "cogs",
    driver: "percentRevenue",
    percent: 10,
  },
  {
    id: "founders",
    name: "Founders payroll",
    category: "payroll",
    driver: "fixed",
    amount: 30_000,
  },
  {
    id: "engineers",
    name: "Engineers payroll",
    category: "payroll",
    driver: "fixed",
    amount: 30_000,
  },
  {
    id: "product",
    name: "Product payroll",
    category: "payroll",
    driver: "fixed",
    amount: 6_000,
  },
  {
    id: "cs",
    name: "Customer service payroll",
    category: "payroll",
    driver: "fixed",
    amount: 8_000,
  },
  {
    id: "marketing",
    name: "Marketing spend",
    category: "marketing",
    driver: "fixed",
    amount: 20_000,
  },
  {
    id: "hr",
    name: "HR",
    category: "other",
    driver: "fixed",
    amount: 3_000,
  },
  {
    id: "legal",
    name: "Legal",
    category: "other",
    driver: "fixed",
    amount: 1_500,
  },
  {
    id: "compliance",
    name: "Compliance",
    category: "other",
    driver: "fixed",
    amount: 1_200,
  },
  {
    id: "clerk",
    name: "Clerk (authentication)",
    category: "cogs",
    driver: "clerk",
  },
];
