import { AlertCircle, CheckCircle2, Clock, LayoutDashboard } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import { DashboardStatsProps } from "./DashboardStats.types";

type Tone = "violet" | "danger" | "emerald" | "muted";

const CHIP: Record<Tone, string> = {
  violet: "border-violet-400/25 bg-violet-500/10 text-violet-700 dark:text-violet-300",
  danger: "border-destructive/25 bg-destructive/10 text-destructive",
  emerald: "border-emerald-400/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  muted: "border-foreground/10 bg-foreground/5 text-muted-foreground",
};

function Figure({ label, value, tone, icon }: { label: string; value: number; tone: Tone; icon: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-4 rounded-2xl border border-foreground/10 bg-card p-5 shadow-sm">
      <span className={cn("grid size-9 place-items-center rounded-xl border", CHIP[tone])}>{icon}</span>
      <div className="min-w-0">
        <p className={cn("text-4xl font-bold tabular-nums tracking-tight", tone === "danger" && "text-destructive")}>{value}</p>
        <p className="truncate text-sm text-muted-foreground">{label}</p>
      </div>
    </div>
  );
}

/** Four figures as cards, the way the public feature cards are drawn, and the whole workload as one bar. */
export async function DashboardStats({ totalPending, overdue, completedThisWeek, totalBoards, totalTasks, completedTasks }: DashboardStatsProps) {
  const t = await getTranslations("dashboard");
  const pct = totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);

  return (
    <section aria-label={t("globalProgress")} className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Figure label={t("pendingTasks")} value={totalPending} tone="violet" icon={<Clock size={17} />} />
        <Figure label={t("overdue")} value={overdue} tone={overdue > 0 ? "danger" : "muted"} icon={<AlertCircle size={17} />} />
        <Figure label={t("completedThisWeek")} value={completedThisWeek} tone="emerald" icon={<CheckCircle2 size={17} />} />
        <Figure label={t("activeBoards")} value={totalBoards} tone="muted" icon={<LayoutDashboard size={17} />} />
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-foreground/10 bg-card p-5 shadow-sm">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-sm font-semibold">{t("globalProgress")}</p>
          <p className="text-2xl font-bold tabular-nums tracking-tight">{pct}%</p>
        </div>
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
          aria-valuetext={`${pct}%`}
          className="h-2.5 w-full overflow-hidden rounded-full bg-violet-500/10"
        >
          <div className="h-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 transition-[width] duration-700" style={{ width: `${pct}%` }} />
        </div>
        <p className="text-xs text-muted-foreground">{t("completedOf", { done: completedTasks, total: totalTasks })}</p>
      </div>
    </section>
  );
}
