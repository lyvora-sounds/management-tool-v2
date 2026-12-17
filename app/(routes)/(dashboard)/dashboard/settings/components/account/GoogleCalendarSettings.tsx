"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CalendarSync, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { apiFetch } from "@/lib/apiClient";

type Connection = { configured: boolean; connected: boolean; needsReconnect: boolean; email: string | null; readEvents?: boolean };
type CalendarChoice = { id: string; name: string; primary: boolean; selected: boolean };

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
  const [calendars, setCalendars] = useState<CalendarChoice[] | null>(null);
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

  const readEvents = connection?.connected === true && connection.readEvents === true;

  // Which Google calendars they chose to see. A Google failure only leaves the list empty; the switch still works.
  useEffect(() => {
    if (!readEvents) {
      setCalendars(null);
      return;
    }
    let active = true;
    apiFetch("/api/integrations/google-calendar/calendars")
      .then(async (res) => {
        if (res.ok && active) setCalendars((await res.json()) as CalendarChoice[]);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [readEvents]);

  /** Turning it on goes to Google for the read permission; turning it off only stops Kikiboard from reading. */
  async function toggleReadEvents(on: boolean) {
    if (locked) return;
    if (on) {
      await connect(true);
      return;
    }
    setBusy(true);
    try {
      const res = await apiFetch("/api/integrations/google-calendar/read-events", { method: "DELETE" });
      if (!res.ok) throw new Error("read-events");
      toast.success(t("readEventsOff"));
      await load();
    } catch {
      toast.error(t("readEventsFailed"));
    } finally {
      setBusy(false);
    }
  }

  async function chooseCalendar(id: string, selected: boolean) {
    if (!calendars) return;
    const next = calendars.map((calendar) => (calendar.id === id ? { ...calendar, selected } : calendar));
    const ids = next.filter((calendar) => calendar.selected).map((calendar) => calendar.id);
    setCalendars(next);
    try {
      const res = await apiFetch("/api/integrations/google-calendar/calendars", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ calendarIds: ids }),
      });
      if (!res.ok) throw new Error("calendars");
      setCalendars((await res.json()) as CalendarChoice[]);
    } catch {
      setCalendars(calendars);
      toast.error(t("calendarsFailed"));
    }
  }

  async function connect(withEvents = false) {
    if (locked) return;
    setBusy(true);
    try {
      const res = await apiFetch(`/api/integrations/google-calendar/connect${withEvents ? "?readEvents=true" : ""}`, { method: "POST" });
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
      <div className="rounded-xl border bg-card p-4" aria-busy="true">
        <Loader2 className="animate-spin text-muted-foreground" size={20} />
      </div>
    );
  }
  // No Google client in this deployment: nothing to offer.
  if (connection && !connection.configured) return null;

  return (
    <section aria-labelledby="google-calendar-title" data-testid="google-calendar" className="rounded-xl border bg-card p-4 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CalendarSync size={15} className="text-muted-foreground" aria-hidden />
          <h2 id="google-calendar-title" className="text-sm font-semibold">
            {t("title")}
          </h2>
        </div>
        {connection && !connection.connected ? (
          <div className="flex flex-wrap gap-1.5">
            <Button type="button" variant="outline" size="xs" className="rounded-lg" disabled={locked || busy} onClick={() => void connect()}>
              {connection.needsReconnect ? t("connectAgain") : t("connect")}
            </Button>
            {connection.needsReconnect ? (
              <Button type="button" variant="ghost" size="xs" className="rounded-lg text-muted-foreground hover:text-destructive" disabled={locked || busy} onClick={() => void disconnect()}>
                {t("disconnect")}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      <p className="text-xs text-muted-foreground">{t("intro")}</p>
      <p className="text-xs text-muted-foreground">{t("shared")}</p>

      {loadFailed && !connection ? (
        <p role="alert" className="text-xs text-destructive" data-testid="google-calendar-error">
          {t("loadFailed")}
        </p>
      ) : null}

      {connection?.needsReconnect ? (
        <p role="alert" className="rounded-md border border-amber-700/40 bg-amber-500/10 px-3 py-2 text-xs" data-testid="google-calendar-reconnect">
          {t("needsReconnect")}
        </p>
      ) : null}

      {connection?.connected ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/80 px-3 py-2" data-testid="google-calendar-connected">
          <div className="min-w-0 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="text-sm font-medium">{t("connectedStatus")}</span>
            {connection.email ? <span className="text-xs text-muted-foreground break-all">{connection.email}</span> : null}
          </div>
          <div className="flex flex-wrap gap-1.5 shrink-0">
            <Button type="button" variant="outline" size="xs" className="rounded-lg" disabled={busy} onClick={() => void syncNow()}>
              {t("syncNow")}
            </Button>
            <Button type="button" variant="ghost" size="xs" className="rounded-lg text-muted-foreground hover:text-destructive" disabled={locked || busy} onClick={() => void disconnect()}>
              {t("disconnect")}
            </Button>
          </div>
        </div>
      ) : null}

      {connection?.connected ? (
        <div className="space-y-2 rounded-lg border border-border/80 px-3 py-2" data-testid="google-calendar-read-events">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-0.5">
              <label htmlFor="google-calendar-read-events" className="text-sm font-medium">
                {t("readEventsTitle")}
              </label>
              <p className="text-xs text-muted-foreground">{t("readEventsHint")}</p>
            </div>
            <Switch id="google-calendar-read-events" checked={readEvents} disabled={locked || busy} onCheckedChange={(on) => void toggleReadEvents(on)} />
          </div>
          {readEvents && calendars && calendars.length > 0 ? (
            <fieldset className="space-y-1.5" data-testid="google-calendar-choices">
              <legend className="text-xs font-medium text-muted-foreground">{t("calendarsTitle")}</legend>
              {calendars.map((calendar) => (
                <label key={calendar.id} className="flex items-center gap-2 text-sm cursor-pointer">
                  <Checkbox checked={calendar.selected} disabled={locked} onCheckedChange={(checked) => void chooseCalendar(calendar.id, checked === true)} />
                  <span className="truncate">{calendar.name}</span>
                </label>
              ))}
            </fieldset>
          ) : null}
          {readEvents ? <p className="text-xs text-muted-foreground">{t("readEventsOffNote")}</p> : null}
        </div>
      ) : null}
    </section>
  );
}
