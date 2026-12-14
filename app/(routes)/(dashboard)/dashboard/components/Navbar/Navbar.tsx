import { SidebarTrigger } from "@/components/ui/sidebar";
import { NotificationBell } from "../NotificationBell/NotificationBell";
import { GlobalSearch } from "../GlobalSearch/GlobalSearch";
import { LanguageSwitcher } from "@/components/Shared/LanguageSwitcher";

export function Navbar() {
  return (
    <header className="workspace-navbar sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b px-3 backdrop-blur sm:px-4">
      <SidebarTrigger className="shrink-0 rounded-xl" />
      <div className="flex flex-1 justify-center">
        <GlobalSearch />
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <LanguageSwitcher />
        <NotificationBell />
      </div>
    </header>
  );
}
