"use client";

import { useEffect, useSyncExternalStore } from "react";
import { notFound, useRouter } from "next/navigation";
import { ADMIN_SETTINGS_HREF } from "@/lib/adminAccess";
import { useBoardImpersonation } from "@/hooks/useBoardImpersonation";

const emptySubscribe = () => () => {};

/** True after hydration, when the board-impersonation snapshot is the client's. */
function useIsClient() {
  return useSyncExternalStore(emptySubscribe, () => true, () => false);
}

/**
 * The server cannot see a board-impersonation token (it is not a cookie).
 * After hydration, 404 if that session is active. Otherwise go to Settings → Admin.
 */
export function AdminBookmark() {
  const session = useBoardImpersonation();
  const client = useIsClient();
  const router = useRouter();

  useEffect(() => {
    if (!client || session) return;
    router.replace(ADMIN_SETTINGS_HREF);
  }, [client, session, router]);

  if (client && session) notFound();
  return null;
}
