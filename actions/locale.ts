"use server";

import { cookies } from "next/headers";
import { isLocale, type Locale } from "@/i18n/routing";

/** Sets NEXT_LOCALE (functional cookie). Client callers must gate on isFunctionalStorageAllowed(). */
export async function setLocale(locale: Locale) {
  if (!isLocale(locale)) return;

  const cookieStore = await cookies();
  cookieStore.set("NEXT_LOCALE", locale, {
    maxAge: 60 * 60 * 24 * 365,
    path: "/",
    sameSite: "lax",
  });
}
