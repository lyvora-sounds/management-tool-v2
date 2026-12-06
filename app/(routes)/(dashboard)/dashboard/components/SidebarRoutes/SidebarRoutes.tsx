"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Building2, CalendarDays, CheckSquare, Home, Shield } from "lucide-react";
import { SidebarItem } from "./SidebarItem/SidebarItem";
import { BoardsSection } from "./BoardsSection/BoardsSection";
import { apiFetch } from "@/lib/apiClient";
import { canShowPlatformAdminUi } from "@/lib/impersonation";
import { useIsImpersonating } from "@/hooks/useIsImpersonating";

export function SidebarRoutes() {
  const t = useTranslations("sidebar");
  const { isImpersonating, isLoaded: impersonationLoaded } = useIsImpersonating();
  const [isPlatformAdmin, setIsPlatformAdmin] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await apiFetch("/api/admin/me");
        if (!res.ok) {
          if (!cancelled) setIsPlatformAdmin(false);
          return;
        }
        const data = (await res.json()) as { isPlatformAdmin?: boolean };
        if (!cancelled) setIsPlatformAdmin(Boolean(data.isPlatformAdmin));
      } catch {
        // Non-admins and API downtime simply hide the link.
        if (!cancelled) setIsPlatformAdmin(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // While impersonating, never show Admin — even if a stale /admin/me race said true.
  const showAdmin =
    impersonationLoaded &&
    canShowPlatformAdminUi({ isPlatformAdmin, isImpersonating });

  const routes = [
    {
      label: t("dashboard"),
      href: "/dashboard",
      icon: <Home size={18} />,
    },
    {
      label: t("myTasks"),
      href: "/dashboard/tasks",
      icon: <CheckSquare size={18} />,
    },
    {
      label: t("calendar"),
      href: "/dashboard/calendar",
      icon: <CalendarDays size={18} />,
    },
    {
      label: t("organizations"),
      href: "/dashboard/organizations",
      icon: <Building2 size={18} />,
    },
    ...(showAdmin
      ? [
          {
            label: t("admin"),
            href: "/dashboard/admin",
            icon: <Shield size={18} />,
          },
        ]
      : []),
  ];

  return (
    <div
      className="flex flex-col gap-1"
      data-testid="sidebar-routes"
      data-admin-nav={showAdmin ? "visible" : "hidden"}
    >
      {routes.map((item) => (
        <SidebarItem key={item.href} item={item} />
      ))}
      <BoardsSection />
    </div>
  );
}
