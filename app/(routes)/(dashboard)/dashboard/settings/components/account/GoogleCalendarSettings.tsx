"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CalendarSync, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { apiFetch } from "@/lib/apiClient";

type Connection = { configured: boolean; connected: boolean; needsReconnect: boolean; email: string | null };

const OUTCOMES = ["connected", "denied", "permission", "invalid", "failed"] as const;
type Outcome = (typeof OUTCOMES)[number];

export function isGoogleCalendarOutcome(value: string | null): value is Outcome {
  return OUTCOMES.some((outcome) => outcome === value);
}

/**
 * The person's own Google Calendar connection. Connecting sends them to Google and back to Settings with the
 * outcome in the address (`outcome`, which the page clears once it was shown). What is synced is spelled out here
 * because the permission is theirs to give: the tickets assigned to them with a due date, never the content.
 * Hidden when the deployment has no Google client.
 */
export function GoogleCalendarSettings({
  locked = false,
  outcome = null,
  onOutcomeShown,
}: {
  locked?: boolean;
  outcome?: string | null;
  onOutcomeShown?: () => void;
}) {
  const t = useTranslations("googleCalendar");
  const confirm = useConfirm();
  const [connection, setConnection] = useState<Connection | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const shown = useRef(false);

  const load = useCallback(async () => {
    try {
      const res = await apiFetch("/api/integrations/google-calendar");
      if (!res.ok) throw new Error("load");
      setConnection((await res.json()) as Connection);
      setLoadFailed(false);
    } catch {
      setLoadFailed(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Said once, then the page drops it from the address so a reload does not repeat it.
  useEffect(() => {
    if (shown.current || !isGoogleCalendarOutcome(outcome)) return;
    shown.current = true;
    if (outcome === "connected") toast.success(t("outcomeConnected"));
    else toast.error(t(`outcome${outcome === "denied" ? "Denied" : outcome === "permission" ? "Permission" : outcome === "invalid" ? "Invalid" : "Failed"}`));
    onOutcomeShown?.();
  }, [outcome, onOutcomeShown, t]);

  async function connect() {
    if (locked) return;
    setBusy(true);
    try {
      const res = await apiFetch("/api/integrations/google-calendar/connect", { method: "POST" });
      if (!res.ok) throw new Error("connect");
      const { url } = (await res.json()) as { url: string };
      window.location.assign(url);
    } catch {
      toast.error(t("connectFailed"));
      setBusy(false);
    }
  }

  async function syncNow() {
    setBusy(true);
    try {
      const res = await apiFetch("/api/integrations/google-calendar/sync", { method: "POST" });
      if (res.status === 409) {
        await load();
        return;
      }
      if (!res.ok) throw new Error("sync");
      toast.success(t("syncStarted"));
    } catch {
      toast.error(t("syncFailed"));
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    if (locked) return;
    if (!(await confirm({ message: t("disconnectConfirm"), confirmLabel: t("disconnect") }))) return;
    setBusy(true);
    try {
      const res = await apiFetch("/api/integrations/google-calendar", { method: "DELETE" });
      if (!res.ok) throw new Error("disconnect");
      toast.success(t("disconnected"));
      await load();
    } catch {
      toast.error(t("disconnectFailed"));
    } finally {
      setBusy(false);
    }
  }

  if (!connection && !loadFailed) {
    return (
      <div className="rounded-xl border bg-card p-6 shadow-sm" aria-busy="true">
        <Loader2 className="animate-spin text-muted-foreground" size={20} />
      </div>
    );
  }
  // No Google client in this deployment: nothing to offer.
  if (connection && !connection.configured) return null;

  return (
    <section aria-labelledby="google-calendar-title" data-testid="google-calendar" className="rounded-xl border bg-card p-6 space-y-4 shadow-sm">
      <div className="flex items-center gap-2">
        <CalendarSync size={18} className="text-muted-foreground" aria-hidden />
        <h2 id="google-calendar-title" className="text-lg font-semibold">
          {t("title")}
        </h2>
      </div>
      <p className="text-sm text-muted-foreground">{t("intro")}</p>
      <p className="text-xs text-muted-foreground">{t("shared")}</p>

      {loadFailed && !connection ? (
        <p role="alert" className="text-sm text-destructive" data-testid="google-calendar-error">
          {t("loadFailed")}
        </p>
      ) : null}

      {connection?.needsReconnect ? (
        <p role="alert" className="rounded-md border border-amber-700/40 bg-amber-500/10 px-3 py-2 text-sm" data-testid="google-calendar-reconnect">
          {t("needsReconnect")}
        </p>
      ) : null}

      {connection?.connected ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3" data-testid="google-calendar-connected">
          <div className="flex flex-col">
            <span className="text-sm font-medium">{t("connectedStatus")}</span>
            {connection.email ? <span className="text-xs text-muted-foreground break-all">{connection.email}</span> : null}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void syncNow()}>
              {t("syncNow")}
            </Button>
            <Button type="button" variant="ghost" size="sm" disabled={locked || busy} onClick={() => void disconnect()}>
              {t("disconnect")}
            </Button>
          </div>
        </div>
      ) : connection ? (
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" disabled={locked || busy} onClick={() => void connect()}>
            {connection.needsReconnect ? t("connectAgain") : t("connect")}
          </Button>
          {connection.needsReconnect ? (
            <Button type="button" variant="ghost" size="sm" disabled={locked || busy} onClick={() => void disconnect()}>
              {t("disconnect")}
            </Button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
