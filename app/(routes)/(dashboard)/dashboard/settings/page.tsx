"use client";

import {
  Sparkles,
  Loader2,
  UserCog,
  SlidersHorizontal,
  Palette,
  CalendarClock,
  Shield,
} from "lucide-react";
import { AccountProfileSettings } from "./components/account/AccountProfileSettings";
import { AccountEmailsSettings } from "./components/account/AccountEmailsSettings";
import { AccountConnectedSettings } from "./components/account/AccountConnectedSettings";
import { GoogleCalendarSettings } from "./components/account/GoogleCalendarSettings";
import { useTranslations } from "next-intl";
import { useSearchParams, useRouter } from "next/navigation";
import { useIsImpersonating } from "@/hooks/useIsImpersonating";
import {
  areAccountSecurityControlsLocked,
} from "@/lib/impersonation";
import { CustomFieldsSettings } from "./components/CustomFieldsSettings";
import { KikiSettings } from "./components/KikiSettings";
import { AppearanceSettings } from "./components/AppearanceSettings";
import { AvailabilitySettings } from "./components/AvailabilitySettings";
import { TwoFactorSettings } from "./components/TwoFactorSettings";
import { DataExportSettings } from "./components/DataExportSettings";
import { InfoBubble } from "@/components/Shared/InfoBubble/InfoBubble";
import { resolveSettingsTab, type SettingsTab } from "@/lib/adminAccess";
import { useAdminAccess } from "@/hooks/useAdminAccess";
import { AdminSettings } from "./components/AdminSettings";

export default function SettingsPage() {
  const t = useTranslations("settings");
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
  const TABS: { id: SettingsTab; label: string; icon: typeof UserCog }[] = [
    { id: "account", label: t("tabAccount"), icon: UserCog },
    { id: "appearance", label: t("tabAppearance"), icon: Palette },
    { id: "kiki", label: t("tabKiki"), icon: Sparkles },
    { id: "custom-fields", label: t("tabCustomFields"), icon: SlidersHorizontal },
    { id: "availability", label: t("tabAvailability"), icon: CalendarClock },
    ...(adminAccess.showAdmin
      ? [{ id: "admin" as const, label: t("tabAdmin"), icon: Shield }]
      : []),
  ];

  return (
    <div className="mx-auto w-full min-w-0 max-w-7xl p-4 sm:p-6 space-y-5">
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

      {/* Cuenta: todo es nuestro (perfil, correos, cuentas conectadas, dos factores, exportación). While
          impersonating, only account-security controls are locked (API parity); AI/MCP/export stay open. */}
      {activeTab === "account" && (
        <div className="space-y-4">
          {accountSecurityLocked ? (
            <p
              role="status"
              data-testid="settings-account-security-locked"
              className="rounded-md border border-amber-700/40 bg-amber-500/10 px-4 py-3 text-sm"
            >
              {t("accountSecurityLocked")}
            </p>
          ) : null}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
            <div className="min-w-0 space-y-4">
              <AccountProfileSettings locked={accountSecurityLocked} />
              <AccountEmailsSettings locked={accountSecurityLocked} />
              <AccountConnectedSettings locked={accountSecurityLocked} />
            </div>
            <div className="min-w-0 space-y-4">
              <TwoFactorSettings locked={accountSecurityLocked} />
              <GoogleCalendarSettings
                locked={isImpersonating}
                outcome={searchParams.get("google_calendar")}
                onOutcomeShown={() => router.replace("/dashboard/settings", { scroll: false })}
              />
              <DataExportSettings />
            </div>
          </div>
        </div>
      )}

      {/* Apariencia: tema, acento, densidad y campos de la tarjeta. Se guarda solo. */}
      {activeTab === "appearance" && <AppearanceSettings />}

      {/* Custom Fields Settings */}
      {activeTab === "custom-fields" && (
        <CustomFieldsSettings />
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
      {activeTab === "kiki" && <KikiSettings />}
    </div>
  );
}
