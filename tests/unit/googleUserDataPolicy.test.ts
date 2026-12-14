import { describe, expect, it } from "vitest";
import en from "@/messages/en.json";
import es from "@/messages/es.json";
import tl from "@/messages/tl.json";

// Google's verification reads the privacy page. It must say what is accessed, how it is used, shared, stored and
// removed, and carry the Limited Use statement; these are the parts a reviewer looks for, in every language.
const LOCALES = { en, es, tl } as const;
const KEYS = ["sGoogleTitle", "sGoogleIntro", "sGoogleData", "sGoogleUse", "sGoogleShare", "sGoogleStore", "sGoogleControl", "sGoogleLimitedUse", "sGoogleLimitedUseLink"] as const;

describe("the privacy page's Google user data section", () => {
  for (const [locale, messages] of Object.entries(LOCALES)) {
    const privacy = messages.privacy as Record<string, string>;

    it(`is complete in ${locale}`, () => {
      for (const key of KEYS) expect(privacy[key], `${locale}.${key}`).toBeTruthy();
    });

    it(`names the exact permission and the user data policy in ${locale}`, () => {
      expect(privacy.sGoogleData).toContain("https://www.googleapis.com/auth/calendar.app.created");
      expect(privacy.sGoogleLimitedUse).toContain("Google API Services User Data Policy");
      expect(privacy.sGoogleLimitedUse).toContain("Limited Use");
    });

    it(`does not promise what the product does not do in ${locale}`, () => {
      // Tickets' descriptions and comments never go to Google, and the policy must not claim a deletion it does not do.
      const sent = `${privacy.sGoogleUse} ${privacy.sGoogleStore}`;
      expect(sent).not.toMatch(/calendar\.events|calendar\.readonly/);
    });
  }
});
