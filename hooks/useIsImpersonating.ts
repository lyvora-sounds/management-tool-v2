"use client";

import { useSession } from "@clerk/nextjs";
import { isImpersonatingSession } from "@/lib/impersonation";

/** Client hook: whether the signed-in session is a support impersonation session. */
export function useIsImpersonating() {
  const { session, isLoaded } = useSession();
  const actor = session?.actor as { sub?: string } | null | undefined;
  return {
    isLoaded,
    isImpersonating: isImpersonatingSession(actor),
    actorSub: typeof actor?.sub === "string" ? actor.sub : null,
  };
}
