"use client";

import { PLATFORM_AUDIT_ACTIONS } from "@/lib/boardImpersonation";
import { useTranslations } from "next-intl";
import { AdminImpersonationClient } from "../../admin/AdminImpersonationClient";
import { BoardImpersonationSettings } from "./BoardImpersonationSettings";
import { ImpersonationAuditLog } from "./ImpersonationAuditLog";

/** Settings → Admin. Board impersonation for every board admin; platform support only when allowlisted. */
export function AdminSettings({ showPlatform }: { showPlatform: boolean }) {
  const t = useTranslations("impersonation");
  return (
    <div className="space-y-10" data-testid="settings-admin">
      <BoardImpersonationSettings />
      {showPlatform ? (
        <section
          className="space-y-6 border-t pt-8"
          data-testid="settings-platform-impersonation"
        >
          <div className="space-y-1">
            <h2 className="text-lg font-semibold">{t("platformSectionTitle")}</h2>
            <p className="text-sm text-muted-foreground">{t("platformSectionDescription")}</p>
          </div>
          <AdminImpersonationClient embedded />
          <ImpersonationAuditLog
            path="/api/admin/impersonation/audit"
            actions={PLATFORM_AUDIT_ACTIONS}
            testId="platform-impersonation-audit"
          />
        </section>
      ) : null}
    </div>
  );
}
