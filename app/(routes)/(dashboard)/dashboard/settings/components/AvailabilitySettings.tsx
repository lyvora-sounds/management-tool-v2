"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  CalendarClock,
  Check,
  Copy,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ChoiceCheckbox } from "@/components/ui/choice-checkbox";
import { InfoBubble } from "@/components/Shared/InfoBubble/InfoBubble";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { copyToClipboard } from "@/lib/copyText";
import {
  createAvailabilitySlot,
  deleteAvailabilitySlot,
  fetchAvailabilityBookings,
  fetchAvailabilitySettings,
  fetchAvailabilitySlots,
  patchAvailabilityBooking,
  saveAvailabilitySettings,
} from "@/lib/availability/client";
import {
  bookingShareUrl,
  formatPrice,
  formatSlotRange,
  validatePriceAmount,
} from "@/lib/availability/format";
import type {
  AvailabilityBooking,
  AvailabilitySettings as Settings,
  AvailabilitySlot,
  CalendarKind,
  VisibilityPolicy,
} from "@/lib/availability/types";
import { WorkingHoursCard } from "./WorkingHoursCard";

const WEEKDAY_KEYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;

function rangeNextTwoWeeks() {
  const from = new Date();
  from.setHours(0, 0, 0, 0);
  const to = new Date(from);
  to.setDate(to.getDate() + 14);
  to.setHours(23, 59, 59, 999);
  return { from: from.toISOString(), to: to.toISOString() };
}

function defaultLocalSlotStart() {
  const d = new Date();
  d.setMinutes(0, 0, 0);
  d.setHours(d.getHours() + 1);
  return d;
}

function toLocalInputValue(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromLocalInputValue(value: string) {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function AvailabilitySettings() {
  const t = useTranslations("availability");
  const tWeekdays = useTranslations("weekdays");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const confirm = useConfirm();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [apiMissing, setApiMissing] = useState(false);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [slots, setSlots] = useState<AvailabilitySlot[]>([]);
  const [bookings, setBookings] = useState<AvailabilityBooking[]>([]);
  const [origin, setOrigin] = useState("");
  const [linkCopied, setLinkCopied] = useState(false);

  const [slotStart, setSlotStart] = useState(() => toLocalInputValue(defaultLocalSlotStart()));
  const [slotEnd, setSlotEnd] = useState(() => {
    const end = defaultLocalSlotStart();
    end.setHours(end.getHours() + 1);
    return toLocalInputValue(end);
  });
  const [slotKind, setSlotKind] = useState<CalendarKind>("work");
  const [slotLocation, setSlotLocation] = useState("");
  const [slotPrice, setSlotPrice] = useState("");
  const [slotCurrency, setSlotCurrency] = useState("USD");
  const [recurring, setRecurring] = useState(false);
  const [weekdays, setWeekdays] = useState<number[]>([0, 1, 2, 3, 4]);
  const [creatingSlot, setCreatingSlot] = useState(false);

  const [allowInput, setAllowInput] = useState("");
  const [blockInput, setBlockInput] = useState("");

  const shareUrl = useMemo(() => {
    if (!origin || !settings?.shareToken || !settings.shareEnabled) return "";
    return bookingShareUrl(origin, settings.shareToken);
  }, [origin, settings]);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const range = rangeNextTwoWeeks();
      const [settingsRes, slotsRes, bookingsRes] = await Promise.all([
        fetchAvailabilitySettings(),
        fetchAvailabilitySlots(range),
        fetchAvailabilityBookings(range),
      ]);

      if (!settingsRes.ok && (settingsRes.status === 404 || settingsRes.status === 501)) {
        setApiMissing(true);
        setSettings(null);
        setSlots([]);
        setBookings([]);
        return;
      }
      setApiMissing(false);

      if (!settingsRes.ok) {
        toast.error(settingsRes.error || t("loadError"));
        return;
      }
      setSettings(settingsRes.data);
      setSlotKind(settingsRes.data.defaultCalendarKind);
      setSlotLocation(settingsRes.data.defaultLocation ?? "");
      setSlotCurrency(settingsRes.data.defaultPriceCurrency ?? "USD");
      if (settingsRes.data.defaultPriceAmount != null) {
        setSlotPrice(String(settingsRes.data.defaultPriceAmount));
      }

      if (slotsRes.ok) setSlots(Array.isArray(slotsRes.data) ? slotsRes.data : []);
      if (bookingsRes.ok) setBookings(Array.isArray(bookingsRes.data) ? bookingsRes.data : []);
    } catch {
      setApiMissing(true);
      toast.error(t("loadError"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    const configured = process.env.NEXT_PUBLIC_APP_URL;
    setOrigin(configured ? new URL(configured).origin : window.location.origin);
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const updateLocal = <K extends keyof Settings>(key: K, value: Settings[K]) => {
    setSettings((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const handleSaveSettings = async () => {
    if (!settings) return;
    setSaving(true);
    try {
      const price = validatePriceAmount(settings.defaultPriceAmount);
      if (price === "invalid") {
        toast.error(t("priceInvalid"));
        return;
      }
      const res = await saveAvailabilitySettings({
        ...settings,
        defaultPriceAmount: price,
      });
      if (!res.ok) {
        toast.error(res.error || t("saveError"));
        return;
      }
      setSettings(res.data);
      toast.success(t("saveSuccess"));
    } catch {
      toast.error(tCommon("connectionError"));
    } finally {
      setSaving(false);
    }
  };

  const handleCopyLink = async () => {
    if (!shareUrl) return;
    const ok = await copyToClipboard(shareUrl);
    if (ok) {
      setLinkCopied(true);
      toast.success(t("linkCopied"));
      setTimeout(() => setLinkCopied(false), 2000);
    } else {
      toast.error(t("linkCopyFailed"));
    }
  };

  const handleRotateLink = async () => {
    if (!settings) return;
    setSaving(true);
    try {
      const res = await saveAvailabilitySettings({
        shareEnabled: true,
        rotateShareToken: true,
        visibility: settings.visibility === "private" ? "link" : settings.visibility,
      });
      if (!res.ok) {
        toast.error(res.error || t("saveError"));
        return;
      }
      setSettings(res.data);
      toast.success(t("linkRotated"));
    } catch {
      toast.error(tCommon("connectionError"));
    } finally {
      setSaving(false);
    }
  };

  const toggleWeekday = (day: number) => {
    setWeekdays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort((a, b) => a - b),
    );
  };

  const handleCreateSlot = async () => {
    const start = fromLocalInputValue(slotStart);
    const end = fromLocalInputValue(slotEnd);
    if (!start || !end || !(end > start)) {
      toast.error(t("slotRangeInvalid"));
      return;
    }
    const price = validatePriceAmount(slotPrice);
    if (price === "invalid") {
      toast.error(t("priceInvalid"));
      return;
    }
    if (recurring && weekdays.length === 0) {
      toast.error(t("weekdaysRequired"));
      return;
    }

    setCreatingSlot(true);
    try {
      const res = await createAvailabilitySlot({
        startAt: start.toISOString(),
        endAt: end.toISOString(),
        calendarKind: slotKind,
        location: slotLocation.trim() || null,
        priceAmount: price,
        priceCurrency: price == null ? null : slotCurrency.toUpperCase() || "USD",
        recurrence: recurring
          ? { freq: "weekly", interval: 1, byWeekday: weekdays, until: null }
          : null,
        status: "open",
      });
      if (!res.ok) {
        toast.error(res.error || t("slotCreateError"));
        return;
      }
      setSlots((prev) => [...prev, res.data].sort((a, b) => a.startAt.localeCompare(b.startAt)));
      toast.success(t("slotCreated"));
    } catch {
      toast.error(tCommon("connectionError"));
    } finally {
      setCreatingSlot(false);
    }
  };

  const handleDeleteSlot = async (slot: AvailabilitySlot) => {
    if (
      !(await confirm({
        title: t("deleteSlotTitle"),
        message: t("deleteSlotBody"),
        confirmLabel: t("deleteSlotConfirm"),
        destructive: true,
      }))
    ) {
      return;
    }
    const res = await deleteAvailabilitySlot(slot.id);
    if (!res.ok) {
      toast.error(("error" in res && res.error) || t("slotDeleteError"));
      return;
    }
    setSlots((prev) => prev.filter((s) => s.id !== slot.id));
    toast.success(t("slotDeleted"));
  };

  const handleCancelBooking = async (booking: AvailabilityBooking) => {
    if (
      !(await confirm({
        title: t("cancelBookingTitle"),
        message: t("cancelBookingBody"),
        confirmLabel: t("cancelBookingConfirm"),
        destructive: true,
      }))
    ) {
      return;
    }
    const res = await patchAvailabilityBooking(booking.id, { status: "cancelled" });
    if (!res.ok) {
      toast.error(res.error || t("bookingCancelError"));
      return;
    }
    setBookings((prev) => prev.map((b) => (b.id === booking.id ? res.data : b)));
    toast.success(t("bookingCancelled"));
  };

  const addId = (list: "allowUserIds" | "blockUserIds", raw: string) => {
    const id = raw.trim();
    if (!id || !settings) return;
    if (settings[list].includes(id)) return;
    updateLocal(list, [...settings[list], id]);
    if (list === "allowUserIds") setAllowInput("");
    else setBlockInput("");
  };

  const removeId = (list: "allowUserIds" | "blockUserIds", id: string) => {
    if (!settings) return;
    updateLocal(
      list,
      settings[list].filter((x) => x !== id),
    );
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground py-8">
        <Loader2 className="h-4 w-4 animate-spin" />
        {t("loading")}
      </div>
    );
  }

  if (apiMissing || !settings) {
    return (
      <div className="space-y-6 max-w-3xl">
        <WorkingHoursCard />
        <div className="rounded-lg border border-dashed p-6 space-y-2 max-w-2xl">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <CalendarClock className="h-5 w-5" />
            {t("title")}
          </h2>
          <p className="text-sm text-muted-foreground">{t("apiPending")}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-3xl">
      <div>
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-semibold">{t("title")}</h2>
          <InfoBubble text={t("subtitle")} align="start" />
        </div>
        <p className="text-sm text-muted-foreground mt-1">{t("notifyHint")}</p>
      </div>

      <WorkingHoursCard />

      {/* Visibility */}
      <section className="space-y-4 rounded-lg border p-4">
        <h3 className="font-semibold text-sm">{t("visibilityTitle")}</h3>
        <p className="text-xs text-muted-foreground">{t("visibilityHint")}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>{t("visibilityPolicy")}</Label>
            <Select
              value={settings.visibility}
              onValueChange={(v) => updateLocal("visibility", v as VisibilityPolicy)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="private">{t("visibilityPrivate")}</SelectItem>
                <SelectItem value="organization">{t("visibilityOrganization")}</SelectItem>
                <SelectItem value="link">{t("visibilityLink")}</SelectItem>
                <SelectItem value="allowlist">{t("visibilityAllowlist")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>{t("defaultKind")}</Label>
            <Select
              value={settings.defaultCalendarKind}
              onValueChange={(v) => updateLocal("defaultCalendarKind", v as CalendarKind)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="work">{t("kindWork")}</SelectItem>
                <SelectItem value="fun">{t("kindFun")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {(settings.visibility === "organization" || settings.organizationId) && (
          <div className="space-y-1.5">
            <Label>{t("organizationId")}</Label>
            <Input
              value={settings.organizationId ?? ""}
              onChange={(e) => updateLocal("organizationId", e.target.value || null)}
              placeholder={t("organizationIdPlaceholder")}
            />
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>{t("allowList")}</Label>
            <p className="text-xs text-muted-foreground">{t("allowListHint")}</p>
            <div className="flex gap-2">
              <Input
                value={allowInput}
                onChange={(e) => setAllowInput(e.target.value)}
                placeholder={t("userIdPlaceholder")}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addId("allowUserIds", allowInput);
                  }
                }}
              />
              <Button type="button" variant="secondary" onClick={() => addId("allowUserIds", allowInput)}>
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            <ul className="space-y-1">
              {settings.allowUserIds.map((id) => (
                <li key={id} className="flex items-center justify-between text-xs rounded border px-2 py-1">
                  <span className="font-mono truncate">{id}</span>
                  <button type="button" className="text-muted-foreground hover:text-destructive" onClick={() => removeId("allowUserIds", id)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <div className="space-y-2">
            <Label>{t("blockList")}</Label>
            <p className="text-xs text-muted-foreground">{t("blockListHint")}</p>
            <div className="flex gap-2">
              <Input
                value={blockInput}
                onChange={(e) => setBlockInput(e.target.value)}
                placeholder={t("userIdPlaceholder")}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addId("blockUserIds", blockInput);
                  }
                }}
              />
              <Button type="button" variant="secondary" onClick={() => addId("blockUserIds", blockInput)}>
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            <ul className="space-y-1">
              {settings.blockUserIds.map((id) => (
                <li key={id} className="flex items-center justify-between text-xs rounded border px-2 py-1">
                  <span className="font-mono truncate">{id}</span>
                  <button type="button" className="text-muted-foreground hover:text-destructive" onClick={() => removeId("blockUserIds", id)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Defaults: location + price */}
      <section className="space-y-4 rounded-lg border p-4">
        <h3 className="font-semibold text-sm">{t("defaultsTitle")}</h3>
        <p className="text-xs text-muted-foreground">{t("priceInformational")}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label>{t("defaultLocation")}</Label>
            <Input
              value={settings.defaultLocation ?? ""}
              onChange={(e) => updateLocal("defaultLocation", e.target.value || null)}
              placeholder={t("locationPlaceholder")}
            />
          </div>
          <div className="space-y-1.5">
            <Label>{t("defaultPrice")}</Label>
            <Input
              type="number"
              min={0}
              step="0.01"
              value={settings.defaultPriceAmount ?? ""}
              onChange={(e) => {
                const v = e.target.value;
                updateLocal("defaultPriceAmount", v === "" ? null : Number(v));
              }}
              placeholder="0"
            />
          </div>
          <div className="space-y-1.5">
            <Label>{t("currency")}</Label>
            <Input
              value={settings.defaultPriceCurrency ?? "USD"}
              onChange={(e) => updateLocal("defaultPriceCurrency", e.target.value.toUpperCase() || null)}
              maxLength={3}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>{t("timeZone")}</Label>
            <Input
              value={settings.timeZone}
              onChange={(e) => updateLocal("timeZone", e.target.value)}
              placeholder="Asia/Dubai"
            />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={() => void handleSaveSettings()} disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {t("saveSettings")}
          </Button>
        </div>
      </section>

      {/* Share link */}
      <section className="space-y-4 rounded-lg border p-4">
        <h3 className="font-semibold text-sm">{t("shareTitle")}</h3>
        <p className="text-xs text-muted-foreground">{t("shareHint")}</p>
        <label className="flex items-start gap-2 text-sm">
          <ChoiceCheckbox
            className="mt-0.5 shrink-0"
            checked={settings.shareEnabled}
            onChange={(event) => updateLocal("shareEnabled", event.target.checked)}
          />
          <span>{t("shareEnabled")}</span>
        </label>
        {shareUrl ? (
          <div className="flex flex-col sm:flex-row gap-2">
            <Input readOnly value={shareUrl} className="font-mono text-xs" />
            <Button type="button" variant="secondary" onClick={() => void handleCopyLink()}>
              {linkCopied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {t("copyLink")}
            </Button>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">{t("shareSaveFirst")}</p>
        )}
        <Button type="button" variant="outline" size="sm" onClick={() => void handleRotateLink()} disabled={saving}>
          {t("rotateLink")}
        </Button>
      </section>

      {/* Publish slots */}
      <section className="space-y-4 rounded-lg border p-4">
        <h3 className="font-semibold text-sm">{t("slotsTitle")}</h3>
        <p className="text-xs text-muted-foreground">{t("slotsHint")}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>{t("slotStart")}</Label>
            <Input type="datetime-local" value={slotStart} onChange={(e) => setSlotStart(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>{t("slotEnd")}</Label>
            <Input type="datetime-local" value={slotEnd} onChange={(e) => setSlotEnd(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>{t("slotKind")}</Label>
            <Select value={slotKind} onValueChange={(v) => setSlotKind(v as CalendarKind)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="work">{t("kindWork")}</SelectItem>
                <SelectItem value="fun">{t("kindFun")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>{t("slotLocation")}</Label>
            <Input value={slotLocation} onChange={(e) => setSlotLocation(e.target.value)} placeholder={t("locationPlaceholder")} />
          </div>
          <div className="space-y-1.5">
            <Label>{t("slotPrice")}</Label>
            <Input type="number" min={0} step="0.01" value={slotPrice} onChange={(e) => setSlotPrice(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>{t("currency")}</Label>
            <Input value={slotCurrency} onChange={(e) => setSlotCurrency(e.target.value.toUpperCase())} maxLength={3} />
          </div>
        </div>
        <label className="flex items-start gap-2 text-sm">
          <ChoiceCheckbox
            className="mt-0.5 shrink-0"
            checked={recurring}
            onChange={(event) => setRecurring(event.target.checked)}
          />
          <span>{t("recurringWeekly")}</span>
        </label>
        {recurring ? (
          <div className="flex flex-wrap gap-2">
            {WEEKDAY_KEYS.map((key, index) => (
              <button
                key={key}
                type="button"
                onClick={() => toggleWeekday(index)}
                className={`text-xs px-2.5 py-1 rounded-md border ${
                  weekdays.includes(index) ? "bg-primary text-primary-foreground border-primary" : "bg-background"
                }`}
              >
                {tWeekdays(key)}
              </button>
            ))}
          </div>
        ) : null}
        <Button type="button" onClick={() => void handleCreateSlot()} disabled={creatingSlot}>
          {creatingSlot ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          {t("addSlot")}
        </Button>

        <ul className="divide-y rounded-md border">
          {slots.length === 0 ? (
            <li className="p-3 text-sm text-muted-foreground">{t("noSlots")}</li>
          ) : (
            slots.map((slot) => {
              const price = formatPrice(slot.priceAmount, slot.priceCurrency, locale);
              return (
                <li key={slot.id} className="flex items-start justify-between gap-3 p-3 text-sm">
                  <div className="min-w-0 space-y-0.5">
                    <div className="font-medium">
                      {formatSlotRange(slot.startAt, slot.endAt, locale, settings.timeZone)}
                    </div>
                    <div className="text-xs text-muted-foreground flex flex-wrap gap-2">
                      <span>{slot.calendarKind === "fun" ? t("kindFun") : t("kindWork")}</span>
                      {slot.recurrence ? <span>{t("recurringBadge")}</span> : null}
                      {slot.location ? <span>{slot.location}</span> : null}
                      {price ? <span>{price}</span> : <span>{t("free")}</span>}
                    </div>
                  </div>
                  <Button type="button" variant="ghost" size="icon" onClick={() => void handleDeleteSlot(slot)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </li>
              );
            })
          )}
        </ul>
      </section>

      {/* Bookings + notify UX */}
      <section className="space-y-4 rounded-lg border p-4">
        <h3 className="font-semibold text-sm">{t("bookingsTitle")}</h3>
        <p className="text-xs text-muted-foreground">{t("bookingsHint")}</p>
        <ul className="divide-y rounded-md border">
          {bookings.length === 0 ? (
            <li className="p-3 text-sm text-muted-foreground">{t("noBookings")}</li>
          ) : (
            bookings.map((booking) => {
              const price = formatPrice(booking.priceAmount, booking.priceCurrency, locale);
              return (
                <li key={booking.id} className="flex items-start justify-between gap-3 p-3 text-sm">
                  <div className="min-w-0 space-y-0.5">
                    <div className="font-medium">
                      {formatSlotRange(booking.startAt, booking.endAt, locale, settings.timeZone)}
                    </div>
                    <div className="text-xs text-muted-foreground flex flex-wrap gap-2">
                      <span>{booking.status}</span>
                      <span>{booking.calendarKind === "fun" ? t("kindFun") : t("kindWork")}</span>
                      {booking.location ? <span>{booking.location}</span> : null}
                      {price ? <span>{price}</span> : null}
                      {booking.guestEmail ? <span>{booking.guestEmail}</span> : null}
                    </div>
                    <p className="text-xs text-muted-foreground">{t("bothNotified")}</p>
                  </div>
                  {booking.status === "confirmed" ? (
                    <Button type="button" variant="outline" size="sm" onClick={() => void handleCancelBooking(booking)}>
                      {t("cancelBooking")}
                    </Button>
                  ) : null}
                </li>
              );
            })
          )}
        </ul>
      </section>
    </div>
  );
}
