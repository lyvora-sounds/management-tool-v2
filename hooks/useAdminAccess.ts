"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/apiClient";
import { canShowAdminTab } from "@/lib/adminAccess";
import { useBoardImpersonation } from "@/hooks/useBoardImpersonation";
import { useIsImpersonating } from "@/hooks/useIsImpersonating";

type Access = {
  loaded: boolean;
  isPlatformAdmin: boolean;
  isBoardAdmin: boolean;
  showAdmin: boolean;
};

const EMPTY: Access = { loaded: false, isPlatformAdmin: false, isBoardAdmin: false, showAdmin: false };

async function flag(path: string, key: string): Promise<boolean> {
  try {
    const res = await apiFetch(path);
    if (!res.ok) return false;
    const data = (await res.json()) as Record<string, unknown>;
    return data[key] === true;
  } catch {
    return false;
  }
}

/**
 * Board-admin or platform-admin, and not impersonating either way.
 * Pass `enabled: false` to wait (the command palette fetches when it opens).
 */
export function useAdminAccess(enabled = true): Access {
  const { isImpersonating, isLoaded: platformLoaded } = useIsImpersonating();
  const boardSession = useBoardImpersonation();
  const blocked = isImpersonating || Boolean(boardSession);
  const [access, setAccess] = useState<Access>(EMPTY);

  useEffect(() => {
    if (!enabled || !platformLoaded || blocked) return;
    let cancelled = false;
    void (async () => {
      const [isPlatformAdmin, isBoardAdmin] = await Promise.all([
        flag("/api/admin/me", "isPlatformAdmin"),
        flag("/api/board-impersonation/boards", "isBoardAdmin"),
      ]);
      if (cancelled) return;
      setAccess({
        loaded: true,
        isPlatformAdmin,
        isBoardAdmin,
        showAdmin: canShowAdminTab({
          isPlatformAdmin,
          isBoardAdmin,
          isPlatformImpersonating: false,
          isBoardImpersonating: false,
        }),
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [enabled, platformLoaded, blocked]);

  if (!platformLoaded) return EMPTY;
  if (blocked) {
    return { loaded: true, isPlatformAdmin: false, isBoardAdmin: false, showAdmin: false };
  }
  if (!enabled && !access.loaded) return EMPTY;
  return access;
}
