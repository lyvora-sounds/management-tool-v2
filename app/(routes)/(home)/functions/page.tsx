import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ArrowRight } from "lucide-react";
import { HomeNavbar } from "@/components/Shared/HomeNavbar/HomeNavbar";
import { HomeFooter } from "@/components/Shared/HomeFooter/HomeFooter";
import { BentoSection } from "../components/BentoSection/BentoSection";
import { CTASection } from "../components/CTASection/CTASection";
import { GlowCard } from "@/components/Shared/Marketing/GlowCard";
import { Reveal } from "@/components/Shared/Reveal/Reveal";
import { Highlighter } from "@/components/ui/highlighter";
import { details } from "./data";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("functions");
  return { title: t("metaTitle"), description: t("metaDescription") };
}

export default async function FuncionesPage() {
  const t = await getTranslations("functions");

  return (
    <div className="min-h-screen flex flex-col">
      <HomeNavbar />

      <main className="flex flex-col flex-1 pt-16">
        {/* Hero */}
        <div className="px-4 sm:px-8 py-20 text-center max-w-3xl mx-auto">
          <Reveal position="bottom">
            <span className="mb-5 inline-flex items-center gap-2 rounded-full border border-violet-400/25 bg-violet-500/10 px-3 py-1 text-xs font-medium uppercase tracking-widest text-violet-700 dark:text-violet-300">
              <span className="size-1.5 rounded-full bg-violet-400" aria-hidden />
              {t("kicker")}
            </span>
            <h1 className="mb-4 text-4xl font-bold leading-tight tracking-tight sm:text-6xl">
              {t("title")}
            </h1>
          </Reveal>

          {/* El texto resaltado va fuera del Reveal, como en la home. Reveal
              anima con transform, y una transform crea bloque contenedor para
              los position:absolute; rough-notation deja su trazo clavado en
              coordenadas absolutas, así que al retirarse la transform el trazo
              se queda a ~336px del texto. Sin transform encima, no hay nada
              que descoloque. */}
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

        {/* Bento grid */}
        <BentoSection />

        {/* Feature detail list */}
        <section className="px-4 sm:px-8 py-20 max-w-4xl mx-auto w-full">
          <Reveal position="bottom" className="text-center mb-14">
            <h2 className="text-2xl sm:text-3xl font-bold mb-3">
              {t("detailHeading")}
            </h2>
            <p className="text-muted-foreground">
              {t("detailSubtitle")}
            </p>
            {/* El catálogo responde "qué trae"; el recorrido, "cómo se usa". */}
            <Link
              href="/how-it-works"
              className="mt-4 inline-flex items-center gap-1.5 text-sm text-primary hover:underline"
            >
              {t("seeHowItWorks")}
              <ArrowRight size={14} />
            </Link>
          </Reveal>

          <div className="grid gap-10 sm:grid-cols-2">
            {details.map(({ Icon, title, description, points }) => (
              <Reveal key={title} position="bottom">
                <GlowCard className="flex flex-col gap-3 rounded-3xl border border-foreground/10 bg-card/50 p-6 backdrop-blur-sm transition-colors">
                  <div className="flex items-center gap-3">
                    <span className="rounded-xl border border-violet-400/25 bg-violet-500/10 p-2 text-violet-700 dark:text-violet-300">
                      <Icon size={18} />
                    </span>
                    <h3 className="font-semibold text-base">{t(title)}</h3>
                  </div>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {t(description)}
                  </p>
                  <ul className="mt-1 flex flex-col gap-1.5">
                    {points.map((p) => (
                      <li
                        key={p}
                        className="flex items-start gap-2 text-sm text-muted-foreground"
                      >
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-violet-400" />
                        {t(p)}
                      </li>
                    ))}
                  </ul>
                </GlowCard>
              </Reveal>
            ))}
          </div>
        </section>

        <CTASection />
      </main>

      <HomeFooter />
    </div>
  );
}
