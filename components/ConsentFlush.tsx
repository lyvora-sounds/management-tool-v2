"use client";

import { useEffect, useRef } from "react";
import { useAuth } from "@clerk/nextjs";
import { useTranslations } from "next-intl";
import { apiFetch } from "@/lib/apiClient";
import { readCookieConsent } from "@/lib/cookieConsent";
import {
  consentFlushRetryDelayMs,
  runConsentFlushPass,
} from "@/lib/legalConsents";

/**
 * After Clerk reports a signed-in session, flush any pending sign-up consent
 * proof from sessionStorage and sync unsynced cookie preferences.
 * Marks the session complete only after both succeed; failures retry with
 * short backoff so a transient 401 (user row not ready) does not drop proof.
 * An in-flight guard avoids overlapping passes when the effect re-runs
 * (e.g. Strict Mode) without permanently blocking retries after failure.
 */
export function ConsentFlush() {
  const { isLoaded, isSignedIn } = useAuth();
  const t = useTranslations("cookie");
  const completedForSession = useRef(false);
  const inFlight = useRef(false);
  const attempts = useRef(0);

  useEffect(() => {
    if (!isLoaded || !isSignedIn) {
      completedForSession.current = false;
      inFlight.current = false;
      attempts.current = 0;
      return;
    }
    if (completedForSession.current || inFlight.current) return;

    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;

    const finishPass = (result: "complete" | "retry") => {
      inFlight.current = false;
      if (cancelled) return;
      if (result === "complete") {
        completedForSession.current = true;
        return;
      }
      const delay = consentFlushRetryDelayMs(attempts.current);
      if (delay == null) return;
      retryTimer = setTimeout(() => {
        if (!cancelled) void run();
      }, delay);
    };

    const run = async () => {
      if (cancelled || completedForSession.current || inFlight.current) return;
      inFlight.current = true;
      attempts.current += 1;

      const prefs = readCookieConsent();
      const proof = t("consentProofText", {
        functional: prefs?.functional ? "on" : "off",
      });

      let result: "complete" | "retry" = "retry";
      try {
        result = await runConsentFlushPass({
          fetchImpl: apiFetch,
          cookieProofText: proof,
        });
      } catch {
        result = "retry";
      }
      finishPass(result);
    };

    void run();

    return () => {
      cancelled = true;
      // Allow a Strict Mode remount to start a fresh pass. Duplicate sign-up
      // POSTs are prevented by claiming pending in flushPendingSignUpConsent
      // before await.
      inFlight.current = false;
      if (retryTimer !== undefined) clearTimeout(retryTimer);
    };
  }, [isLoaded, isSignedIn, t]);

  return null;
}
