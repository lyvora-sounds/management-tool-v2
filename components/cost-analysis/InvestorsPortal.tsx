"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { CostAnalysis } from "./CostAnalysis";
import { InvestorsInfraProvider } from "./InvestorsInfraContext";
import { PnlSimulator } from "./PnlSimulator";

export type InvestorsTab = "cost" | "pnl";

export function InvestorsPortal() {
  const t = useTranslations("investorsPortal");
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const activeTab: InvestorsTab =
    searchParams.get("tab") === "pnl" ? "pnl" : "cost";

  const selectTab = (tab: InvestorsTab) => {
    const next = new URLSearchParams(searchParams.toString());
    if (tab === "cost") {
      next.delete("tab");
    } else {
      next.set("tab", tab);
    }
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };

  return (
    <InvestorsInfraProvider>
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <div className="mb-5 flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-0.5">
            <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              {t("eyebrow")}
            </div>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              {t("title")}
            </h1>
            <p className="max-w-2xl text-sm text-muted-foreground">
              {t("subtitle")}
            </p>
          </div>

          <div
            role="tablist"
            aria-label={t("tabsAriaLabel")}
            className="inline-flex w-fit items-center gap-1 rounded-full border border-border bg-card p-1"
          >
            <button
              type="button"
              role="tab"
              id="investors-tab-cost"
              aria-controls="investors-panel-cost"
              aria-selected={activeTab === "cost"}
              tabIndex={activeTab === "cost" ? 0 : -1}
              onClick={() => selectTab("cost")}
              className={
                activeTab === "cost"
                  ? "rounded-full bg-foreground px-4 py-1.5 text-xs font-medium text-background transition"
                  : "rounded-full px-4 py-1.5 text-xs font-medium text-muted-foreground transition hover:text-foreground"
              }
            >
              {t("tabs.cost")}
            </button>
            <button
              type="button"
              role="tab"
              id="investors-tab-pnl"
              aria-controls="investors-panel-pnl"
              aria-selected={activeTab === "pnl"}
              tabIndex={activeTab === "pnl" ? 0 : -1}
              onClick={() => selectTab("pnl")}
              className={
                activeTab === "pnl"
                  ? "rounded-full bg-foreground px-4 py-1.5 text-xs font-medium text-background transition"
                  : "rounded-full px-4 py-1.5 text-xs font-medium text-muted-foreground transition hover:text-foreground"
              }
            >
              {t("tabs.pnl")}
            </button>
          </div>
        </div>

        {/* Keep both panels mounted so infra and P&L inputs survive tab switches. */}
        <div
          id="investors-panel-cost"
          role="tabpanel"
          aria-labelledby="investors-tab-cost"
          hidden={activeTab !== "cost"}
        >
          <CostAnalysis />
        </div>
        <div
          id="investors-panel-pnl"
          role="tabpanel"
          aria-labelledby="investors-tab-pnl"
          hidden={activeTab !== "pnl"}
        >
          <PnlSimulator />
        </div>
      </div>
    </InvestorsInfraProvider>
  );
}
