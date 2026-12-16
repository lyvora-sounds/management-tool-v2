"use client";

import { useSyncExternalStore } from "react";
import { Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { Switch } from "@/components/ui/switch";
import { InfoBubble } from "@/components/Shared/InfoBubble/InfoBubble";
import { readSummaryEnabled, subscribeSummary, writeSummaryEnabled } from "@/lib/kikiSummary";

/** Turns Kiki's summary card off for good (or back on). The choice is kept on this device, like the shortcuts one. */
export function KikiSummarySetting() {
  const t = useTranslations("settings");
  const enabled = useSyncExternalStore(subscribeSummary, readSummaryEnabled, () => true);
  return (
    <section className="flex min-w-0 items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3">
      <div className="flex min-w-0 items-center gap-2">
        <div className="rounded-md bg-primary/10 p-1.5 text-primary">
          <Sparkles size={15} />
        </div>
        <h2 className="truncate text-sm font-semibold">{t("summaryTitle")}</h2>
        <InfoBubble text={t("summaryDesc")} align="start" />
      </div>
      <label htmlFor="kiki-summary" className="sr-only">
        {t("summaryToggle")}
      </label>
      <Switch
        id="kiki-summary"
        checked={enabled}
        onCheckedChange={(checked) => writeSummaryEnabled(checked)}
      />
    </section>
  );
}
