"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { apiFetch } from "@/lib/apiClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { AiProvider } from "@/lib/ai/types";

/** Where each provider hands out keys, so the person does not have to search for it. */
const PROVIDERS: { id: AiProvider; name: string; keysUrl: string; placeholder: string }[] = [
  { id: "claude", name: "Claude", keysUrl: "https://console.anthropic.com/settings/keys", placeholder: "sk-ant-..." },
  { id: "openai", name: "OpenAI", keysUrl: "https://platform.openai.com/api-keys", placeholder: "sk-proj-..." },
  { id: "gemini", name: "Gemini", keysUrl: "https://aistudio.google.com/apikey", placeholder: "AIza..." },
  { id: "grok", name: "Grok", keysUrl: "https://console.x.ai", placeholder: "xai-..." },
  { id: "deepseek", name: "DeepSeek", keysUrl: "https://platform.deepseek.com/api_keys", placeholder: "sk-..." },
  { id: "kimi", name: "Kimi", keysUrl: "https://platform.moonshot.cn/console/api-keys", placeholder: "sk-..." },
];
const MAIN = PROVIDERS.slice(0, 3);

type Reason = "invalid_key" | "no_access" | "model_not_found" | "quota" | "invalid_url" | "unavailable" | "rate_limited" | "failed";
/** A key that may still be good: the provider is busy or out of quota, so saving it anyway is the person's call. */
const MAYBE_GOOD: Reason[] = ["quota", "unavailable"];

const REASON_KEY = {
  invalid_key: "errorInvalidKey",
  no_access: "errorNoAccess",
  model_not_found: "errorModelNotFound",
  quota: "errorQuota",
  invalid_url: "errorInvalidUrl",
  unavailable: "errorUnavailable",
  rate_limited: "errorRateLimited",
  failed: "errorFailed",
} as const;

/**
 * Turns Kiki on from wherever the person is: the provider (three recommended), the key, a real try of that key, then
 * it is saved and what they were doing carries on (`onActivated`). The one place that replaces the "go to Settings"
 * notices; the full form (model, address, voice) stays in Settings.
 */
export function ActivateKikiDialog({ open, onOpenChange, onActivated }: { open: boolean; onOpenChange: (open: boolean) => void; onActivated?: () => void }) {
  const t = useTranslations("activateKiki");
  const [provider, setProvider] = useState<AiProvider>("claude");
  const [apiKey, setApiKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState<Reason | null>(null);

  useEffect(() => {
    if (!open) return;
    setApiKey("");
    setReason(null);
  }, [open]);

  const chosen = PROVIDERS.find((item) => item.id === provider) ?? PROVIDERS[0];

  async function save() {
    // Saving must not reset what Settings holds besides the key, so it is read at the moment of saving.
    const current = await apiFetch("/api/settings/ai")
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null);
    const voiceLanguage: string = current?.voiceLanguage || "es-ES";
    const res = await apiFetch("/api/settings/ai", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ provider, apiKey: apiKey.trim(), model: null, baseUrl: null, voiceLanguage }),
    });
    if (!res.ok) throw new Error("save");
    toast.success(t("activated"));
    onOpenChange(false);
    onActivated?.();
  }

  async function activate(skipTest = false) {
    if (!apiKey.trim()) return;
    setBusy(true);
    setReason(null);
    try {
      if (!skipTest) {
        const res = await apiFetch("/api/settings/ai/test", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ provider, apiKey: apiKey.trim() }),
        });
        if (res.status === 429) return setReason("rate_limited");
        const data = (await res.json().catch(() => null)) as { ok: boolean; reason?: Reason } | null;
        if (!res.ok || !data) return setReason("failed");
        if (!data.ok) return setReason(data.reason ?? "failed");
      }
      await save();
    } catch {
      setReason("failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md" data-testid="activate-kiki">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>

        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            void activate();
          }}
        >
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">{t("provider")}</legend>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("provider")}>
              {MAIN.map((item) => (
                <Button key={item.id} type="button" role="radio" aria-checked={provider === item.id} variant={provider === item.id ? "default" : "outline"} size="sm" disabled={busy} onClick={() => setProvider(item.id)}>
                  {item.name}
                </Button>
              ))}
            </div>
            <details className="text-sm" open={!MAIN.some((item) => item.id === provider)}>
              <summary className="cursor-pointer text-muted-foreground">{t("moreProviders")}</summary>
              <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label={t("moreProviders")}>
                {PROVIDERS.slice(3).map((item) => (
                  <Button key={item.id} type="button" role="radio" aria-checked={provider === item.id} variant={provider === item.id ? "default" : "outline"} size="sm" disabled={busy} onClick={() => setProvider(item.id)}>
                    {item.name}
                  </Button>
                ))}
              </div>
            </details>
          </fieldset>

          <label className="flex flex-col gap-1.5 text-sm font-medium">
            {t("keyLabel", { provider: chosen.name })}
            <Input
              type="password"
              value={apiKey}
              onChange={(event) => {
                setApiKey(event.target.value);
                setReason(null);
              }}
              placeholder={chosen.placeholder}
              autoComplete="off"
              spellCheck={false}
              autoFocus
              disabled={busy}
              data-testid="activate-kiki-key"
            />
            <span className="text-xs font-normal text-muted-foreground">
              <a href={chosen.keysUrl} target="_blank" rel="noreferrer noopener" className="underline underline-offset-2">
                {t("getKey", { provider: chosen.name })}
              </a>
              {" · "}
              {t("keyHint")}
            </span>
          </label>

          {reason ? (
            <p role="alert" className="text-sm text-destructive" data-testid="activate-kiki-error">
              {t(REASON_KEY[reason])}
            </p>
          ) : null}

          <DialogFooter>
            {reason && MAYBE_GOOD.includes(reason) ? (
              <Button type="button" variant="outline" disabled={busy} onClick={() => void activate(true)}>
                {t("saveAnyway")}
              </Button>
            ) : null}
            <Button type="button" variant="ghost" disabled={busy} onClick={() => onOpenChange(false)}>
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={busy || !apiKey.trim()}>
              {busy ? <Loader2 className="animate-spin" size={16} /> : null}
              <span>{busy ? t("testing") : t("testAndSave")}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
