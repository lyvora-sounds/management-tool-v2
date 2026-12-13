import { MarketingBackdrop } from "@/components/Shared/Marketing/MarketingBackdrop";
import { MarketingTheme } from "@/components/Shared/Marketing/MarketingTheme";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative isolate min-h-screen text-foreground">
      <MarketingTheme />
      <MarketingBackdrop />
      {children}
    </div>
  );
}
