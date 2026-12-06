"use client";

import { useEffect, useRef, useState } from "react";
import { useClerk, useSession, useUser } from "@clerk/nextjs";
import { useTranslations } from "next-intl";
import { UserRoundSearch } from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/apiClient";
import { isImpersonatingSession } from "@/lib/impersonation";
import { Button } from "@/components/ui/button";

/**
 * Visible whenever the Clerk session carries an actor claim (support impersonation).
 * Ending records IMPERSONATION_ENDED on the API, then signs out of the actor session.
 * Also best-effort ENDs on tab close via `pagehide` + keepalive fetch.
 */
export function ImpersonationBanner() {
  const t = useTranslations("impersonation");
  const { session, isLoaded } = useSession();
  const { user } = useUser();
  const { signOut } = useClerk();
  const [ending, setEnding] = useState(false);
  const endingRef = useRef(false);

  const actor = session?.actor as { sub?: string } | null | undefined;
  const impersonating = isImpersonatingSession(actor);

  useEffect(() => {
    if (!impersonating) return;

    const onPageHide = () => {
      if (endingRef.current) return;
      endingRef.current = true;
      // Best-effort audit when the tab closes or the session navigates away.
      // Failures are silent: the session may already be gone.
      void apiFetch("/api/admin/impersonation/end", {
        method: "POST",
        keepalive: true,
      }).catch(() => undefined);
    };

    window.addEventListener("pagehide", onPageHide);
    return () => window.removeEventListener("pagehide", onPageHide);
  }, [impersonating]);

  if (!isLoaded || !impersonating) return null;

  const targetLabel =
    user?.primaryEmailAddress?.emailAddress ??
    user?.fullName ??
    user?.id ??
    t("unknownUser");

  const endImpersonation = async () => {
    if (ending || endingRef.current) return;
    endingRef.current = true;
    setEnding(true);

    let endOk = false;
    try {
      const res = await apiFetch("/api/admin/impersonation/end", { method: "POST" });
      endOk = res.ok;
      if (!res.ok) {
        toast.error(t("endFailed"));
      }
    } catch {
      toast.error(t("endFailed"));
    }

    // Always leave the actor session so the admin is not stuck, even if audit END failed.
    try {
      await signOut({ redirectUrl: "/sign-in" });
    } catch {
      window.location.assign("/sign-in");
    }

    if (!endOk) {
      // Sign-out already navigates away; toast may not persist. Keep for same-tab fallbacks.
      return;
    }
  };

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="impersonation-banner"
      className="sticky top-0 z-40 flex flex-wrap items-center justify-center gap-3 border-b border-amber-700/40 bg-amber-500/20 px-4 py-2.5 text-sm text-foreground shadow-sm backdrop-blur-sm"
    >
      <span className="inline-flex items-center gap-2 font-semibold">
        <UserRoundSearch size={14} aria-hidden />
        {t("banner", { user: targetLabel })}
      </span>
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={ending}
        data-testid="impersonation-return"
        onClick={() => void endImpersonation()}
      >
        {ending ? t("ending") : t("returnToAdmin")}
      </Button>
    </div>
  );
}
