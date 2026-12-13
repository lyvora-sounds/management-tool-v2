"use client";

import { useLayoutEffect } from "react";
import { readStoredMode, resolveDark } from "@/lib/marketingTheme";

/**
 * Day or night for the public pages: the stored choice, or the system's. `html` already has the right class from the
 * boot script in the root layout (no flash); this keeps it right while moving between public pages, follows the system
 * when no choice was made, and puts `html` back the way it was when leaving (the app sets its own).
 */
export function MarketingTheme() {
  useLayoutEffect(() => {
    const root = document.documentElement;
    const had = root.classList.contains("dark");
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => root.classList.toggle("dark", resolveDark(readStoredMode(), media.matches));
    apply();
    media.addEventListener("change", apply);
    return () => {
      media.removeEventListener("change", apply);
      root.classList.toggle("dark", had);
    };
  }, []);
  return null;
}
