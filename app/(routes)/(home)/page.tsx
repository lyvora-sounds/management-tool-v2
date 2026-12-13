import { HomeNavbar } from "@/components/Shared/HomeNavbar/HomeNavbar";
import { HomeFooter } from "@/components/Shared/HomeFooter/HomeFooter";
import { Hero } from "./components/Hero/Hero";
import { MarqueeSection } from "./components/MarqueeSection/MarqueeSection";
import { ManifestoSection } from "./components/ManifestoSection/ManifestoSection";
import { IntegrationsSection } from "./components/IntegrationsSection/IntegrationsSection";
import { ShowcaseSection } from "./components/ShowcaseSection/ShowcaseSection";
import { KikiSection } from "./components/KikiSection/KikiSection";
import { BentoSection } from "./components/BentoSection/BentoSection";
import { StatsSection } from "./components/StatsSection/StatsSection";
import { FaqSection } from "./components/FaqSection/FaqSection";
import { CTASection } from "./components/CTASection/CTASection";

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col">
      <HomeNavbar />
      <main className="flex flex-col flex-1">
        <Hero />
        <MarqueeSection />
        <ManifestoSection />
        <ShowcaseSection />
        <KikiSection />
        <IntegrationsSection />
        <BentoSection />
        <StatsSection />
        <FaqSection />
        <CTASection />
      </main>
      <HomeFooter />
    </div>
  );
}
