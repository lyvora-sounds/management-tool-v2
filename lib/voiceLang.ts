import { isFunctionalStorageAllowed } from "@/lib/cookieConsent";

export type VoiceLang = "es-ES" | "en-US";

/** Browser storage key for the last voice input language picked by the user. */
export const VOICE_LANG_KEY = "kiki.voice.lang";

function isVoiceLang(value: string | null): value is VoiceLang {
  return value === "es-ES" || value === "en-US";
}

/** Picks the default speech recognition language from the active UI locale. */
export function defaultVoiceLangForLocale(locale: string): VoiceLang {
  return locale.toLowerCase().startsWith("es") ? "es-ES" : "en-US";
}

/** Reads an explicit override, then the stored preference, falling back to the UI locale. */
export function readVoiceLang(locale: string, explicitDefault?: VoiceLang): VoiceLang {
  if (explicitDefault) return explicitDefault;
  try {
    const stored = typeof localStorage !== "undefined" ? localStorage.getItem(VOICE_LANG_KEY) : null;
    if (isVoiceLang(stored)) return stored;
  } catch {
    // Ignore unavailable storage and use the locale default.
  }
  return defaultVoiceLangForLocale(locale);
}

/** Persists the user's chosen voice language when functional browser storage is allowed. */
export function writeVoiceLang(lang: VoiceLang): void {
  try {
    if (!isFunctionalStorageAllowed() || typeof localStorage === "undefined") return;
    localStorage.setItem(VOICE_LANG_KEY, lang);
  } catch {
    // Ignore storage errors so language toggling still works for the current session.
  }
}
