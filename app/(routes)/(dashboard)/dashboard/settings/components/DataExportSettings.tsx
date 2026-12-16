"use client";

import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { apiFetch } from "@/lib/apiClient";
import { Button } from "@/components/ui/button";
import { InfoBubble } from "@/components/Shared/InfoBubble/InfoBubble";

function filenameFromDisposition(header: string | null): string {
  if (!header) return "kikiboard-data-export.json";
  const match = /filename="([^"]+)"/i.exec(header);
  return match?.[1] || "kikiboard-data-export.json";
}

export function DataExportSettings() {
  const t = useTranslations("settings");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function handleExport() {
    setBusy(true);
    setError("");
    setDone(false);
    try {
      const res = await apiFetch("/api/legal/export");
      if (!res.ok) {
        setError(t("dataExportError"));
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filenameFromDisposition(res.headers.get("content-disposition"));
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setDone(true);
    } catch {
      setError(t("dataExportError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-xl border bg-card p-4 space-y-2">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-1.5">
            <h2 className="text-sm font-semibold">{t("dataExportTitle")}</h2>
            <InfoBubble text={t("dataExportDesc")} align="start" />
          </div>
          <p className="text-xs text-muted-foreground">{t("dataExportDesc")}</p>
        </div>
        <Button type="button" variant="outline" size="sm" className="w-fit shrink-0 rounded-lg text-xs" onClick={handleExport} disabled={busy}>
          {busy ? <Loader2 className="animate-spin" size={14} /> : <Download size={14} />}
          <span>{busy ? t("dataExportBusy") : t("dataExportButton")}</span>
        </Button>
      </div>
      {done && !error ? (
        <p className="text-xs text-emerald-600 dark:text-emerald-400">{t("dataExportSuccess")}</p>
      ) : null}
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </section>
  );
}