import { MarketingBackdrop } from "@/components/Shared/Marketing/MarketingBackdrop";
import { MarketingTheme } from "@/components/Shared/Marketing/MarketingTheme";
import { ScrollProgress } from "@/components/Shared/Marketing/ScrollProgress";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative isolate min-h-screen text-foreground">
      <MarketingTheme />
      <ScrollProgress />
      <MarketingBackdrop />
      {children}
    </div>
  );
}
