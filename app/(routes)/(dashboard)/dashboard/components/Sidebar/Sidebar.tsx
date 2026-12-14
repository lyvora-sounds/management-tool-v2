import { currentUser } from "@clerk/nextjs/server";
import { getTranslations } from "next-intl/server";
import { CircleHelp, Settings } from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarSeparator,
} from "@/components/ui/sidebar";
import { SidebarRoutes } from "../SidebarRoutes/SidebarRoutes";
import { SidebarItem } from "../SidebarRoutes/SidebarItem/SidebarItem";
import { SidebarUserFooter } from "../SidebarUserFooter/SidebarUserFooter";
import { SidebarLogo } from "../SidebarLogo/SidebarLogo";

export async function AppSidebar() {
  let user: Awaited<ReturnType<typeof currentUser>> = null;
  try {
    user = await currentUser();
  } catch {
    // Clerk error — render sidebar without user info
  }
  const t = await getTranslations("sidebar");

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="h-14 justify-center border-b px-3 py-0">
        <SidebarLogo />
      </SidebarHeader>
      <SidebarContent>
        {/* Un único grupo con padding propio: los grupos vacíos que había
            antes solo añadían 16px muertos sobre "Dashboard", y dejaban la
            navegación desalineada respecto al pie. */}
        <SidebarGroup className="p-3">
          <SidebarRoutes />
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="gap-1 border-t p-3">
        <SidebarItem
          item={{
            label: t("help"),
            href: "/help",
            icon: <CircleHelp size={18} />,
          }}
        />
        <SidebarItem
          item={{
            label: t("settings"),
            href: "/dashboard/settings",
            icon: <Settings size={18} />,
          }}
        />
        {/* Separa Ajustes del bloque de usuario: llevan al mismo sitio y
            pegados se leían como un único botón. */}
        {user && <SidebarSeparator className="my-1" />}
        {user && (
          <SidebarUserFooter
            name={user.fullName}
            email={user.emailAddresses[0]?.emailAddress ?? ""}
            imageUrl={user.imageUrl ?? null}
          />
        )}
      </SidebarFooter>
    </Sidebar>
  );
}
