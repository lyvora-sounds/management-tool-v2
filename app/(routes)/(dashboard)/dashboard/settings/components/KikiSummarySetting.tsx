"use client";

import { useSyncExternalStore } from "react";
import { Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { Switch } from "@/components/ui/switch";
import { readSummaryEnabled, subscribeSummary, writeSummaryEnabled } from "@/lib/kikiSummary";

/** Turns Kiki's summary card off for good (or back on). The choice is kept on this device, like the shortcuts one. */
export function KikiSummarySetting() {
  const t = useTranslations("settings");
  const enabled = useSyncExternalStore(subscribeSummary, readSummaryEnabled, () => true);
  return (
    <section className="rounded-xl border bg-card p-4 space-y-2.5">
      <div className="flex items-center gap-2">
        <div className="rounded-md bg-primary/10 p-1.5 text-primary">
          <Sparkles size={15} />
        </div>
        <h2 className="text-sm font-semibold">{t("summaryTitle")}</h2>
      </div>
      <p className="text-xs text-muted-foreground">{t("summaryDesc")}</p>
      <div className="flex items-center justify-between gap-3 rounded-lg border border-border/80 px-3 py-2">
        <label htmlFor="kiki-summary" className="cursor-pointer text-xs font-medium">
          {t("summaryToggle")}
        </label>
        <Switch id="kiki-summary" checked={enabled} onCheckedChange={(checked) => writeSummaryEnabled(checked)} />
      </div>
    </section>
  );
}
