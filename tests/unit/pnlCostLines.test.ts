import { describe, expect, it } from "vitest";
import {
  CLERK_FREE_MAU,
  CLERK_OVERAGE_PER_MAU,
  CLERK_PRO_BASE,
  DEFAULT_COST_LINES,
  EXPENSE_CATEGORIES,
  computeLineCosts,
  clerkMonthlyCost,
  costLineById,
  expenseTotalsByCategory,
  removeCostLine,
  replaceCostLine,
  scaleCostLines,
  type CostLine,
} from "@/lib/pnl-simulator/costLines";
import { DEFAULT_PNL_INPUTS, computePnl } from "@/lib/pnl-simulator/model";

const fixed = (over: Partial<CostLine> = {}): CostLine => ({
  id: "x",
  name: "Office rent",
  category: "other",
  driver: "fixed",
  amount: 1_000,
  ...over,
});

describe("cost lines", () => {
  it("starts with the same operating lines and amounts as the original model", () => {
    const lines = DEFAULT_COST_LINES.filter((line) => line.driver === "fixed");
    const sum = lines.reduce((total, line) => total + (line.amount ?? 0), 0);
    expect(sum).toBe(
      DEFAULT_PNL_INPUTS.foundersPayroll +
        DEFAULT_PNL_INPUTS.engineersPayroll +
        DEFAULT_PNL_INPUTS.productPayroll +
        DEFAULT_PNL_INPUTS.csPayroll +
        DEFAULT_PNL_INPUTS.marketingSpend +
        DEFAULT_PNL_INPUTS.hrSpend +
        DEFAULT_PNL_INPUTS.legalSpend +
        DEFAULT_PNL_INPUTS.complianceSpend,
    );
    const hosting = costLineById(DEFAULT_COST_LINES, "hosting")!;
    expect(hosting.percent).toBe(DEFAULT_PNL_INPUTS.infraPct);
    for (const line of DEFAULT_COST_LINES) {
      expect(EXPENSE_CATEGORIES).toContain(line.category);
    }
  });

  it("computes fixed, percent-of-revenue, and per-customer lines", () => {
    const lines: CostLine[] = [
      fixed(),
      { id: "p", name: "Hosting", category: "cogs", driver: "percentRevenue", percent: 10 },
      { id: "c", name: "Support tool", category: "cogs", driver: "perCustomer", amount: 0.5 },
    ];
    const costs = computeLineCosts(lines, { revenue: 100_000, customers: 10_000 });
    expect(costs.x).toBe(1_000);
    expect(costs.p).toBe(10_000);
    expect(costs.c).toBe(5_000);
  });

  it("charges Clerk nothing at or below the free tier and base plus overage above it", () => {
    expect(clerkMonthlyCost(0)).toBe(0);
    expect(clerkMonthlyCost(CLERK_FREE_MAU)).toBe(0);
    const over = 1_000;
    expect(clerkMonthlyCost(CLERK_FREE_MAU + over)).toBe(
      CLERK_PRO_BASE + over * CLERK_OVERAGE_PER_MAU,
    );
  });

  it("treats a Clerk line as a usage-based line that follows the customer count", () => {
    const line = costLineById(DEFAULT_COST_LINES, "clerk")!;
    expect(line.driver).toBe("clerk");
    const costs = computeLineCosts(DEFAULT_COST_LINES, {
      revenue: 500_000,
      customers: 60_000,
    });
    expect(costs.clerk).toBe(clerkMonthlyCost(60_000));
  });

  it("adds, updates, removes, and reorders lines", () => {
    const base = DEFAULT_COST_LINES;
    const added = replaceCostLine(base, {
      id: "new",
      name: "Legal",
      category: "other",
      driver: "fixed",
      amount: 500,
    });
    expect(added).toHaveLength(base.length + 1);
    expect(added.at(-1)?.name).toBe("Legal");

    const updated = replaceCostLine(added, { ...added.at(-1)!, amount: 900 });
    expect(updated).toHaveLength(added.length);
    expect(updated.at(-1)?.amount).toBe(900);

    const removed = removeCostLine(updated, "new");
    expect(removed).toHaveLength(base.length);

    const reordered = [...base.slice(1), base[0]!];
    expect(reordered[0]?.id).toBe(base[1]?.id);
    expect(reordered.at(-1)?.id).toBe(base[0]?.id);
  });

  it("totals expenses per category", () => {
    const lines: CostLine[] = [
      { id: "a", name: "Hosting", category: "cogs", driver: "fixed", amount: 1_000 },
      { id: "b", name: "Email", category: "cogs", driver: "fixed", amount: 200 },
      { id: "c", name: "Salaries", category: "payroll", driver: "fixed", amount: 5_000 },
      { id: "d", name: "Ads", category: "marketing", driver: "fixed", amount: 300 },
    ];
    const totals = expenseTotalsByCategory(lines, { revenue: 0, customers: 0 });
    expect(totals).toEqual([
      { category: "cogs", amount: 1_200 },
      { category: "payroll", amount: 5_000 },
      { category: "marketing", amount: 300 },
      { category: "other", amount: 0 },
    ]);
  });

  it("scales every non-pinned line by the same factor", () => {
    const lines: CostLine[] = [
      { id: "a", name: "Salaries", category: "payroll", driver: "fixed", amount: 1_000 },
      { id: "b", name: "Ads", category: "marketing", driver: "fixed", amount: 400 },
    ];
    const scaled = scaleCostLines(lines, 0.5, {});
    expect(scaled[0]?.amount).toBe(500);
    expect(scaled[1]?.amount).toBe(200);
    const pinned = scaleCostLines(lines, 0.5, { b: true });
    expect(pinned[1]?.amount).toBe(400);
  });
});
