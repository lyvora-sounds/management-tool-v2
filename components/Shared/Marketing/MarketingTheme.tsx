"use client";

import { useLayoutEffect } from "react";

/**
 * The public pages are dark. `html` gets the class before the first paint from the boot script in the root layout;
 * this keeps it while moving between public pages and puts it back the way it was when leaving (the app sets its own).
 */
export function MarketingTheme() {
  useLayoutEffect(() => {
    const root = document.documentElement;
    const had = root.classList.contains("dark");
    root.classList.add("dark");
    return () => {
      if (!had) root.classList.remove("dark");
    };
  }, []);
  return null;
}
