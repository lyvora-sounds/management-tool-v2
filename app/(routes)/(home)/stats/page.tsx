import { getTranslations } from "next-intl/server";
import { HomeNavbar } from "@/components/Shared/HomeNavbar/HomeNavbar";
import { HomeFooter } from "@/components/Shared/HomeFooter/HomeFooter";
import { CTASection } from "../components/CTASection/CTASection";
import { NumberTicker } from "@/components/ui/number-ticker";
import { GlowCard } from "@/components/Shared/Marketing/GlowCard";
import { Reveal } from "@/components/Shared/Reveal/Reveal";
import { mainStats, benefits, pillars } from "./data";

export default async function EstadisticasPage() {
  const t = await getTranslations("statsPage");

  return (
    <div className="min-h-screen flex flex-col">
      <HomeNavbar />

      <main className="flex flex-col flex-1 pt-16">
        {/* Hero */}
        <Reveal
          position="bottom"
          className="px-4 sm:px-8 py-20 text-center max-w-3xl mx-auto"
        >
          <span className="mb-5 inline-flex items-center gap-2 rounded-full border border-violet-400/25 bg-violet-500/10 px-3 py-1 text-xs font-medium uppercase tracking-widest text-violet-700 dark:text-violet-300">
              <span className="size-1.5 rounded-full bg-violet-400" aria-hidden />
              {t("kicker")}
            </span>
          <h1 className="text-4xl sm:text-6xl font-bold leading-tight tracking-tight mb-4">
            {t("title")}
          </h1>
          <p className="text-muted-foreground text-lg max-w-xl mx-auto">
            {t("subtitle")}
          </p>
        </Reveal>

        {/* Main stats */}
        <Reveal position="bottom" className="px-4 py-10 sm:px-8">
          <div className="mx-auto grid max-w-5xl grid-cols-2 gap-y-10 overflow-hidden rounded-3xl border border-foreground/10 bg-card/40 px-4 py-12 text-center backdrop-blur sm:grid-cols-4">
            {mainStats.map(({ value, suffix, label, desc }) => (
              <div key={label} className="flex flex-col gap-2">
                <div className="text-4xl sm:text-5xl font-bold flex items-end justify-center gap-0.5">
                  <NumberTicker value={value} />
                  <span>{suffix}</span>
                </div>
                <p className="text-sm font-medium">{t(label)}</p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {t(desc)}
                </p>
              </div>
            ))}
          </div>
        </Reveal>

        {/* Benefits grid */}
        <section className="px-4 sm:px-8 py-20 max-w-5xl mx-auto w-full">
          <Reveal position="bottom" className="text-center mb-14">
            <h2 className="text-2xl sm:text-3xl font-bold mb-3">
              {t("impactHeading")}
            </h2>
            <p className="text-muted-foreground">
              {t("impactSubtitle")}
            </p>
          </Reveal>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {benefits.map(({ Icon, title, value, desc }) => (
              <Reveal key={title} position="bottom">
                <GlowCard className="flex flex-col gap-3 rounded-3xl border border-foreground/10 bg-card/50 p-6 backdrop-blur-sm">
                  <div className="flex items-center gap-3">
                    <span className="shrink-0 rounded-xl border border-violet-400/25 bg-violet-500/10 p-2 text-violet-700 dark:text-violet-300">
                      <Icon size={18} />
                    </span>
                    <span className="text-sm font-medium text-muted-foreground">
                      {t(title)}
                    </span>
                  </div>
                  <p className="text-4xl font-bold">{value}</p>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {t(desc)}
                  </p>
                </GlowCard>
              </Reveal>
            ))}
          </div>
        </section>

        {/* Pillars */}
        <section className="px-4 py-20 sm:px-8">
          <div className="max-w-5xl mx-auto">
            <Reveal position="bottom" className="text-center mb-14">
              <h2 className="text-2xl sm:text-3xl font-bold mb-3">
                {t("pillarsHeading")}
              </h2>
              <p className="text-muted-foreground">
                {t("pillarsSubtitle")}
              </p>
            </Reveal>

            <div className="grid gap-6 sm:grid-cols-3">
              {pillars.map(({ Icon, title, points }) => (
                <Reveal key={title} position="bottom">
                  <GlowCard className="flex flex-col gap-4 rounded-3xl border border-foreground/10 bg-card/50 p-6 backdrop-blur-sm">
                    <div className="flex items-center gap-3">
                      <span className="rounded-xl border border-violet-400/25 bg-violet-500/10 p-2 text-violet-700 dark:text-violet-300">
                        <Icon size={18} />
                      </span>
                      <h3 className="font-semibold">{t(title)}</h3>
                    </div>
                    <ul className="flex flex-col gap-2">
                      {points.map((p) => (
                        <li
                          key={p}
                          className="flex items-start gap-2 text-sm text-muted-foreground"
                        >
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-violet-500" />
                          {t(p)}
                        </li>
                      ))}
                    </ul>
                  </GlowCard>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <CTASection />
      </main>

      <HomeFooter />
    </div>
  );
}
