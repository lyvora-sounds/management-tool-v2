import Link from "next/link";
import { LanguageSwitcher } from "@/components/Shared/LanguageSwitcher";
import { primaryAppUrl } from "@/lib/costHost";

export default function CostLayout({ children }: { children: React.ReactNode }) {
  const appUrl = primaryAppUrl();
  return (
    <div className="min-h-svh bg-background text-foreground">
      <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <Link href={appUrl} className="text-sm font-semibold">
          Kiki
        </Link>
        <div className="flex items-center gap-3">
          <Link href={`${appUrl}/dashboard`} className="text-xs text-muted-foreground hover:text-foreground">
            Dashboard
          </Link>
          <LanguageSwitcher />
        </div>
      </header>
      {children}
    </div>
  );
}
