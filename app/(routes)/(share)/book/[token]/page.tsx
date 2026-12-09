"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { CalendarClock, CheckCircle2, Loader2, LogIn, MapPin, ShieldCheck, Video } from "lucide-react";
import { toast } from "sonner";
import { KikiLogo } from "@/components/Shared/KikiLogo/KikiLogo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createAvailabilityBooking, fetchSharedAvailability } from "@/lib/availability/client";
import { formatPriceCents, formatSlotRange } from "@/lib/availability/format";
import type { CalendarKind, SharedAvailabilityPayload } from "@/lib/availability/types";
import { detectMeetingProvider, meetingProviderLabel } from "@/lib/calendar/meetingUrl";

type SharedSlot = SharedAvailabilityPayload["slots"][number];

function rangeNextTwoWeeks() {
  const from = new Date();
  from.setHours(0, 0, 0, 0);
  const to = new Date(from);
  to.setDate(to.getDate() + 14);
  to.setHours(23, 59, 59, 999);
  return { from: from.toISOString(), to: to.toISOString() };
}

export default function PublicBookingPage() {
  const params = useParams<{ token: string }>();
  const token = typeof params.token === "string" ? params.token : "";
  const t = useTranslations("booking");
  const locale = useLocale();

  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [apiMissing, setApiMissing] = useState(false);
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const [payload, setPayload] = useState<SharedAvailabilityPayload | null>(null);
  const [kindFilter, setKindFilter] = useState<"all" | CalendarKind>("all");
  const [selected, setSelected] = useState<SharedSlot | null>(null);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  const load = useCallback(async () => {
    if (!token) {
      setNotFound(true);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const range = rangeNextTwoWeeks();
      const res = await fetchSharedAvailability(token, range);
      if (!res.ok) {
        if (res.status === 404) setNotFound(true);
        else if (res.status === 501) setApiMissing(true);
        else {
          setNotFound(true);
          toast.error(res.error || t("loadError"));
        }
        setPayload(null);
        return;
      }
      setPayload(res.data);
      setNotFound(false);
      setApiMissing(false);
    } catch {
      setApiMissing(true);
    } finally {
      setLoading(false);
    }
  }, [t, token]);

  useEffect(() => {
    void load();
  }, [load]);

  const slots = useMemo(() => {
    const list = payload?.slots ?? [];
    if (kindFilter === "all") return list;
    return list.filter((s) => s.kind === kindFilter);
  }, [payload, kindFilter]);

  const busyBlocks = useMemo(() => {
    const list = payload?.busy ?? [];
    if (kindFilter === "all") return list;
    return list.filter((b) => b.kind === kindFilter);
  }, [payload, kindFilter]);

  const handleBook = async () => {
    if (!selected || !token) return;
    setSubmitting(true);
    setNeedsSignIn(false);
    try {
      const res = await createAvailabilityBooking({
        slotId: selected.id,
        notes: note.trim() || null,
        shareToken: token,
      });
      if (!res.ok) {
        if (res.status === 401) {
          setNeedsSignIn(true);
          return;
        }
        toast.error(res.error || t("bookError"));
        return;
      }
      setConfirmed(true);
      toast.success(t("bookSuccess"));
    } catch {
      toast.error(t("bookError"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-muted/30 flex flex-col">
      <header className="border-b bg-background/80 backdrop-blur px-4 sm:px-8 py-3 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <KikiLogo />
          <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
            {t("publicBooking")}
          </span>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <ShieldCheck size={14} className="text-emerald-500" />
          <span>{t("discreteBusyHint")}</span>
        </div>
      </header>

      <main className="max-w-2xl w-full mx-auto px-4 py-8 sm:py-12 space-y-6 flex-1">
        {loading ? (
          <div className="flex items-center gap-2 text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            {t("loading")}
          </div>
        ) : notFound ? (
          <div className="rounded-xl border bg-card p-6 space-y-2">
            <h1 className="text-xl font-semibold">{t("notFoundTitle")}</h1>
            <p className="text-sm text-muted-foreground">{t("notFoundBody")}</p>
          </div>
        ) : apiMissing ? (
          <div className="rounded-xl border bg-card p-6 space-y-2">
            <h1 className="text-xl font-semibold">{t("title")}</h1>
            <p className="text-sm text-muted-foreground">{t("apiPending")}</p>
          </div>
        ) : confirmed ? (
          <div className="rounded-xl border bg-card p-6 space-y-3">
            <div className="flex items-center gap-2 text-emerald-600">
              <CheckCircle2 className="h-5 w-5" />
              <h1 className="text-xl font-semibold">{t("confirmedTitle")}</h1>
            </div>
            <p className="text-sm text-muted-foreground">{t("confirmedBody")}</p>
            <p className="text-sm">{t("bothNotified")}</p>
          </div>
        ) : (
          <>
            <div className="space-y-1">
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <CalendarClock className="h-6 w-6" />
                {t("title")}
              </h1>
              <p className="text-sm text-muted-foreground">
                {t("withHost", { name: payload?.host.name?.trim() || t("hostFallbackName") })}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["all", t("filterAll")],
                  ["work", t("kindWork")],
                  ["fun", t("kindFun")],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setKindFilter(id)}
                  className={`text-xs px-3 py-1.5 rounded-md border ${
                    kindFilter === id ? "bg-primary text-primary-foreground border-primary" : "bg-background"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <ul className="space-y-2">
              {slots.length === 0 ? (
                <li className="rounded-lg border bg-card p-4 text-sm text-muted-foreground">{t("noSlots")}</li>
              ) : (
                slots.map((slot) => {
                  const price = formatPriceCents(slot.priceAmountCents, slot.priceCurrency, locale);
                  const isSelected = selected?.id === slot.id;
                  const provider = slot.meetingUrl ? detectMeetingProvider(slot.meetingUrl) : null;
                  return (
                    <li key={slot.id}>
                      <button
                        type="button"
                        onClick={() => setSelected(slot)}
                        className={`w-full text-left rounded-lg border p-4 transition-colors ${
                          isSelected ? "border-primary bg-primary/5" : "bg-card hover:bg-muted/40"
                        }`}
                      >
                        <div className="font-medium flex flex-wrap items-center gap-2">
                          <span>{formatSlotRange(slot.startsAt, slot.endsAt, locale, payload?.timeZone)}</span>
                          {slot.title ? <span className="text-muted-foreground">· {slot.title}</span> : null}
                        </div>
                        <div className="mt-1 text-xs text-muted-foreground flex flex-wrap gap-3">
                          <span>{slot.kind === "fun" ? t("kindFun") : t("kindWork")}</span>
                          {slot.location ? (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3 w-3" />
                              {slot.location}
                            </span>
                          ) : null}
                          {provider ? (
                            <span className="inline-flex items-center gap-1">
                              <Video className="h-3 w-3" />
                              {meetingProviderLabel(provider)}
                            </span>
                          ) : null}
                          {price ? <span>{price}</span> : <span>{t("free")}</span>}
                        </div>
                      </button>
                    </li>
                  );
                })
              )}
            </ul>

            {busyBlocks.length > 0 && (
              <div className="rounded-xl border bg-card/60 p-4 space-y-2">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {t("busyBlocksTitle")}
                </h2>
                <ul className="space-y-1">
                  {busyBlocks.map((b) => (
                    <li key={b.id} className="text-xs text-muted-foreground flex items-center justify-between gap-2">
                      <span>{formatSlotRange(b.startsAt, b.endsAt, locale, payload?.timeZone)}</span>
                      <span className="italic">{t("busyLabel")}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {selected ? (
              <div className="rounded-xl border bg-card p-4 space-y-4">
                <h2 className="font-semibold">{t("confirmTitle")}</h2>
                <p className="text-sm text-muted-foreground">{t("confirmSummary")}</p>
                <div className="text-sm space-y-1">
                  <div>{formatSlotRange(selected.startsAt, selected.endsAt, locale, payload?.timeZone)}</div>
                  {selected.location ? (
                    <div className="flex items-center gap-1 text-muted-foreground">
                      <MapPin className="h-3.5 w-3.5" />
                      {selected.location}
                    </div>
                  ) : null}
                  <div className="text-muted-foreground">
                    {formatPriceCents(selected.priceAmountCents, selected.priceCurrency, locale) ?? t("free")}
                    <span className="ml-1">· {t("priceInformational")}</span>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="guest-note">{t("note")}</Label>
                  <Input
                    id="guest-note"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder={t("notePlaceholder")}
                  />
                </div>

                {needsSignIn && (
                  <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-800 dark:text-amber-200">
                    <span>{t("signInRequired")}</span>
                    <Button
                      render={<Link href={`/sign-in?redirect_url=${encodeURIComponent(`/book/${token}`)}`} />}
                      nativeButton={false}
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs gap-1.5"
                    >
                      <LogIn className="h-3.5 w-3.5" />
                      {t("signInButton")}
                    </Button>
                  </div>
                )}

                <p className="text-xs text-muted-foreground">{t("bothNotified")}</p>
                <Button type="button" onClick={() => void handleBook()} disabled={submitting}>
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  {t("confirmBook")}
                </Button>
              </div>
            ) : null}
          </>
        )}
      </main>
    </div>
  );
}
