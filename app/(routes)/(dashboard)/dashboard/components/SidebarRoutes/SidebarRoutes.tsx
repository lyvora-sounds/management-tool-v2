"use client";

import { useTranslations } from "next-intl";
import { Building2, CalendarDays, CheckSquare, Home } from "lucide-react";
import { SidebarItem } from "./SidebarItem/SidebarItem";
import { BoardsSection } from "./BoardsSection/BoardsSection";
import { useBoardImpersonation } from "@/hooks/useBoardImpersonation";

export function SidebarRoutes() {
  const t = useTranslations("sidebar");
  // Board impersonation is one board. The other destinations 403 while the header is set.
  const boardSession = useBoardImpersonation();

  const routes = boardSession
    ? []
    : [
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
      ];

  return (
    <div className="flex flex-col gap-1" data-testid="sidebar-routes" data-admin-nav="hidden">
      {routes.map((item) => (
        <SidebarItem key={item.href} item={item} />
      ))}
      <BoardsSection />
    </div>
  );
}
