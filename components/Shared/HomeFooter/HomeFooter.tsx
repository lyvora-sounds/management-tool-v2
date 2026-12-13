"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { KikiLogo } from "@/components/Shared/KikiLogo/KikiLogo";
import { openCookiePreferences } from "@/lib/cookieConsent";
import { LEGAL_CONFIG } from "@/lib/legalConfig";

export function HomeFooter() {
  const tNav = useTranslations("nav");
  const tHome = useTranslations("home");

  return (
    <footer className="mx-auto flex w-full max-w-6xl flex-col gap-8 border-t border-foreground/10 px-4 py-10 text-sm text-muted-foreground sm:px-8">
      <div className="flex flex-col items-center justify-between gap-6 lg:flex-row lg:items-start">
        <Link href="/" className="flex items-center gap-2.5 text-base font-semibold text-foreground">
          <KikiLogo size={20} />
          {LEGAL_CONFIG.platformName}
        </Link>
        <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 lg:justify-end">
        <Link
          href="/terms"
          className="hover:text-foreground transition-colors"
        >
          {tHome("footerTerms")}
        </Link>
        <Link
          href="/privacy"
          className="hover:text-foreground transition-colors"
        >
          {tHome("footerPrivacy")}
        </Link>
        <Link
          href="/cookies"
          className="hover:text-foreground transition-colors"
        >
          {tHome("footerCookies")}
        </Link>
        <button
          type="button"
          onClick={openCookiePreferences}
          className="hover:text-foreground transition-colors cursor-pointer"
        >
          {tHome("footerCookieSettings")}
        </button>
        <Link
          href="/sign-in"
          className="hover:text-foreground transition-colors"
        >
          {tNav("signIn")}
        </Link>
        <Link
          href="/sign-up"
          className="hover:text-foreground transition-colors"
        >
          {tNav("signUp")}
        </Link>
        </div>
      </div>
      <p className="text-center text-xs lg:text-left">
        © {new Date().getFullYear()} {LEGAL_CONFIG.platformName}. {tHome("footerRights")}
      </p>
    </footer>
  );
}
