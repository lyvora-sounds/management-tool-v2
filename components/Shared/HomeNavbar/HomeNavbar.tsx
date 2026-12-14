import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { getTranslations } from "next-intl/server";
import { CtaLink } from "@/components/Shared/Marketing/CtaLink";
import { NavbarBrand } from "@/components/Shared/KikiLogo/NavbarBrand";
import { ThemeToggle } from "@/components/Shared/Marketing/ThemeToggle";
import { LanguageSwitcher } from "@/components/Shared/LanguageSwitcher";

const LINK =
  "rounded-full px-3.5 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground";

export async function HomeNavbar() {
  const { userId } = await auth();
  const isSignedIn = !!userId;
  const t = await getTranslations("nav");

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center px-3 pt-3 sm:px-6 sm:pt-4">
      <div className="pointer-events-auto relative flex w-full max-w-5xl items-center justify-between rounded-full border border-foreground/10 bg-background/60 py-2 pl-5 pr-2 shadow-[0_10px_40px_-15px_rgb(0_0_0/0.25)] dark:shadow-[0_10px_40px_-15px_rgb(0_0_0/0.6)] backdrop-blur-xl">
        <NavbarBrand />

        {/* Centred on the pill itself, so the name folding up on the left does not push it. */}
        <nav className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-1 sm:flex">
          <Link href="/functions" className={LINK}>
            {t("functions")}
          </Link>
          <Link href="/how-it-works" className={LINK}>
            {t("howItWorks")}
          </Link>
          <Link href="/stats" className={LINK}>
            {t("stats")}
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <LanguageSwitcher />
          {isSignedIn ? (
            <CtaLink href="/dashboard" size="sm" arrow={false}>
              {t("goToDashboard")}
            </CtaLink>
          ) : (
            <>
              <CtaLink href="/sign-in" variant="glass" size="sm" arrow={false} className="hidden sm:inline-flex">
                {t("signIn")}
              </CtaLink>
              <CtaLink href="/sign-up" size="sm" arrow={false}>
                {t("signUp")}
              </CtaLink>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
