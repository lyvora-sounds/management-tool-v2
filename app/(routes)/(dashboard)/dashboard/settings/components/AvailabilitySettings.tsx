"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  CalendarClock,
  Copy,
  Link2,
  Loader2,
  MapPin,
  Plus,
  RefreshCw,
  Shield,
  Trash2,
  Users,
  Video,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { InfoBubble } from "@/components/Shared/InfoBubble/InfoBubble";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  cancelAvailabilityBooking,
  createAvailabilitySlot,
  createVisibilityRule,
  deleteAvailabilitySlot,
  deleteVisibilityRule,
  disableAvailabilityShare,
  enableAvailabilityShare,
  fetchAvailabilityBookings,
  fetchAvailabilitySettings,
  fetchAvailabilitySlots,
  fetchVisibilityRules,
  updateAvailabilitySettings,
} from "@/lib/availability/client";
import {
  bookingShareUrl,
  formatPriceCents,
  formatSlotRange,
  validatePriceAmount,
} from "@/lib/availability/format";
import type {
  AvailabilityBooking,
  AvailabilitySettings as Settings,
  AvailabilitySlot,
  CalendarKind,
  CalendarVisibilityRule,
  VisibilityPolicy,
  VisibilityRuleKind,
  VisibilityRuleType,
} from "@/lib/availability/types";
import { visibilityLabelKey } from "@/lib/availability/visibility";
import { fetchCalendarFilterOptions } from "@/lib/calendar/fetch";
import { detectMeetingProvider, isValidMeetingUrl, meetingProviderLabel } from "@/lib/calendar/meetingUrl";
import { WorkingHoursCard } from "./WorkingHoursCard";

const DAYS_AHEAD = 14;

function windowRange(): { from: string; to: string } {
  const from = new Date();
  from.setHours(0, 0, 0, 0);
  const to = new Date(from);
  to.setDate(to.getDate() + DAYS_AHEAD);
  to.setHours(23, 59, 59, 999);
  return { from: from.toISOString(), to: to.toISOString() };
}

function defaultDateTimeInputs(): { start: string; end: string } {
  const start = new Date();
  start.setDate(start.getDate() + 1);
  start.setHours(10, 0, 0, 0);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  const fmt = (d: Date) =>
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  return { start: fmt(start), end: fmt(end) };
}

export function AvailabilitySettings() {
  const t = useTranslations("availability");
  const locale = useLocale();
  const confirm = useConfirm();

  const [loading, setLoading] = useState(true);
  const [apiMissing, setApiMissing] = useState(false);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [rules, setRules] = useState<CalendarVisibilityRule[]>([]);
  const [slots, setSlots] = useState<AvailabilitySlot[]>([]);
  const [bookings, setBookings] = useState<AvailabilityBooking[]>([]);
  const [people, setPeople] = useState<{ id: string; label: string }[]>([]);
  const [saving, setSaving] = useState(false);
  const [sharePending, setSharePending] = useState(false);

  // Visibility rule form
  const [ruleType, setRuleType] = useState<VisibilityRuleType>("allow");
  const [ruleKind, setRuleKind] = useState<VisibilityRuleKind>("all");
  const [rulePersonId, setRulePersonId] = useState("");
  const [ruleUserInput, setRuleUserInput] = useState("");
  const [addingRule, setAddingRule] = useState(false);

  // New slot form
  const defaults = useMemo(defaultDateTimeInputs, []);
  const [slotStart, setSlotStart] = useState(defaults.start);
  const [slotEnd, setSlotEnd] = useState(defaults.end);
  const [slotKind, setSlotKind] = useState<CalendarKind>("work");
  const [slotTitle, setSlotTitle] = useState("");
  const [slotLocation, setSlotLocation] = useState("");
  const [slotMeetingUrl, setSlotMeetingUrl] = useState("");
  const [slotPrice, setSlotPrice] = useState("");
  const [slotCurrency, setSlotCurrency] = useState("USD");
  const [creatingSlot, setCreatingSlot] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const range = windowRange();
      const [sRes, rulesRes, slRes, bkRes, opts] = await Promise.all([
        fetchAvailabilitySettings(),
        fetchVisibilityRules(),
        fetchAvailabilitySlots({ ...range, status: "open" }),
        fetchAvailabilityBookings({ ...range, status: "confirmed" }),
        fetchCalendarFilterOptions(),
      ]);

      if (opts?.people) {
        setPeople(
          opts.people
            .map((p) => ({ id: p.id, label: p.name?.trim() || p.email }))
            .sort((a, b) => a.label.localeCompare(b.label)),
        );
      }

      if (!sRes.ok) {
        if (sRes.status === 404 || sRes.status === 501) {
          setApiMissing(true);
        } else {
          toast.error(sRes.error || t("loadError"));
        }
        return;
      }

      setApiMissing(false);
      setSettings(sRes.data);
      if (rulesRes.ok && Array.isArray(rulesRes.data)) setRules(rulesRes.data);
      if (slRes.ok && Array.isArray(slRes.data)) setSlots(slRes.data);
      if (bkRes.ok && Array.isArray(bkRes.data)) setBookings(bkRes.data);
    } catch {
      setApiMissing(true);
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  const visibilityItems: Record<VisibilityPolicy, ReactNode> = useMemo(
    () => ({
      private: t("visibilityPrivate"),
      org: t("visibilityOrganization"),
      link: t("visibilityLink"),
      allowlist: t("visibilityAllowlist"),
    }),
    [t],
  );

  const kindItems: Record<CalendarKind, ReactNode> = useMemo(
    () => ({
      work: t("kindWork"),
      fun: t("kindFun"),
    }),
    [t],
  );

  const ruleTypeItems: Record<VisibilityRuleType, ReactNode> = useMemo(
    () => ({
      allow: t("addAllowRule"),
      block: t("addBlockRule"),
    }),
    [t],
  );

  const ruleKindItems: Record<VisibilityRuleKind, ReactNode> = useMemo(
    () => ({
      all: t("ruleScopeAll"),
      work: t("kindWork"),
      fun: t("kindFun"),
    }),
    [t],
  );

  const personItems: Record<string, ReactNode> = useMemo(
    () => Object.fromEntries(people.map((p) => [p.id, p.label])),
    [people],
  );

  const handleSaveSettings = async () => {
    if (!settings) return;
    setSaving(true);
    try {
      const res = await updateAvailabilitySettings({ visibilityMode: settings.visibilityMode });
      if (!res.ok) {
        toast.error(res.error || t("saveError"));
        return;
      }
      setSettings(res.data);
      toast.success(t("saveSuccess"));
    } catch {
      toast.error(t("saveError"));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleShare = async (enabled: boolean) => {
    setSharePending(true);
    try {
      const res = enabled ? await enableAvailabilityShare() : await disableAvailabilityShare();
      if (!res.ok) {
        toast.error(res.error || t("saveError"));
        return;
      }
      setSettings(res.data);
    } catch {
      toast.error(t("saveError"));
    } finally {
      setSharePending(false);
    }
  };

  const handleRotateShare = async () => {
    setSharePending(true);
    try {
      const res = await enableAvailabilityShare({ rotate: true });
      if (!res.ok) {
        toast.error(res.error || t("saveError"));
        return;
      }
      setSettings(res.data);
      toast.success(t("linkRotated"));
    } catch {
      toast.error(t("saveError"));
    } finally {
      setSharePending(false);
    }
  };

  const handleAddRule = async () => {
    const subjectUserId = rulePersonId.trim() || ruleUserInput.trim();
    if (!subjectUserId) return;
    setAddingRule(true);
    try {
      const res = await createVisibilityRule({
        ruleType,
        subjectUserId,
        kind: ruleKind,
      });
      if (!res.ok) {
        toast.error(res.error || t("ruleAddError"));
        return;
      }
      setRules((prev) => [...prev, res.data]);
      setRulePersonId("");
      setRuleUserInput("");
      toast.success(t("ruleAdded"));
    } catch {
      toast.error(t("ruleAddError"));
    } finally {
      setAddingRule(false);
    }
  };

  const handleRemoveRule = async (id: string) => {
    try {
      const res = await deleteVisibilityRule(id);
      if (!res.ok) {
        toast.error(res.error || t("ruleRemoveError"));
        return;
      }
      setRules((prev) => prev.filter((r) => r.id !== id));
      toast.success(t("ruleRemoved"));
    } catch {
      toast.error(t("ruleRemoveError"));
    }
  };

  const handleCreateSlot = async () => {
    const start = new Date(slotStart);
    const end = new Date(slotEnd);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
      toast.error(t("slotRangeInvalid"));
      return;
    }
    const price = validatePriceAmount(slotPrice);
    if (price === "invalid") {
      toast.error(t("priceInvalid"));
      return;
    }
    const trimmedMeetingUrl = slotMeetingUrl.trim();
    if (trimmedMeetingUrl && !isValidMeetingUrl(trimmedMeetingUrl)) {
      toast.error(t("slotMeetingUrlInvalid"));
      return;
    }

    const priceAmountCents = price !== null ? Math.round(price * 100) : null;
    const normalizedCurrency =
      priceAmountCents !== null ? (slotCurrency.trim().toUpperCase() || "USD") : null;

    setCreatingSlot(true);
    try {
      const res = await createAvailabilitySlot({
        startsAt: start.toISOString(),
        endsAt: end.toISOString(),
        kind: slotKind,
        title: slotTitle.trim() || null,
        location: slotLocation.trim() || null,
        meetingUrl: trimmedMeetingUrl || null,
        priceAmountCents,
        priceCurrency: normalizedCurrency,
      });
      if (!res.ok) {
        toast.error(res.error || t("slotCreateError"));
        return;
      }
      setSlots((prev) =>
        [...prev, res.data].sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
      );
      setSlotTitle("");
      setSlotLocation("");
      setSlotMeetingUrl("");
      setSlotPrice("");
      toast.success(t("slotCreated"));
    } catch {
      toast.error(t("slotCreateError"));
    } finally {
      setCreatingSlot(false);
    }
  };

  const handleDeleteSlot = async (id: string) => {
    const ok = await confirm({
      title: t("deleteSlotTitle"),
      message: t("deleteSlotBody"),
      confirmLabel: t("deleteSlotConfirm"),
      destructive: true,
    });
    if (!ok) return;
    try {
      const res = await deleteAvailabilitySlot(id);
      if (!res.ok) {
        toast.error(res.error || t("slotDeleteError"));
        return;
      }
      setSlots((prev) => prev.filter((s) => s.id !== id));
      toast.success(t("slotDeleted"));
    } catch {
      toast.error(t("slotDeleteError"));
    }
  };

  const handleCancelBooking = async (id: string) => {
    const ok = await confirm({
      title: t("cancelBookingTitle"),
      message: t("cancelBookingBody"),
      confirmLabel: t("cancelBookingConfirm"),
      destructive: true,
    });
    if (!ok) return;
    try {
      const res = await cancelAvailabilityBooking(id);
      if (!res.ok) {
        toast.error(res.error || t("bookingCancelError"));
        return;
      }
      setBookings((prev) => prev.filter((b) => b.id !== id));
      const range = windowRange();
      const slRes = await fetchAvailabilitySlots({ ...range, status: "open" });
      if (slRes.ok && Array.isArray(slRes.data)) {
        setSlots(slRes.data);
      }
      toast.success(t("bookingCancelled"));
    } catch {
      toast.error(t("bookingCancelError"));
    }
  };

  const resolvedShareUrl = useMemo(() => {
    if (!settings?.shareEnabled || !settings.shareToken) return null;
    if (typeof window !== "undefined") {
      return bookingShareUrl(window.location.origin, settings.shareToken);
    }
    return settings.shareUrl;
  }, [settings]);

  const handleCopyShareUrl = async () => {
    if (!resolvedShareUrl) return;
    try {
      await navigator.clipboard.writeText(resolvedShareUrl);
      toast.success(t("linkCopied"));
    } catch {
      toast.error(t("linkCopyFailed"));
    }
  };

  return (
    <div className="space-y-8 max-w-3xl">
      <div>
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-semibold">{t("title")}</h2>
          <InfoBubble text={t("subtitle")} align="start" />
        </div>
        <p className="text-sm text-muted-foreground mt-1">{t("notifyHint")}</p>
      </div>

      {/* Working hours is isolated so an availability error never blocks it */}
      <WorkingHoursCard />

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground py-4">
          <Loader2 className="h-4 w-4 animate-spin" />
          {t("loading")}
        </div>
      ) : apiMissing || !settings ? (
        <div className="rounded-lg border border-dashed p-6 space-y-2 max-w-2xl">
          <h3 className="text-base font-semibold flex items-center gap-2">
            <CalendarClock className="h-5 w-5" />
            {t("title")}
          </h3>
          <p className="text-sm text-muted-foreground">{t("apiPending")}</p>
        </div>
      ) : (
        <>
          {/* Visibility & Allow/Block rules */}
          <section className="rounded-xl border bg-card p-6 space-y-5">
            <div className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-primary" />
              <div>
                <h3 className="font-semibold">{t("visibilityTitle")}</h3>
                <p className="text-xs text-muted-foreground">{t("visibilityHint")}</p>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>{t("visibilityPolicy")}</Label>
                <Select
                  items={visibilityItems}
                  value={settings.visibilityMode}
                  onValueChange={(v) => {
                    if (v) setSettings({ ...settings, visibilityMode: v as VisibilityPolicy });
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(["private", "org", "link", "allowlist"] as VisibilityPolicy[]).map((mode) => (
                      <SelectItem key={mode} value={mode}>
                        {t(visibilityLabelKey(mode))}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="button" onClick={() => void handleSaveSettings()} disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {t("saveSettings")}
              </Button>
            </div>

            {/* Allow / Block rules */}
            <div className="border-t pt-4 space-y-3">
              <div>
                <Label>{t("allowList")} / {t("blockList")}</Label>
                <p className="text-xs text-muted-foreground">{t("blockListHint")}</p>
              </div>

              <div className="grid sm:grid-cols-[auto_auto_1fr_auto] gap-2 items-center">
                <Select
                  items={ruleTypeItems}
                  value={ruleType}
                  onValueChange={(v) => {
                    if (v) setRuleType(v as VisibilityRuleType);
                  }}
                >
                  <SelectTrigger className="w-full sm:w-28">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="allow">{t("addAllowRule")}</SelectItem>
                    <SelectItem value="block">{t("addBlockRule")}</SelectItem>
                  </SelectContent>
                </Select>

                <Select
                  items={ruleKindItems}
                  value={ruleKind}
                  onValueChange={(v) => {
                    if (v) setRuleKind(v as VisibilityRuleKind);
                  }}
                >
                  <SelectTrigger className="w-full sm:w-28">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t("ruleScopeAll")}</SelectItem>
                    <SelectItem value="work">{t("kindWork")}</SelectItem>
                    <SelectItem value="fun">{t("kindFun")}</SelectItem>
                  </SelectContent>
                </Select>

                {people.length > 0 ? (
                  <Select
                    items={personItems}
                    value={rulePersonId}
                    onValueChange={(v) => setRulePersonId(v ?? "")}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder={t("pickPersonPlaceholder")} />
                    </SelectTrigger>
                    <SelectContent>
                      {people.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input
                    value={ruleUserInput}
                    onChange={(e) => setRuleUserInput(e.target.value)}
                    placeholder={t("userIdPlaceholder")}
                  />
                )}

                <Button
                  type="button"
                  variant="secondary"
                  disabled={addingRule || (!rulePersonId && !ruleUserInput.trim())}
                  onClick={() => void handleAddRule()}
                >
                  {addingRule ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                </Button>
              </div>

              {rules.length === 0 ? (
                <p className="text-xs text-muted-foreground">{t("noVisibilityRules")}</p>
              ) : (
                <ul className="space-y-1.5">
                  {rules.map((rule) => (
                    <li
                      key={rule.id}
                      className="flex items-center justify-between gap-2 text-xs rounded-md border px-3 py-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Badge
                          variant={rule.ruleType === "block" ? "destructive" : "secondary"}
                          className="text-xs shrink-0"
                        >
                          {rule.ruleType === "block" ? t("addBlockRule") : t("addAllowRule")}
                        </Badge>
                        <Badge variant="outline" className="text-xs shrink-0">
                          {rule.kind === "all"
                            ? t("ruleScopeAll")
                            : rule.kind === "fun"
                              ? t("kindFun")
                              : t("kindWork")}
                        </Badge>
                        <span className="truncate font-medium">
                          {rule.subject.name?.trim() || rule.subject.email}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="text-muted-foreground hover:text-destructive shrink-0"
                        onClick={() => void handleRemoveRule(rule.id)}
                        aria-label={t("deleteSlotConfirm")}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          {/* Share link */}
          <section className="rounded-xl border bg-card p-6 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <Link2 className="h-5 w-5 text-primary" />
                <div>
                  <h3 className="font-semibold">{t("shareTitle")}</h3>
                  <p className="text-xs text-muted-foreground">{t("shareHint")}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Label htmlFor="avail-share-enabled" className="text-xs">
                  {t("shareEnabled")}
                </Label>
                <Switch
                  id="avail-share-enabled"
                  checked={settings.shareEnabled}
                  disabled={sharePending}
                  onCheckedChange={(v) => void handleToggleShare(v)}
                />
              </div>
            </div>

            {resolvedShareUrl ? (
              <div className="flex flex-wrap items-center gap-2">
                <Input readOnly value={resolvedShareUrl} className="font-mono text-xs flex-1 min-w-60" />
                <Button type="button" variant="outline" size="sm" onClick={() => void handleCopyShareUrl()}>
                  <Copy className="h-3.5 w-3.5" />
                  {t("copyLink")}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={sharePending}
                  onClick={() => void handleRotateShare()}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  {t("rotateLink")}
                </Button>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">{t("shareSaveFirst")}</p>
            )}
          </section>

          {/* Open slots */}
          <section className="rounded-xl border bg-card p-6 space-y-4">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-5 w-5 text-primary" />
              <div>
                <h3 className="font-semibold">{t("slotsTitle")}</h3>
                <p className="text-xs text-muted-foreground">{t("slotsHint")}</p>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 rounded-lg border p-4 bg-muted/20">
              <div className="space-y-1">
                <Label htmlFor="slot-start">{t("slotStart")}</Label>
                <Input
                  id="slot-start"
                  type="datetime-local"
                  value={slotStart}
                  onChange={(e) => setSlotStart(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="slot-end">{t("slotEnd")}</Label>
                <Input
                  id="slot-end"
                  type="datetime-local"
                  value={slotEnd}
                  onChange={(e) => setSlotEnd(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>{t("slotKind")}</Label>
                <Select
                  items={kindItems}
                  value={slotKind}
                  onValueChange={(v) => {
                    if (v) setSlotKind(v as CalendarKind);
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="work">{t("kindWork")}</SelectItem>
                    <SelectItem value="fun">{t("kindFun")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="slot-title">{t("slotTitle")}</Label>
                <Input
                  id="slot-title"
                  value={slotTitle}
                  onChange={(e) => setSlotTitle(e.target.value)}
                  placeholder={t("slotTitlePlaceholder")}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="slot-location">{t("slotLocation")}</Label>
                <Input
                  id="slot-location"
                  value={slotLocation}
                  onChange={(e) => setSlotLocation(e.target.value)}
                  placeholder={t("locationPlaceholder")}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="slot-meeting-url">{t("slotMeetingUrl")}</Label>
                <Input
                  id="slot-meeting-url"
                  type="url"
                  value={slotMeetingUrl}
                  onChange={(e) => setSlotMeetingUrl(e.target.value)}
                  placeholder={t("slotMeetingUrlPlaceholder")}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="slot-price">{t("slotPrice")}</Label>
                <Input
                  id="slot-price"
                  type="number"
                  min="0"
                  step="0.01"
                  value={slotPrice}
                  onChange={(e) => setSlotPrice(e.target.value)}
                  placeholder="0"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="slot-currency">{t("currency")}</Label>
                <Input
                  id="slot-currency"
                  maxLength={3}
                  value={slotCurrency}
                  onChange={(e) => setSlotCurrency(e.target.value.toUpperCase())}
                />
              </div>
              <div className="sm:col-span-2 flex justify-end">
                <Button type="button" onClick={() => void handleCreateSlot()} disabled={creatingSlot}>
                  {creatingSlot ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                  {t("addSlot")}
                </Button>
              </div>
            </div>

            {slots.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("noSlots")}</p>
            ) : (
              <ul className="divide-y rounded-lg border">
                {slots.map((slot) => {
                  const price = formatPriceCents(slot.priceAmountCents, slot.priceCurrency, locale);
                  const provider = slot.meetingUrl ? detectMeetingProvider(slot.meetingUrl) : null;
                  return (
                    <li key={slot.id} className="flex items-center justify-between gap-3 p-3 text-sm">
                      <div className="min-w-0 space-y-0.5">
                        <div className="font-medium flex flex-wrap items-center gap-2">
                          <span>{formatSlotRange(slot.startsAt, slot.endsAt, locale)}</span>
                          {slot.title ? <span className="text-muted-foreground">· {slot.title}</span> : null}
                          <Badge variant="outline" className="text-xs">
                            {slot.kind === "fun" ? t("kindFun") : t("kindWork")}
                          </Badge>
                          {price ? <Badge variant="secondary" className="text-xs">{price}</Badge> : null}
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                          {slot.location ? (
                            <span className="inline-flex items-center gap-1 truncate">
                              <MapPin className="h-3 w-3 shrink-0" />
                              {slot.location}
                            </span>
                          ) : null}
                          {slot.meetingUrl ? (
                            <a
                              href={slot.meetingUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-primary hover:underline"
                            >
                              <Video className="h-3 w-3 shrink-0" />
                              <span>{provider ? meetingProviderLabel(provider) : t("joinMeeting")}</span>
                            </a>
                          ) : null}
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => void handleDeleteSlot(slot.id)}
                        aria-label={t("deleteSlotConfirm")}
                      >
                        <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
                      </Button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Upcoming bookings */}
          <section className="rounded-xl border bg-card p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-primary" />
              <div>
                <h3 className="font-semibold">{t("bookingsTitle")}</h3>
                <p className="text-xs text-muted-foreground">{t("bookingsHint")}</p>
              </div>
            </div>

            {bookings.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("noBookings")}</p>
            ) : (
              <ul className="divide-y rounded-lg border">
                {bookings.map((b) => {
                  const price = formatPriceCents(b.priceAmountCents, b.priceCurrency, locale);
                  const otherParty = b.guest?.name?.trim() || b.guest?.email || b.host?.name?.trim() || b.host?.email;
                  return (
                    <li key={b.id} className="flex items-center justify-between gap-3 p-3 text-sm">
                      <div className="min-w-0 space-y-0.5">
                        <div className="font-medium flex flex-wrap items-center gap-2">
                          <span>{formatSlotRange(b.startsAt, b.endsAt, locale)}</span>
                          <Badge variant="outline" className="text-xs">
                            {b.kind === "fun" ? t("kindFun") : t("kindWork")}
                          </Badge>
                          {price ? <Badge variant="secondary" className="text-xs">{price}</Badge> : null}
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                          {otherParty ? <span>{otherParty}</span> : null}
                          {b.location ? (
                            <span className="inline-flex items-center gap-1 truncate">
                              <MapPin className="h-3 w-3 shrink-0" />
                              {b.location}
                            </span>
                          ) : null}
                          {b.meetingUrl ? (
                            <a
                              href={b.meetingUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-primary hover:underline"
                            >
                              <Video className="h-3 w-3 shrink-0" />
                              <span>{t("joinMeeting")}</span>
                            </a>
                          ) : null}
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => void handleCancelBooking(b.id)}
                      >
                        {t("cancelBooking")}
                      </Button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
