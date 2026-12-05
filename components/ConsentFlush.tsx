"use client";

import { useEffect, useRef } from "react";
import { useAuth } from "@clerk/nextjs";
import { useTranslations } from "next-intl";
import { apiFetch } from "@/lib/apiClient";
import { readCookieConsent } from "@/lib/cookieConsent";
import {
  flushPendingSignUpConsent,
  syncCookieConsentIfNeeded,
} from "@/lib/legalConsents";

/**
 * After Clerk reports a signed-in session, flush any pending sign-up consent
 * proof from sessionStorage and sync unsynced cookie preferences once.
 * Failures leave local proof intact for a later retry.
 */
export function ConsentFlush() {
  const { isLoaded, isSignedIn } = useAuth();
  const t = useTranslations("cookie");
  const ranForSession = useRef(false);

  useEffect(() => {
    if (!isLoaded || !isSignedIn) {
      ranForSession.current = false;
      return;
    }
    if (ranForSession.current) return;
    ranForSession.current = true;

    let cancelled = false;

    (async () => {
      try {
        await flushPendingSignUpConsent({ fetchImpl: apiFetch });
      } catch {
        // Network / unexpected — keep pending payload for retry
      }
      if (cancelled) return;

      const prefs = readCookieConsent();
      const proof = t("consentProofText", {
        functional: prefs?.functional ? "on" : "off",
      });
      try {
        await syncCookieConsentIfNeeded({
          fetchImpl: apiFetch,
          checkboxText: proof,
        });
      } catch {
        // Keep unsynced marker absent so a later load retries
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isLoaded, isSignedIn, t]);

  return null;
}
