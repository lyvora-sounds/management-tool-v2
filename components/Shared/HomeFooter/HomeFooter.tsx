"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { KikiLogo } from "@/components/Shared/KikiLogo/KikiLogo";
import { openCookiePreferences } from "@/lib/cookieConsent";
import { LEGAL_CONFIG } from "@/lib/legalConfig";

const LINK = "text-muted-foreground transition-colors hover:text-foreground";

function Column({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3 text-sm">
      <p className="font-semibold text-foreground">{title}</p>
      {children}
    </div>
  );
}

export function HomeFooter() {
  const tNav = useTranslations("nav");
  const tHome = useTranslations("home");
  const tLanding = useTranslations("landing");

  return (
    <footer className="relative mt-8 overflow-hidden border-t border-foreground/10">
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-x-6 gap-y-10 px-4 pb-10 pt-16 sm:px-8 lg:grid-cols-[1.6fr_1fr_1fr_1fr] lg:gap-12">
        <div className="col-span-2 flex max-w-xs flex-col gap-4 lg:col-span-1">
          <Link href="/" className="flex items-center gap-2.5 text-lg font-semibold text-foreground">
            <KikiLogo size={22} />
            {LEGAL_CONFIG.platformName}
          </Link>
          <p className="text-sm leading-relaxed text-muted-foreground">{tLanding("footerTagline")}</p>
        </div>

        <Column title={tLanding("footerProduct")}>
          <Link href="/functions" className={LINK}>
            {tNav("functions")}
          </Link>
          <Link href="/how-it-works" className={LINK}>
            {tNav("howItWorks")}
          </Link>
          <Link href="/stats" className={LINK}>
            {tNav("stats")}
          </Link>
        </Column>

        <Column title={tLanding("footerLegal")}>
          <Link href="/terms" className={LINK}>
            {tHome("footerTerms")}
          </Link>
          <Link href="/privacy" className={LINK}>
            {tHome("footerPrivacy")}
          </Link>
          <Link href="/cookies" className={LINK}>
            {tHome("footerCookies")}
          </Link>
          <button type="button" onClick={openCookiePreferences} className={`${LINK} cursor-pointer text-left`}>
            {tHome("footerCookieSettings")}
          </button>
        </Column>

        <Column title={tLanding("footerAccount")}>
          <Link href="/sign-in" className={LINK}>
            {tNav("signIn")}
          </Link>
          <Link href="/sign-up" className={LINK}>
            {tNav("signUp")}
          </Link>
        </Column>
      </div>

      <div className="mx-auto max-w-6xl px-4 pb-4 text-xs text-muted-foreground sm:px-8">
        © {new Date().getFullYear()} {LEGAL_CONFIG.platformName}. {tHome("footerRights")}
      </div>

      {/* The name, large and faded into the page, as the last thing on it. */}
      <div
        aria-hidden
        className="pointer-events-none -mb-[0.18em] select-none text-center text-[19vw] font-bold leading-none tracking-tighter text-transparent [background-clip:text] bg-gradient-to-b from-foreground/15 to-transparent lg:text-[13rem]"
        style={{ WebkitBackgroundClip: "text" }}
      >
        {LEGAL_CONFIG.platformName}
      </div>
    </footer>
  );
}
