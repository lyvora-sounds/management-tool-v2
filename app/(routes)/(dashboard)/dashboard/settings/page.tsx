"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/apiClient";
import {
  Sparkles,
  Key,
  Globe,
  CheckCircle2,
  AlertCircle,
  Save,
  Loader2,
  Server,
  ShieldCheck,
  UserCog,
  SlidersHorizontal,
  Bot,
  Palette,
  CalendarClock,
  Shield,
} from "lucide-react";
import { UserProfile } from "@clerk/nextjs";
import { AccountProfileSettings } from "./components/account/AccountProfileSettings";
import { AccountEmailsSettings } from "./components/account/AccountEmailsSettings";
import { AccountConnectedSettings } from "./components/account/AccountConnectedSettings";
import { useTranslations } from "next-intl";
import { useSearchParams, useRouter } from "next/navigation";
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
import { toast } from "sonner";
import {
  AiProvider,
  PROVIDER_BASE_URLS,
  PROVIDER_DEFAULT_MODELS,
} from "@/lib/ai/types";
import { useIsImpersonating } from "@/hooks/useIsImpersonating";
import {
  areAccountSecurityControlsLocked,
  clerkUserProfileLockElements,
  clerkUserProfileOwnedElements,
} from "@/lib/impersonation";
import { CustomFieldsSettings } from "./components/CustomFieldsSettings";
import { McpSettings } from "./components/McpSettings";
import { AppearanceSettings } from "./components/AppearanceSettings";
import { AvailabilitySettings } from "./components/AvailabilitySettings";
import { KikiSummarySetting } from "./components/KikiSummarySetting";
import { TwoFactorSettings } from "./components/TwoFactorSettings";
import { DataExportSettings } from "./components/DataExportSettings";
import { InfoBubble } from "@/components/Shared/InfoBubble/InfoBubble";
import { resolveSettingsTab, type SettingsTab } from "@/lib/adminAccess";
import { useAdminAccess } from "@/hooks/useAdminAccess";
import { AdminSettings } from "./components/AdminSettings";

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

// Clerk pinta su propio tema claro. Estas variables apuntan a los tokens del
// workspace, así Cuenta sigue el modo, el acento y el estilo del resto de la app.
const clerkAppearance = {
  variables: {
    colorBackground: "var(--card)",
    colorForeground: "var(--foreground)",
    colorPrimary: "var(--primary)",
    colorPrimaryForeground: "var(--primary-foreground)",
    colorMuted: "var(--muted)",
    colorMutedForeground: "var(--muted-foreground)",
    colorInput: "var(--background)",
    colorInputForeground: "var(--foreground)",
    colorBorder: "var(--border)",
    colorDanger: "var(--destructive)",
    colorNeutral: "var(--foreground)",
    colorRing: "var(--ring)",
    colorShadow: "transparent",
    borderRadius: "var(--radius)",
    fontFamily: "inherit",
  },
  elements: {
    rootBox: "w-full",
    cardBox: "w-full max-w-full border border-border shadow-none",
    card: "bg-transparent shadow-none",
    navbar: "border-border bg-transparent",
    scrollBox: "bg-transparent",
    pageScrollBox: "bg-transparent",
    footer: "bg-transparent",
  },
};

export default function SettingsPage() {
  const t = useTranslations("settings");
  const tCommon = useTranslations("common");
  const searchParams = useSearchParams();
  const router = useRouter();
  const { isImpersonating } = useIsImpersonating();
  const adminAccess = useAdminAccess();
  const accountSecurityLocked = areAccountSecurityControlsLocked(isImpersonating);
  const requestedTab = searchParams.get("tab");
  const activeTab: SettingsTab = resolveSettingsTab(requestedTab, {
    showAdmin: adminAccess.showAdmin,
    accessLoaded: adminAccess.loaded,
  });
  const setActiveTab = (tab: SettingsTab) => {
    router.replace(tab === "account" ? "/dashboard/settings" : `/dashboard/settings?tab=${tab}`, {
      scroll: false,
    });
  };
  const [provider, setProvider] = useState<AiProvider>("openai");
  const [apiKey, setApiKey] = useState("");
  const [maskedApiKey, setMaskedApiKey] = useState("");
  const [hasApiKey, setHasApiKey] = useState(false);
  const [model, setModel] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [voiceLanguage, setVoiceLanguage] = useState("es-ES");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      setLoading(true);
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

  const TABS: { id: SettingsTab; label: string; icon: typeof UserCog }[] = [
    { id: "account", label: t("tabAccount"), icon: UserCog },
    { id: "appearance", label: t("tabAppearance"), icon: Palette },
    { id: "ai", label: t("tabAi"), icon: Sparkles },
    { id: "custom-fields", label: t("tabCustomFields"), icon: SlidersHorizontal },
    { id: "mcp", label: t("tabMcp"), icon: Bot },
    { id: "availability", label: t("tabAvailability"), icon: CalendarClock },
    ...(adminAccess.showAdmin
      ? [{ id: "admin" as const, label: t("tabAdmin"), icon: Shield }]
      : []),
  ];

  return (
    <div className="mx-auto w-full min-w-0 max-w-7xl p-4 sm:p-8 space-y-6">
      <div className="flex items-center gap-2">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{t("title")}</h1>
        <InfoBubble text={t("subtitle")} align="start" />
      </div>

      <div className="flex border-b overflow-x-auto">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            data-testid={`settings-tab-${id}`}
            onClick={() => setActiveTab(id)}
            className={`flex items-center gap-1.5 py-3 px-4 text-sm font-semibold border-b-2 transition-colors shrink-0 ${
              activeTab === id
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <Icon size={15} />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* Cuenta: perfil, correos y cuentas conectadas son nuestros; la contraseña y las sesiones siguen siendo
          de Clerk (su widget, sin esas tres secciones). While impersonating, only account-security controls are
          locked (API parity); AI/MCP/export stay open. */}
      {activeTab === "account" && (
        <div className="space-y-6">
          {accountSecurityLocked ? (
            <p
              role="status"
              data-testid="settings-account-security-locked"
              className="rounded-md border border-amber-700/40 bg-amber-500/10 px-4 py-3 text-sm"
            >
              {t("accountSecurityLocked")}
            </p>
          ) : null}
          <AccountProfileSettings locked={accountSecurityLocked} />
          <AccountEmailsSettings locked={accountSecurityLocked} />
          <AccountConnectedSettings locked={accountSecurityLocked} />
          <TwoFactorSettings locked={accountSecurityLocked} />
          <DataExportSettings />
          <div className="w-full min-w-0 [&_.cl-rootBox]:w-full [&_.cl-rootBox]:max-w-full [&_.cl-cardBox]:w-full [&_.cl-cardBox]:max-w-full [&_.cl-cardBox]:shadow-none">
            <UserProfile
              routing="hash"
              appearance={{
                ...clerkAppearance,
                elements: {
                  ...clerkAppearance.elements,
                  // Ours now: the page of the widget that held them is hidden, and it opens on Security.
                  ...clerkUserProfileOwnedElements(),
                  ...(accountSecurityLocked ? clerkUserProfileLockElements() : {}),
                },
              }}
            >
              <UserProfile.Page label="security" />
              <UserProfile.Page label="account" />
            </UserProfile>
          </div>
        </div>
      )}

      {/* Apariencia: tema, acento, densidad y campos de la tarjeta. Se guarda solo. */}
      {activeTab === "appearance" && <AppearanceSettings />}

      {/* Custom Fields Settings */}
      {activeTab === "custom-fields" && (
        <CustomFieldsSettings />
      )}

      {activeTab === "mcp" && (
        <McpSettings />
      )}

      {activeTab === "availability" && <AvailabilitySettings />}

      {activeTab === "admin" && !adminAccess.loaded && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="animate-spin" size={16} aria-hidden />
        </div>
      )}

      {activeTab === "admin" && adminAccess.loaded && adminAccess.showAdmin && (
        <AdminSettings showPlatform={adminAccess.isPlatformAdmin} />
      )}

      {/* La configuración de IA se carga por fetch; la pestaña de cuenta no la
          necesita, así que el spinner se queda acotado aquí. */}
      {activeTab === "ai" && loading && (
        <div className="flex items-center justify-center min-h-[40vh]">
          <Loader2 className="animate-spin text-muted-foreground" size={28} />
        </div>
      )}

      {activeTab === "ai" && !loading && (
      <div className="space-y-6">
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

          <div className="grid gap-4 sm:grid-cols-2">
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
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {/* API Key Input */}
            <div className={`space-y-2 ${provider === "custom" || baseUrl ? "" : "sm:col-span-2"}`}>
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
          </div>
        </div>

        {/* Voice & Speech Preferences */}
        <div className="rounded-xl border bg-card p-6 shadow-sm">
          <div className="grid items-center gap-4 sm:grid-cols-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-2 rounded-lg bg-primary/10 text-primary">
                <Globe size={20} />
              </div>
              <div className="flex items-center gap-1.5 min-w-0">
                <h2 className="text-lg font-semibold">{t("voiceTitle")}</h2>
                <InfoBubble text={t("voiceDesc")} align="start" />
              </div>
            </div>

            <div className="min-w-0 space-y-2">
              <Label className="text-sm font-medium">{t("voiceLanguage")}</Label>
              <Select
                value={voiceLanguage}
                onValueChange={(v) => setVoiceLanguage(v ?? "es-ES")}
              >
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
        </div>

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
      </div>
      )}
    </div>
  );
}
