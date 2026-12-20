"use client";

import { useEffect, useRef, useState } from "react";
import { apiFetch } from "@/lib/apiClient";
import { Sparkles, Key, CheckCircle2, AlertCircle, Save, Loader2, Server } from "lucide-react";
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
import { AgentTriggerSettings } from "./AgentTriggerSettings";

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

/** True only when the URL overrides the provider's built-in endpoint. */
function isCustomBaseUrl(provider: AiProvider, url: string): boolean {
  const trimmed = url.trim();
  return Boolean(trimmed) && trimmed !== (PROVIDER_BASE_URLS[provider] ?? "");
}

/**
 * Everything about Kiki in one place: whether it is on (and what it has used this month), the key it runs on,
 * optional custom endpoint/model only when custom is used, the ticket summary switch, and MCP setup.
 */
export function KikiSettings() {
  const t = useTranslations("settings");
  const tTrigger = useTranslations("agentTrigger");
  const tCommon = useTranslations("common");
  const [provider, setProvider] = useState<AiProvider>("openai");
  const [apiKey, setApiKey] = useState("");
  const [maskedApiKey, setMaskedApiKey] = useState("");
  const [hasApiKey, setHasApiKey] = useState(false);
  const [model, setModel] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const savedVoiceLanguageRef = useRef("es-ES");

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
        const loadedProvider = (data.provider || "openai") as AiProvider;
        const loadedBaseUrl = typeof data.baseUrl === "string" ? data.baseUrl.trim() : "";
        setProvider(loadedProvider);
        setHasApiKey(data.hasApiKey);
        setMaskedApiKey(data.maskedApiKey || "");
        setModel(data.model || "");
        setBaseUrl(
          loadedProvider === "custom" || isCustomBaseUrl(loadedProvider, loadedBaseUrl)
            ? loadedBaseUrl
            : "",
        );
        savedVoiceLanguageRef.current = data.voiceLanguage || "es-ES";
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
      setBaseUrl("");
    }
  };

  const showCustomEndpoint = provider === "custom" || isCustomBaseUrl(provider, baseUrl);
  const showCustomModel = provider === "custom";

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
          // Empty = app default model; only custom endpoints accept a free-text model.
          model: showCustomModel ? model.trim() || null : null,
          baseUrl: showCustomEndpoint ? baseUrl.trim() || null : null,
          voiceLanguage: savedVoiceLanguageRef.current,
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

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]">
        <Loader2 className="animate-spin text-muted-foreground" size={28} />
      </div>
    );
  }

  const providerLabel =
    selectedProviderMeta?.id === "custom" ? t("providerCustom") : selectedProviderMeta?.name;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:items-start">
        <form onSubmit={handleSave} className="min-w-0 overflow-hidden rounded-xl border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5">
            <div className="flex items-center gap-2">
              <div className="rounded-md bg-primary/10 p-1.5 text-primary">
                <Sparkles size={15} />
              </div>
              <div className="flex items-center gap-1.5">
                <h2 className="text-sm font-semibold">{t("aiProviderTitle")}</h2>
                <InfoBubble text={t("aiProviderDesc")} align="start" />
              </div>
            </div>

            <div
              aria-label={t("kikiStatusLabel")}
              data-testid="kiki-status"
              className="flex flex-wrap items-center gap-2"
            >
              <div className="flex items-center gap-1.5 text-xs">
                {hasApiKey ? (
                  <CheckCircle2 size={14} className="shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden />
                ) : (
                  <AlertCircle size={14} className="shrink-0 text-amber-600 dark:text-amber-400" aria-hidden />
                )}
                <span className="font-medium" data-testid="kiki-status-title">
                  {hasApiKey ? t("kikiReady") : t("kikiNotOn")}
                </span>
                {hasApiKey && usageTokens !== null && (
                  <span className="text-muted-foreground">
                    · {t("kikiTokensThisMonth", { tokens: formatTokens(usageTokens) })}
                  </span>
                )}
              </div>
              {!hasApiKey && (
                <>
                  <InfoBubble text={t("kikiNotOnHint")} align="end" />
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setActivating(true)}
                    className="h-7 gap-1 rounded-lg px-2.5 text-xs"
                  >
                    <Sparkles size={13} aria-hidden />
                    <span>{t("kikiTurnOn")}</span>
                  </Button>
                </>
              )}
            </div>
            <ActivateKikiDialog open={activating} onOpenChange={setActivating} onActivated={() => void refresh()} />
          </div>

          <div className="space-y-3 p-4">
            <div className="grid gap-3 sm:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)_auto] sm:items-end">
              {/* Provider Selector */}
              <div className="space-y-1">
                <div className="flex items-center gap-1">
                  <Label className="text-xs font-medium text-muted-foreground">{t("aiProvider")}</Label>
                  {selectedProviderMeta && (
                    <InfoBubble text={t(selectedProviderMeta.descriptionKey)} align="start" />
                  )}
                </div>
                <Select
                  value={provider}
                  onValueChange={(v) => handleProviderChange(v as AiProvider)}
                >
                  <SelectTrigger className="h-8 w-full rounded-lg px-2.5 text-sm">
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

              {/* API Key Input */}
              <div className="space-y-1">
                <div className="flex items-center gap-1">
                  <Label className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
                    <Key size={12} />
                    <span>{t("apiKey")}</span>
                  </Label>
                  {hasApiKey ? (
                    <CheckCircle2 size={13} className="shrink-0 text-emerald-600" aria-hidden />
                  ) : (
                    <AlertCircle size={13} className="shrink-0 text-amber-600 dark:text-amber-400" aria-hidden />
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
                  aria-label={`${t("apiKey")} (${providerLabel ?? ""})`}
                  placeholder={
                    hasApiKey
                      ? maskedApiKey
                      : selectedProviderMeta?.keyPlaceholder || t("keyPlaceholder")
                  }
                  className="h-8 rounded-lg px-2.5 text-sm"
                />
              </div>

              <Button type="submit" size="sm" disabled={saving} className="h-8 gap-1.5 rounded-lg px-3.5 text-xs">
                {saving ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Save size={14} />
                )}
                <span>{t("saveChanges")}</span>
              </Button>
            </div>

            {(showCustomEndpoint || showCustomModel) && (
              <div className="grid gap-3 border-t pt-3 sm:grid-cols-2" data-testid="kiki-custom-fields">
                {showCustomEndpoint && (
                  <div className="space-y-1">
                    <div className="flex items-center gap-1">
                      <Label className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
                        <Server size={12} />
                        <span>{t("customEndpoint")}</span>
                      </Label>
                      <InfoBubble text={t("customEndpointHint")} align="start" />
                    </div>
                    <Input
                      value={baseUrl}
                      onChange={(e) => setBaseUrl(e.target.value)}
                      placeholder={t("customEndpointPlaceholder")}
                      className="h-8 rounded-lg px-2.5 text-sm"
                    />
                  </div>
                )}

                {showCustomModel && (
                  <div className="space-y-1">
                    <div className="flex items-center gap-1">
                      <Label className="text-xs font-medium text-muted-foreground">{t("model")}</Label>
                      <InfoBubble
                        text={`${t("modelDefault")} ${PROVIDER_DEFAULT_MODELS[provider]}`}
                        align="start"
                      />
                    </div>
                    <Input
                      value={model}
                      onChange={(e) => setModel(e.target.value)}
                      placeholder={PROVIDER_DEFAULT_MODELS[provider]}
                      className="h-8 rounded-lg px-2.5 text-sm"
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        </form>

        <KikiSummarySetting />
      </div>

      <section aria-labelledby="kiki-other-apps" className="space-y-3 border-t pt-5">
        <div className="flex items-center gap-1.5">
          <h2 id="kiki-other-apps" className="text-sm font-semibold">{t("kikiOtherApps")}</h2>
          <InfoBubble text={t("kikiOtherAppsDesc")} align="start" />
        </div>
        <McpSettings />
      </section>

      <section id="start-my-claude" aria-labelledby="start-my-claude-title" className="space-y-3 border-t pt-5">
        <div className="flex items-center gap-1.5">
          <h2 id="start-my-claude-title" className="text-sm font-semibold">{tTrigger("title")}</h2>
          <InfoBubble text={tTrigger("intro")} align="start" />
        </div>
        <AgentTriggerSettings />
      </section>
    </div>
  );
}
