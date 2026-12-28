"use client";

import { useEffect, useState } from "react";
import { KeyRound, Loader2 } from "lucide-react";
import { ClaudeLogo } from "@/components/Shared/ClaudeLogo";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { apiFetch } from "@/lib/apiClient";
import { Button } from "@/components/ui/button";
import { ChoiceSelect } from "@/components/ui/choice-select";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { InfoBubble } from "@/components/Shared/InfoBubble/InfoBubble";
import type { ClaudeAgentSettingsView } from "@/lib/claudeAgent";
import { ClaudeAccessList } from "./ClaudeAccessList";

type MyKey = { hasKey: boolean; keyHint: string | null };
const MODELS = ["claude-haiku-5-5", "claude-sonnet-5-5", "claude-opus-5-5"] as const;
const MODEL_LABELS: Record<(typeof MODELS)[number], string> = {
  "claude-haiku-5-5": "Claude Haiku 5.5",
  "claude-sonnet-5-5": "Claude Sonnet 5.5",
  "claude-opus-5-5": "Claude Opus 5.5",
};

async function failure(response: Response, fallback: string) {
  try {
    const data = (await response.json()) as { message?: unknown };
    return typeof data.message === "string" ? data.message : fallback;
  } catch {
    return fallback;
  }
}

/**
 * The Claude agent of an organization: whether it is on, who pays for it (one key for everyone, or each person's own), the
 * model and the most a run may cost. A key is tried against Anthropic before it is saved and is never shown again.
 */
export function ClaudeAgentSettings({ organizationId }: { organizationId: string }) {
  const t = useTranslations("claude");
  const confirm = useConfirm();
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<ClaudeAgentSettingsView | null>(null);
  const [myKey, setMyKey] = useState<MyKey>({ hasKey: false, keyHint: null });
  const [enabled, setEnabled] = useState(false);
  const [keyMode, setKeyMode] = useState<"organization" | "member">("member");
  const [model, setModel] = useState<(typeof MODELS)[number]>("claude-haiku-5-5");
  const [budget, setBudget] = useState("0.50");
  const [organizationKey, setOrganizationKey] = useState("");
  const [personalKey, setPersonalKey] = useState("");
  const [saving, setSaving] = useState(false);

  const apply = (data: ClaudeAgentSettingsView) => {
    setSettings(data);
    setEnabled(data.enabled);
    setKeyMode(data.keyMode);
    setModel(data.model);
    setBudget((data.perRunBudgetCents / 100).toFixed(2));
  };

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      apiFetch(`/api/organizations/${organizationId}/claude-agent`, { cache: "no-store" }),
      apiFetch("/api/me/claude-key", { cache: "no-store" }),
    ])
      .then(async ([settingsResponse, keyResponse]) => {
        if (!settingsResponse.ok) throw new Error();
        const data = (await settingsResponse.json()) as ClaudeAgentSettingsView;
        const mine = keyResponse.ok ? ((await keyResponse.json()) as MyKey) : { hasKey: false, keyHint: null };
        if (cancelled) return;
        apply(data);
        setMyKey(mine);
      })
      .catch(() => {
        if (!cancelled) toast.error(t("loadError"));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [organizationId]);

  const cents = Math.round(Number(budget) * 100);
  const budgetValid = Number.isFinite(cents) && cents >= 1 && cents <= 500;

  const save = async () => {
    if (!budgetValid) return;
    setSaving(true);
    try {
      const response = await apiFetch(`/api/organizations/${organizationId}/claude-agent`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled, keyMode, model, perRunBudgetCents: cents, ...(organizationKey.trim() && { key: organizationKey.trim() }) }),
      });
      if (!response.ok) {
        toast.error(await failure(response, t("saveError")));
        return;
      }
      apply((await response.json()) as ClaudeAgentSettingsView);
      setOrganizationKey("");
      toast.success(t("saved"));
    } catch {
      toast.error(t("saveError"));
    } finally {
      setSaving(false);
    }
  };

  const removeOrganizationKey = async () => {
    if (!(await confirm({ message: t("removeKeyConfirm") }))) return;
    setSaving(true);
    try {
      const response = await apiFetch(`/api/organizations/${organizationId}/claude-agent/key`, { method: "DELETE" });
      if (!response.ok) {
        toast.error(await failure(response, t("saveError")));
        return;
      }
      apply((await response.json()) as ClaudeAgentSettingsView);
      toast.success(t("keyRemoved"));
    } catch {
      toast.error(t("saveError"));
    } finally {
      setSaving(false);
    }
  };

  const saveMyKey = async () => {
    if (!personalKey.trim()) return;
    setSaving(true);
    try {
      const response = await apiFetch("/api/me/claude-key", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: personalKey.trim() }),
      });
      if (!response.ok) {
        toast.error(await failure(response, t("saveError")));
        return;
      }
      setMyKey((await response.json()) as MyKey);
      setPersonalKey("");
      toast.success(t("saved"));
    } catch {
      toast.error(t("saveError"));
    } finally {
      setSaving(false);
    }
  };

  const removeMyKey = async () => {
    if (!(await confirm({ message: t("removeKeyConfirm") }))) return;
    setSaving(true);
    try {
      const response = await apiFetch("/api/me/claude-key", { method: "DELETE" });
      if (response.ok) {
        setMyKey((await response.json()) as MyKey);
        toast.success(t("keyRemoved"));
      } else {
        toast.error(await failure(response, t("saveError")));
      }
    } catch {
      toast.error(t("saveError"));
    } finally {
      setSaving(false);
    }
  };

  const canManage = settings?.canManage ?? false;
  const personalKeyWanted = settings ? settings.keyMode === "member" : false;

  return (
    <div className="space-y-4 p-4" data-testid="claude-agent-settings">
      <div className="flex items-center gap-2 text-sm font-semibold">
        <ClaudeLogo size={16} className="text-[#D97757]" />
        <span>{t("title")}</span>
        <InfoBubble text={t("hint")} align="start" />
      </div>
      {loading ? <Loader2 className="animate-spin text-muted-foreground" size={16} aria-label={t("loading")} /> : null}

      {!loading && settings ? (
        <>
          {canManage ? (
            <div className="space-y-4">
              <label className="flex items-center justify-between gap-3 rounded-xl border border-foreground/10 bg-card p-3 text-sm">
                <span>
                  <span className="block font-medium">{t("enabled")}</span>
                  <span className="block text-xs text-muted-foreground">{t("enabledHint")}</span>
                </span>
                <Switch checked={enabled} onCheckedChange={setEnabled} disabled={saving} />
              </label>

              <fieldset className="space-y-2" disabled={saving}>
                <legend className="text-xs font-medium text-muted-foreground">{t("whoPays")}</legend>
                {(["organization", "member"] as const).map((mode) => (
                  <label key={mode} className="flex cursor-pointer items-start gap-2 rounded-xl border border-foreground/10 bg-card p-3 text-sm has-[:checked]:border-primary/50 has-[:checked]:bg-primary/5">
                    <input type="radio" name={`claude-key-mode-${organizationId}`} className="mt-1" checked={keyMode === mode} onChange={() => setKeyMode(mode)} />
                    <span>
                      <span className="block font-medium">{t(mode === "organization" ? "modeOrganization" : "modeMember")}</span>
                      <span className="block text-xs text-muted-foreground">{t(mode === "organization" ? "modeOrganizationHint" : "modeMemberHint")}</span>
                    </span>
                  </label>
                ))}
              </fieldset>

              {keyMode === "organization" ? (
                <div className="space-y-2">
                  <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                    <KeyRound size={13} aria-hidden />
                    {settings.hasOrganizationKey ? t("keySaved", { hint: settings.keyHint ?? "" }) : t("keyMissing")}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Input
                      type="password"
                      autoComplete="off"
                      spellCheck={false}
                      className="h-9 min-w-0 flex-1 basis-60 font-mono text-xs"
                      placeholder="sk-ant-..."
                      aria-label={t("organizationKey")}
                      value={organizationKey}
                      onChange={(event) => setOrganizationKey(event.target.value)}
                    />
                    {settings.hasOrganizationKey ? (
                      <Button type="button" size="sm" variant="outline" className="h-9" disabled={saving} onClick={() => void removeOrganizationKey()}>
                        {t("removeKey")}
                      </Button>
                    ) : null}
                  </div>
                  <p className="text-xs text-muted-foreground">{t("keyHelp")}</p>
                </div>
              ) : null}

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1 text-xs font-medium">
                  {t("model")}
                  <ChoiceSelect className="h-9 w-full rounded-md border bg-background px-2 text-sm font-normal" value={model} disabled={saving} onChange={(event) => setModel(event.target.value as (typeof MODELS)[number])}>
                    {MODELS.map((id) => (
                      <option key={id} value={id}>
                        {MODEL_LABELS[id]}
                      </option>
                    ))}
                  </ChoiceSelect>
                </label>
                <label className="space-y-1 text-xs font-medium">
                  {t("budget")}
                  <Input
                    type="number"
                    inputMode="decimal"
                    min={0.01}
                    max={5}
                    step={0.05}
                    className="h-9"
                    value={budget}
                    disabled={saving}
                    aria-invalid={!budgetValid}
                    onChange={(event) => setBudget(event.target.value)}
                  />
                  <span className="block font-normal text-muted-foreground">{budgetValid ? t("budgetHint") : t("budgetInvalid")}</span>
                </label>
              </div>

              <Button type="button" size="sm" onClick={() => void save()} disabled={saving || !budgetValid}>
                {saving ? <Loader2 className="animate-spin" size={14} /> : null}
                {t("save")}
              </Button>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              {settings.enabled ? t(settings.keyMode === "organization" ? "memberSummaryOrganization" : "memberSummaryMember", { model: MODEL_LABELS[settings.model] }) : t("memberSummaryOff")}
            </p>
          )}

          {settings.canManageAccess ? <ClaudeAccessList organizationId={organizationId} /> : null}

          {personalKeyWanted ? (
            <div className="space-y-2 rounded-xl border border-foreground/10 bg-muted/30 p-3">
              <p className="flex items-center gap-1.5 text-xs font-medium">
                <KeyRound size={13} aria-hidden />
                {myKey.hasKey ? t("myKeySaved", { hint: myKey.keyHint ?? "" }) : t("myKeyMissing")}
              </p>
              <div className="flex flex-wrap gap-2">
                <Input
                  type="password"
                  autoComplete="off"
                  spellCheck={false}
                  className="h-9 min-w-0 flex-1 basis-60 font-mono text-xs"
                  placeholder="sk-ant-..."
                  aria-label={t("myKey")}
                  value={personalKey}
                  onChange={(event) => setPersonalKey(event.target.value)}
                />
                <Button type="button" size="sm" className="h-9" disabled={saving || !personalKey.trim()} onClick={() => void saveMyKey()}>
                  {t("saveMyKey")}
                </Button>
                {myKey.hasKey ? (
                  <Button type="button" size="sm" variant="outline" className="h-9" disabled={saving} onClick={() => void removeMyKey()}>
                    {t("removeKey")}
                  </Button>
                ) : null}
              </div>
              <p className="text-xs text-muted-foreground">{t("keyHelp")}</p>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
