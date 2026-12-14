"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { useTranslations } from "next-intl";
import { storeMode } from "@/lib/marketingTheme";

/** Sun or moon: switches the public pages (and, once signed in, the app) between day and night. */
export function ThemeToggle() {
  const t = useTranslations("landing");
  const [dark, setDark] = useState(true);

  useEffect(() => {
    const root = document.documentElement;
    const read = () => setDark(root.classList.contains("dark"));
    read();
    const observer = new MutationObserver(read);
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  return (
    <button
      type="button"
      onClick={() => {
        const next = dark ? "light" : "dark";
        document.documentElement.classList.toggle("dark", next === "dark");
        storeMode(next);
      }}
      aria-label={dark ? t("themeToLight") : t("themeToDark")}
      title={dark ? t("themeToLight") : t("themeToDark")}
      className="flex size-8 cursor-pointer items-center justify-center rounded-full border border-foreground/10 bg-foreground/5 text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground"
    >
      {dark ? <Sun size={15} aria-hidden /> : <Moon size={15} aria-hidden />}
    </button>
  );
}
