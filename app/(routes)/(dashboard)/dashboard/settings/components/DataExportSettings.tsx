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
    <div className="rounded-xl border bg-card p-6 space-y-4 shadow-sm">
      <div className="flex items-center gap-1.5">
        <h2 className="text-lg font-semibold">{t("dataExportTitle")}</h2>
        <InfoBubble text={t("dataExportDesc")} align="start" />
      </div>
      <p className="text-sm text-muted-foreground">{t("dataExportDesc")}</p>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" onClick={handleExport} disabled={busy}>
          {busy ? <Loader2 className="animate-spin" size={16} /> : <Download size={16} />}
          <span className="ml-2">{busy ? t("dataExportBusy") : t("dataExportButton")}</span>
        </Button>
        {done && !error ? (
          <span className="text-sm text-emerald-600 dark:text-emerald-400">{t("dataExportSuccess")}</span>
        ) : null}
        {error ? <span className="text-sm text-destructive">{error}</span> : null}
      </div>
    </div>
  );
}