"use client";

import { useState } from "react";
import { useClerk, useSession, useUser } from "@clerk/nextjs";
import { useTranslations } from "next-intl";
import { UserRoundSearch } from "lucide-react";
import { apiFetch } from "@/lib/apiClient";
import { Button } from "@/components/ui/button";

/**
 * Visible whenever the Clerk session carries an actor claim (support impersonation).
 * Ending records IMPERSONATION_ENDED on the API, then signs out of the actor session.
 */
export function ImpersonationBanner() {
  const t = useTranslations("impersonation");
  const { session, isLoaded } = useSession();
  const { user } = useUser();
  const { signOut } = useClerk();
  const [ending, setEnding] = useState(false);

  const actor = session?.actor as { sub?: string } | null | undefined;
  if (!isLoaded || !actor?.sub) return null;

  const targetLabel =
    user?.primaryEmailAddress?.emailAddress ??
    user?.fullName ??
    user?.id ??
    t("unknownUser");

  const endImpersonation = async () => {
    if (ending) return;
    setEnding(true);
    try {
      await apiFetch("/api/admin/impersonation/end", { method: "POST" });
    } catch {
      // Still leave the actor session so the admin is not stuck.
    }
    try {
      await signOut({ redirectUrl: "/sign-in" });
    } catch {
      window.location.assign("/sign-in");
    }
  };

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="impersonation-banner"
      className="flex flex-wrap items-center justify-center gap-3 border-b border-amber-700/40 bg-amber-500/15 px-4 py-2 text-sm text-foreground"
    >
      <span className="inline-flex items-center gap-2 font-medium">
        <UserRoundSearch size={14} aria-hidden />
        {t("banner", { user: targetLabel })}
      </span>
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={ending}
        onClick={() => void endImpersonation()}
      >
        {ending ? t("ending") : t("end")}
      </Button>
    </div>
  );
}
