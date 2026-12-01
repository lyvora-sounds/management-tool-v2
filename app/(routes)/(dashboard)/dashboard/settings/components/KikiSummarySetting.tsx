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
    <div className="rounded-xl border bg-card p-6 space-y-4 shadow-sm">
      <div className="flex items-center gap-2.5">
        <div className="p-2 rounded-lg bg-primary/10 text-primary">
          <Sparkles size={20} />
        </div>
        <h2 className="text-lg font-semibold">{t("summaryTitle")}</h2>
      </div>
      <p className="text-sm text-muted-foreground">{t("summaryDesc")}</p>
      <div className="flex items-center justify-between gap-3 rounded-lg border px-4 py-3">
        <label htmlFor="kiki-summary" className="cursor-pointer text-sm">
          {t("summaryToggle")}
        </label>
        <Switch id="kiki-summary" checked={enabled} onCheckedChange={(checked) => writeSummaryEnabled(checked)} />
      </div>
    </div>
  );
}
