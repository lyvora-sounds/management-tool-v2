"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/apiClient";
import { Sparkles, Key, CheckCircle2, AlertCircle, Save, Loader2, Server, ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { AiProvider, PROVIDER_BASE_URLS, PROVIDER_DEFAULT_MODELS } from "@/lib/ai/types";
import { InfoBubble } from "@/components/Shared/InfoBubble/InfoBubble";
import { ActivateKikiDialog } from "@/components/Kiki/ActivateKikiDialog";
import { KikiSummarySetting } from "./KikiSummarySetting";
import { McpSettings } from "./McpSettings";

const PROVIDERS: {
  id: AiProvider;
  name: string;
  badge: string;
  descriptionKey:
    | "providerOpenaiDesc"
    | "providerClaudeDesc"
    | "providerGeminiDesc"
    | "providerDeepseekDesc"
    | "providerGrokDesc"
    | "providerKimiDesc"
    | "providerCustomDesc";
  keyPlaceholder: string;
}[] = [
  {
    id: "openai",
    name: "OpenAI",
    badge: "GPT-4o, GPT-4o-mini",
    descriptionKey: "providerOpenaiDesc",
    keyPlaceholder: "sk-proj-...",
  },
  {
    id: "claude",
    name: "Anthropic Claude",
    badge: "Claude 3.5 / 3.7 Sonnet",
    descriptionKey: "providerClaudeDesc",
    keyPlaceholder: "sk-ant-...",
  },
  {
    id: "gemini",
    name: "Google Gemini",
    badge: "Gemini 2.0 Flash, 1.5 Pro",
    descriptionKey: "providerGeminiDesc",
    keyPlaceholder: "AIzaSy...",
  },
  {
    id: "deepseek",
    name: "DeepSeek",
    badge: "DeepSeek-V3 / R1 (Chat)",
    descriptionKey: "providerDeepseekDesc",
    keyPlaceholder: "sk-...",
  },
  {
    id: "grok",
    name: "xAI Grok",
    badge: "Grok 2",
    descriptionKey: "providerGrokDesc",
    keyPlaceholder: "xai-...",
  },
  {
    id: "kimi",
    name: "Kimi / Moonshot AI",
    badge: "Moonshot-v1",
    descriptionKey: "providerKimiDesc",
    keyPlaceholder: "sk-...",
  },
  {
    id: "custom",
    name: "Custom / Ollama / Local",
    badge: "OpenAI-Compatible",
    descriptionKey: "providerCustomDesc",
    keyPlaceholder: "sk-...",
  },
];

/** 12 400 -> "12k", 1 530 000 -> "1.5M": the status line only needs the order of magnitude. */
function formatTokens(tokens: number): string {
  if (tokens >= 1_000_000) return `${(tokens / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (tokens >= 1_000) return `${Math.round(tokens / 1_000)}k`;
  return String(tokens);
}

/**
 * Everything about Kiki in one place: whether it is on (and what it has used this month), the key it runs on, the
 * rarely touched options folded away, the ticket summary switch, and how to use Kiki from other apps (MCP).
 */
export function KikiSettings() {
  const t = useTranslations("settings");
  const tCommon = useTranslations("common");
  const [provider, setProvider] = useState<AiProvider>("openai");
  const [apiKey, setApiKey] = useState("");
  const [maskedApiKey, setMaskedApiKey] = useState("");
  const [hasApiKey, setHasApiKey] = useState(false);
  const [model, setModel] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [voiceLanguage, setVoiceLanguage] = useState("es-ES");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [activating, setActivating] = useState(false);
  const [usageTokens, setUsageTokens] = useState<number | null>(null);

  const fetchUsage = async () => {
    try {
      const res = await apiFetch("/api/settings/ai/usage");
      if (!res.ok) return;
      const data = (await res.json()) as { tokensIn: number; tokensOut: number };
      setUsageTokens(data.tokensIn + data.tokensOut);
    } catch {
      /* the figure is a nicety: without it the status simply omits it */
    }
  };

  const refresh = async () => {
    await Promise.all([fetchSettings(), fetchUsage()]);
  };

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchSettings = async () => {
    try {
      const res = await apiFetch("/api/settings/ai");
      if (res.ok) {
        const data = await res.json();
        setProvider(data.provider || "openai");
        setHasApiKey(data.hasApiKey);
        setMaskedApiKey(data.maskedApiKey || "");
        setModel(data.model || "");
        setBaseUrl(data.baseUrl || "");
        setVoiceLanguage(data.voiceLanguage || "es-ES");
      }
    } catch {
      toast.error(t("loadError"));
    } finally {
      setLoading(false);
    }
  };

  const handleProviderChange = (newProvider: AiProvider) => {
    setProvider(newProvider);
    setModel("");
    if (newProvider !== "custom") {
      setBaseUrl(PROVIDER_BASE_URLS[newProvider] || "");
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch("/api/settings/ai", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider,
          apiKey: apiKey || (hasApiKey ? maskedApiKey : ""),
          // Vacío = modelo por defecto de la app; no se guarda el valor por defecto como si fuera una elección.
          model: model.trim() || null,
          baseUrl: baseUrl.trim() || null,
          voiceLanguage,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setHasApiKey(data.hasApiKey);
        setMaskedApiKey(data.maskedApiKey);
        setApiKey("");
        toast.success(t("saveSuccess"));
      } else {
        toast.error(data.message || data.error || t("saveError"));
      }
    } catch {
      toast.error(tCommon("connectionError"));
    } finally {
      setSaving(false);
    }
  };

  const selectedProviderMeta = PROVIDERS.find((p) => p.id === provider);
  const providerName =
    selectedProviderMeta?.id === "custom"
      ? t("providerCustom")
      : selectedProviderMeta?.name;


  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]">
        <Loader2 className="animate-spin text-muted-foreground" size={28} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section aria-label={t("kikiStatusLabel")} data-testid="kiki-status" className="rounded-xl border bg-card p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className={`p-2 rounded-lg ${hasApiKey ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" : "bg-amber-500/10 text-amber-600 dark:text-amber-400"}`}>
              {hasApiKey ? <CheckCircle2 size={20} aria-hidden /> : <AlertCircle size={20} aria-hidden />}
            </div>
            <div className="min-w-0">
              <p className="text-base font-semibold" data-testid="kiki-status-title">
                {hasApiKey ? t("kikiReady") : t("kikiNotOn")}
              </p>
              <p className="text-sm text-muted-foreground">
                {hasApiKey
                  ? [providerName, usageTokens !== null ? t("kikiTokensThisMonth", { tokens: formatTokens(usageTokens) }) : null].filter(Boolean).join(" · ")
                  : t("kikiNotOnHint")}
              </p>
            </div>
          </div>
          {!hasApiKey && (
            <Button type="button" onClick={() => setActivating(true)} className="gap-2">
              <Sparkles size={16} aria-hidden />
              <span>{t("kikiTurnOn")}</span>
            </Button>
          )}
        </div>
        <ActivateKikiDialog open={activating} onOpenChange={setActivating} onActivated={() => void refresh()} />
      </section>

      <form onSubmit={handleSave} className="space-y-6">
        {/* AI Configuration Card */}
        <div className="rounded-xl border bg-card p-6 space-y-6 shadow-sm">
          <div className="flex items-center justify-between pb-4 border-b">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-primary/10 text-primary">
                <Sparkles size={20} />
              </div>
              <div className="flex items-center gap-1.5">
                <h2 className="text-lg font-semibold">{t("aiProviderTitle")}</h2>
                <InfoBubble text={t("aiProviderDesc")} align="start" />
              </div>
            </div>
            <div className="flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
              <ShieldCheck size={16} />
              <span>{t("personalEncryption")}</span>
            </div>
          </div>

          <div className="grid gap-4">
            {/* Provider Selector */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5">
                <Label className="text-sm font-medium">{t("aiProvider")}</Label>
                {selectedProviderMeta && (
                  <InfoBubble text={t(selectedProviderMeta.descriptionKey)} align="start" />
                )}
              </div>
              <Select
                value={provider}
                onValueChange={(v) => handleProviderChange(v as AiProvider)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PROVIDERS.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-medium">
                          {p.id === "custom" ? t("providerCustom") : p.name}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {p.badge}
                        </span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {/* API Key Input */}
            <div className="space-y-2 sm:col-span-2">
              <div className="flex items-center gap-1.5">
                <Label className="text-sm font-medium flex items-center gap-1.5">
                  <Key size={14} />
                  <span>{t("apiKey", { name: providerName ?? "" })}</span>
                </Label>
                {hasApiKey ? (
                  <CheckCircle2 size={14} className="text-emerald-600 shrink-0" aria-hidden />
                ) : (
                  <AlertCircle size={14} className="text-amber-600 dark:text-amber-400 shrink-0" aria-hidden />
                )}
                <InfoBubble
                  text={
                    hasApiKey
                      ? t("keyActive", { masked: maskedApiKey })
                      : t("keyNeeded")
                  }
                  align="start"
                />
              </div>
              <Input
                data-guide="ai-key"
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={
                  hasApiKey
                    ? t("keyPlaceholderChange", { masked: maskedApiKey })
                    : selectedProviderMeta?.keyPlaceholder || t("keyPlaceholder")
                }
              />
            </div>
          </div>
        </div>

        <details className="rounded-xl border bg-card shadow-sm" open={provider === "custom"} data-testid="kiki-advanced">
          <summary className="cursor-pointer select-none px-6 py-4 text-sm font-semibold">{t("kikiAdvanced")}</summary>
          <div className="grid gap-4 border-t p-6 sm:grid-cols-2">
            {/* Model Name */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5">
                <Label className="text-sm font-medium">{t("model")}</Label>
                <InfoBubble
                  text={`${t("modelDefault")} ${PROVIDER_DEFAULT_MODELS[provider]}`}
                  align="start"
                />
              </div>
              <Input
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder={PROVIDER_DEFAULT_MODELS[provider]}
              />
            </div>
            {/* Custom Base URL (if custom or needed) */}
            {(provider === "custom" || baseUrl) && (
              <div className="space-y-2">
                <div className="flex items-center gap-1.5">
                  <Label className="text-sm font-medium flex items-center gap-1.5">
                    <Server size={14} />
                    <span>{t("customEndpoint")}</span>
                  </Label>
                  <InfoBubble text={t("customEndpointHint")} align="start" />
                </div>
                <Input
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  placeholder={t("customEndpointPlaceholder")}
                />
              </div>
            )}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5">
                <Label className="text-sm font-medium">{t("voiceLanguage")}</Label>
                <InfoBubble text={t("voiceDesc")} align="start" />
              </div>
              <Select value={voiceLanguage} onValueChange={(v) => setVoiceLanguage(v ?? "es-ES")}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="es-ES">🇪🇸 {tCommon("spanish")} (es-ES)</SelectItem>
                  <SelectItem value="en-US">🇺🇸 {tCommon("english")} (en-US)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </details>

        <div className="flex justify-end">
          <Button type="submit" disabled={saving} className="gap-2 px-6">
            {saving ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Save size={16} />
            )}
            <span>{t("saveChanges")}</span>
          </Button>
        </div>
      </form>
      <KikiSummarySetting />
      <section aria-labelledby="kiki-other-apps" className="space-y-4">
        <div className="space-y-1">
          <h2 id="kiki-other-apps" className="text-lg font-semibold">{t("kikiOtherApps")}</h2>
          <p className="text-sm text-muted-foreground">{t("kikiOtherAppsDesc")}</p>
        </div>
        <McpSettings />
      </section>
    </div>
  );
}
