import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { esES } from "@clerk/localizations";
import { Outfit, Figtree } from "next/font/google";
import { RequestIdToaster } from "@/components/Shared/RequestIdToaster/RequestIdToaster";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import "./globals.css";
import { cn } from "@/lib/utils";
import { CookieBanner } from "@/components/CookieBanner";
import { ConsentFlush } from "@/components/ConsentFlush";
import { RouteProgress } from "@/components/Shared/RouteProgress/RouteProgress";
import { APPEARANCE_COOKIE } from "@/lib/appearance";
import { investorsOrigins } from "@/lib/investorsHost";

// Aplica la apariencia guardada antes del primer pintado, solo en las rutas de
// la app. Las páginas públicas siguen la misma elección (cookie) o, sin ella, el sistema
// (MarketingTheme lo mantiene al navegar). El Provider toma el relevo al montar.
const APPEARANCE_BOOT_SCRIPT = `(function(){try{
if(/^\\/(functions|how-it-works|stats|privacy|terms|cookies)?\\/?$/.test(location.pathname)){var c=document.cookie.match(/(?:^|; )${APPEARANCE_COOKIE}=([^;]+)/),md="system";try{md=JSON.parse(decodeURIComponent(c[1])).mode||"system"}catch(e){}if(md==="dark"||(md!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark");return;}
if(!/^\\/(dashboard|board)(\\/|$)/.test(location.pathname))return;
var m=document.cookie.match(/(?:^|; )${APPEARANCE_COOKIE}=([^;]+)/);if(!m)return;
var a=JSON.parse(decodeURIComponent(m[1])),r=document.documentElement;
var d=a.mode==="dark"||(a.mode==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);
if(d)r.classList.add("dark");
if(a.density==="compact")r.dataset.density="compact";
if(a.style==="soft"||a.style==="sharp")r.dataset.style=a.style;
}catch(e){}})();`;

const figtree = Figtree({subsets:['latin'],variable:'--font-sans'});

const outfit = Outfit({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  const locale = await getLocale();
  const title = t("title");
  const description = t("description");

  return {
    title: {
      default: title,
      template: "%s | Kiki",
    },
    description,
    keywords:
      locale === "es"
        ? ["gestión de proyectos", "kanban", "tickets", "colaboración", "equipos", "productividad"]
        : locale === "tl"
          ? ["pamamahala ng proyekto", "kanban", "tickets", "kolaborasyon", "mga team", "produktibidad"]
          : ["project management", "kanban", "tickets", "collaboration", "teams", "productivity"],
    authors: [{ name: "Kiki" }],
    creator: "Kiki",
    metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "https://kikiboard.xyz"),
    openGraph: {
      title,
      description: t("ogDescription"),
      url: "https://kikiboard.xyz",
      siteName: "Kiki",
      locale: locale === "es" ? "es_ES" : locale === "tl" ? "fil_PH" : "en_US",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: t("ogDescription"),
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getLocale();
  const messages = await getMessages();

  return (
    <html
      lang={locale}
      className={cn("font-sans", figtree.variable)}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: APPEARANCE_BOOT_SCRIPT }} />
      </head>
      <body className={outfit.className}>
        <ClerkProvider
          localization={locale === "es" ? esES : undefined}
          allowedRedirectOrigins={investorsOrigins()}
        >
          <NextIntlClientProvider key={locale} locale={locale} messages={messages}>
            <RouteProgress />
            {children}
            <RequestIdToaster />
            <ConsentFlush />
            <CookieBanner />
          </NextIntlClientProvider>
        </ClerkProvider>
      </body>
    </html>
  );
}

