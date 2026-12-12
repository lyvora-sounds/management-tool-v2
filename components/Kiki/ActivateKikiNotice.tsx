"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { ActivateKikiDialog } from "./ActivateKikiDialog";

/** What a feature shows when it needs an AI key: one sentence and the way to turn Kiki on, in place. */
export function ActivateKikiNotice({ onActivated, className }: { onActivated?: () => void; className?: string }) {
  const t = useTranslations("activateKiki");
  const [open, setOpen] = useState(false);
  return (
    <div className={className ?? "p-4 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs space-y-2"} data-testid="activate-kiki-notice">
      <p className="font-semibold text-amber-700 dark:text-amber-400">{t("noticeTitle")}</p>
      <p className="text-muted-foreground">{t("noticeBody")}</p>
      <Button type="button" size="sm" className="mt-2 h-7 gap-1.5 text-xs" onClick={() => setOpen(true)}>
        <Sparkles size={13} />
        <span>{t("noticeButton")}</span>
      </Button>
      <ActivateKikiDialog open={open} onOpenChange={setOpen} onActivated={onActivated} />
    </div>
  );
}
