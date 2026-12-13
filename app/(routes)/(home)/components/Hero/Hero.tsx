"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { KikiWordmark } from "@/components/Shared/KikiLogo/KikiWordmark";
import { CtaLink } from "@/components/Shared/Marketing/CtaLink";
import { AmbientTickets } from "@/components/Shared/Marketing/AmbientTickets";
import { HeroStack } from "./HeroStack";

export function Hero() {
  const t = useTranslations("home");
  const tNav = useTranslations("nav");

  return (
    <section className="relative isolate overflow-hidden">
      {/* Tickets, notifications and Kiki's suggestions appearing one at a time behind everything. */}
      <AmbientTickets />

      <div className="mx-auto grid min-h-[46rem] max-w-7xl items-center gap-14 px-4 pb-24 pt-32 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:gap-8 lg:pt-36">
        {/* The words sit to one side. */}
        <div className="flex flex-col items-start text-left">
          <KikiWordmark height={46} className="mb-8 text-foreground" />

          <Link
            href="/functions"
            className="group/badge mb-6 inline-flex items-center gap-2 rounded-full border border-foreground/10 bg-foreground/5 py-1.5 pl-3 pr-3 text-sm text-muted-foreground transition-colors hover:border-foreground/25 hover:text-foreground"
          >
            {t("heroBadge")}
            <ArrowRight size={13} aria-hidden className="transition-transform group-hover/badge:translate-x-0.5" />
          </Link>

          <h1 className="text-4xl font-bold leading-[1.06] tracking-tight sm:text-5xl xl:text-6xl">
            {t("heroTitle1")}
            <span className="mt-1 block text-muted-foreground">{t("heroTitle2")}</span>
          </h1>

          {/* Los trozos resaltados van marcados dentro de la propia traducción:
              cada idioma coloca el énfasis sobre las palabras que le tocan. */}
          <p className="mt-7 max-w-lg text-lg leading-relaxed text-muted-foreground">
            {t.rich("heroDescription", {
              underline: (chunks) => (
                <span className="text-foreground underline decoration-orange-400/70 decoration-2 underline-offset-4">{chunks}</span>
              ),
              highlight: (chunks) => <span className="rounded-md bg-violet-500/15 px-1.5 py-0.5 text-foreground">{chunks}</span>,
            })}
          </p>

          <div className="mt-9 flex flex-col items-start gap-3 sm:flex-row sm:items-center">
            <CtaLink href="/sign-up">{t("heroCta")}</CtaLink>
            <CtaLink href="/how-it-works" variant="glass" arrow={false}>
              {tNav("howItWorks")}
            </CtaLink>
          </div>
          <p className="mt-4 text-xs text-muted-foreground">{t("heroSubtext")}</p>
        </div>

        <HeroStack />
      </div>
    </section>
  );
}
