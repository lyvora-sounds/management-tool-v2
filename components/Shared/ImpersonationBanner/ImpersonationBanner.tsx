"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useClerk, useSession, useUser } from "@clerk/nextjs";
import { useTranslations } from "next-intl";
import { UserRoundSearch } from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/apiClient";
import {
  boardImpersonationFailure,
  clearBoardImpersonation,
} from "@/lib/boardImpersonation";
import { isImpersonatingSession } from "@/lib/impersonation";
import { useBoardImpersonation } from "@/hooks/useBoardImpersonation";
import { Button } from "@/components/ui/button";

/**
 * Platform support impersonation (Clerk actor) and board-admin impersonation
 * (header session). Only one is shown. Board exit stays signed in.
 */
export function ImpersonationBanner() {
  const t = useTranslations("impersonation");
  const router = useRouter();
  const { session, isLoaded } = useSession();
  const { user } = useUser();
  const { signOut } = useClerk();
  const boardSession = useBoardImpersonation();
  const [ending, setEnding] = useState(false);
  const endingRef = useRef(false);

  const actor = session?.actor as { sub?: string } | null | undefined;
  const platformImpersonating = isImpersonatingSession(actor);

  useEffect(() => {
    if (!platformImpersonating) return;

    const onPageHide = () => {
      if (endingRef.current) return;
      endingRef.current = true;
      void apiFetch("/api/admin/impersonation/end", {
        method: "POST",
        keepalive: true,
      }).catch(() => undefined);
    };

    window.addEventListener("pagehide", onPageHide);
    return () => window.removeEventListener("pagehide", onPageHide);
  }, [platformImpersonating]);

  // A Clerk actor session must not also carry a board token (the API rejects the mix).
  useEffect(() => {
    if (platformImpersonating && boardSession) clearBoardImpersonation();
  }, [platformImpersonating, boardSession]);

  if (!isLoaded) return null;

  const exitBoard = async () => {
    if (ending || endingRef.current || !boardSession) return;
    endingRef.current = true;
    setEnding(true);
    try {
      const res = await apiFetch("/api/board-impersonation/end", { method: "POST" });
      if (!res.ok) {
        const body = (await res.clone().json().catch(() => null)) as { message?: string } | null;
        if (!boardImpersonationFailure(res.status, body?.message)) {
          toast.error(body?.message || t("exitFailed"));
        }
      }
    } catch {
      toast.error(t("exitFailed"));
    }
    clearBoardImpersonation();
    setEnding(false);
    endingRef.current = false;
    router.push("/dashboard");
    router.refresh();
  };

  if (boardSession && !platformImpersonating) {
    const who = boardSession.target.name || boardSession.target.email;
    return (
      <div
        role="status"
        aria-live="polite"
        data-testid="impersonation-banner"
        data-impersonation-mode="board"
        className="sticky top-0 z-40 flex flex-wrap items-center justify-center gap-3 border-b border-amber-700/40 bg-amber-500/20 px-4 py-2.5 text-sm text-foreground shadow-sm backdrop-blur-sm"
      >
        <span className="inline-flex items-center gap-2 font-semibold">
          <UserRoundSearch size={14} aria-hidden />
          {t.rich("boardBanner", {
            title: boardSession.board.title,
            name: who,
            b: (chunks) => <strong>{chunks}</strong>,
          })}
        </span>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={ending}
          data-testid="impersonation-exit"
          onClick={() => void exitBoard()}
        >
          {ending ? t("exiting") : t("exit")}
        </Button>
      </div>
    );
  }

  if (!platformImpersonating) return null;

  const targetLabel =
    user?.primaryEmailAddress?.emailAddress ??
    user?.fullName ??
    user?.id ??
    t("unknownUser");

  const endImpersonation = async () => {
    if (ending || endingRef.current) return;
    endingRef.current = true;
    setEnding(true);

    try {
      const res = await apiFetch("/api/admin/impersonation/end", { method: "POST" });
      if (!res.ok) toast.error(t("endFailed"));
    } catch {
      toast.error(t("endFailed"));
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
      data-impersonation-mode="platform"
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
