import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ArrowRight, Check } from "lucide-react";
import { HomeNavbar } from "@/components/Shared/HomeNavbar/HomeNavbar";
import { HomeFooter } from "@/components/Shared/HomeFooter/HomeFooter";
import { Reveal } from "@/components/Shared/Reveal/Reveal";
import { Highlighter } from "@/components/ui/highlighter";
import { CtaLink } from "@/components/Shared/Marketing/CtaLink";
import { cn } from "@/lib/utils";
import { FLOW } from "./data";
import { FlowVisual } from "./components/FlowVisual";
import { FaqSection } from "../components/FaqSection/FaqSection";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("howItWorks");
  return { title: t("metaTitle"), description: t("metaDescription") };
}

export default async function HowItWorksPage() {
  const t = await getTranslations("howItWorks");

  return (
    <div className="min-h-screen flex flex-col">
      <HomeNavbar />

      <main className="flex flex-col flex-1 pt-16">
        {/* Hero */}
        <div className="px-4 sm:px-8 pt-20 pb-14 text-center max-w-3xl mx-auto">
          <Reveal position="bottom">
            <span className="mb-5 inline-flex items-center gap-2 rounded-full border border-violet-400/25 bg-violet-500/10 px-3 py-1 text-xs font-medium uppercase tracking-widest text-violet-700 dark:text-violet-300">
              <span className="size-1.5 rounded-full bg-violet-400" aria-hidden />
              {t("kicker")}
            </span>
            <h1 className="text-4xl sm:text-6xl font-bold leading-tight tracking-tight mb-5">
              {t("title")}
            </h1>
          </Reveal>

          {/* Fuera del Reveal a propósito: ver la nota en /functions. */}
          <p className="text-muted-foreground text-lg max-w-xl mx-auto">
            {t.rich("subtitle", {
              underline: (chunks) => (
                <Highlighter action="underline" color="#FF9800">
                  {chunks}
                </Highlighter>
              ),
            })}
          </p>
        </div>

        {/* Recorrido: pasos alternando lado en escritorio, apilados en móvil */}
        <section className="px-4 sm:px-8 pb-8 max-w-5xl mx-auto w-full">
          <ol className="relative flex flex-col gap-16 sm:gap-24">
            {/* The rail the steps hang from, drawn behind the numbers. */}
            <span aria-hidden className="absolute bottom-0 left-1/2 top-0 hidden w-px -translate-x-1/2 bg-foreground/10 sm:block" />
            {FLOW.map((step, i) => {
              const isEven = i % 2 === 0;
              return (
                <li key={step.key}>
                  <Reveal position="bottom">
                    <div className="grid items-center gap-8 sm:grid-cols-[1fr_3rem_1fr] sm:gap-6">
                      {/* Texto */}
                      <div className={cn("flex flex-col gap-4", isEven ? "sm:order-1" : "sm:order-3")}>
                        <div className="flex items-center gap-3">
                          <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-violet-400/25 bg-violet-500/10 text-violet-700 dark:text-violet-300">
                            <step.Icon size={17} />
                          </span>
                          <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                            {t("stepLabel", { number: i + 1, total: FLOW.length })}
                          </span>
                        </div>

                        <h2 className="text-2xl sm:text-3xl font-bold leading-tight">
                          {t(step.title)}
                        </h2>

                        <p className="text-muted-foreground leading-relaxed">
                          {t(step.body)}
                        </p>

                        <ul className="flex flex-col gap-2">
                          {step.bullets.map((bullet) => (
                            <li key={bullet} className="flex items-start gap-2.5 text-sm">
                              <Check size={15} className="mt-0.5 shrink-0 text-violet-600 dark:text-violet-400" />
                              <span className="text-muted-foreground">{t(bullet)}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <span
                        aria-hidden
                        className="relative z-10 hidden size-10 place-items-center justify-self-center rounded-full border border-foreground/15 bg-background font-mono text-sm sm:grid sm:order-2"
                      >
                        {i + 1}
                      </span>

                      {/* Maqueta */}
                      <div className={cn(isEven ? "sm:order-3" : "sm:order-1")}>
                        <FlowVisual visual={step.visual} />
                      </div>
                    </div>
                  </Reveal>
                </li>
              );
            })}
          </ol>
        </section>

        <FaqSection />

        {/* Cierre */}
        <section className="px-4 sm:px-8 pb-24">
          <Reveal position="bottom">
            <div className="relative overflow-hidden rounded-3xl border bg-card px-6 py-14 text-center max-w-3xl mx-auto">
              <div className="relative flex flex-col items-center gap-5">
                <h2 className="text-2xl sm:text-3xl font-bold max-w-lg leading-tight">
                  {t("ctaTitle")}
                </h2>
                <p className="text-muted-foreground max-w-md">{t("ctaBody")}</p>
                <div className="flex flex-col sm:flex-row items-center gap-3">
                  <CtaLink href="/sign-up">{t("ctaButton")}</CtaLink>
                  <Link
                    href="/functions"
                    className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {t("ctaSecondary")}
                    <ArrowRight size={14} />
                  </Link>
                </div>
                <p className="text-xs text-muted-foreground">{t("ctaFootnote")}</p>
              </div>
            </div>
          </Reveal>
        </section>
      </main>

      <HomeFooter />
    </div>
  );
}
