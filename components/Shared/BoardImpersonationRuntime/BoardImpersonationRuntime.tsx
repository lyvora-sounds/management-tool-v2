"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useUser } from "@clerk/nextjs";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  clearBoardImpersonation,
  getBoardImpersonationSnapshot,
  setBoardImpersonationRevokedHandler,
  type BoardImpersonationEndReason,
} from "@/lib/boardImpersonation";
import { useBoardImpersonation } from "@/hooks/useBoardImpersonation";

/**
 * While a board session is active, keep the person on that board. An expired
 * or revoked token clears the session and returns to the normal dashboard
 * without signing out of Clerk.
 */
export function BoardImpersonationRuntime() {
  const t = useTranslations("impersonation");
  const router = useRouter();
  const pathname = usePathname();
  const session = useBoardImpersonation();
  const { user, isLoaded: userLoaded } = useUser();
  const seenUserId = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    if (!userLoaded) return;
    const next = user?.id ?? null;
    if (seenUserId.current === undefined) {
      seenUserId.current = next;
      return;
    }
    if (seenUserId.current !== next) {
      seenUserId.current = next;
      clearBoardImpersonation();
    }
  }, [userLoaded, user?.id]);

  useEffect(() => {
    const leave = (reason: BoardImpersonationEndReason) => {
      toast.error(reason === "revoked" ? t("boardRevoked") : t("boardExpired"));
      router.push("/dashboard");
      router.refresh();
    };
    setBoardImpersonationRevokedHandler(leave);
    return () => setBoardImpersonationRevokedHandler(null);
  }, [router, t]);

  useEffect(() => {
    const tick = () => {
      const current = getBoardImpersonationSnapshot();
      if (!current) return;
      if (Date.parse(current.expiresAt) <= Date.now()) {
        clearBoardImpersonation();
        toast.error(t("boardExpired"));
        router.push("/dashboard");
        router.refresh();
      }
    };
    tick();
    const id = window.setInterval(tick, 15_000);
    return () => window.clearInterval(id);
  }, [router, t]);

  useEffect(() => {
    if (!session) return;
    // The bookmark page 404s itself while a board session is active. Don't send it to Settings or the board first.
    if (pathname === "/dashboard/admin") return;
    const prefix = `/board/${session.board.id}`;
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) return;
    router.replace(prefix);
  }, [session, pathname, router]);

  return null;
}
