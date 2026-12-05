import { Suspense } from "react";
import { headers } from "next/headers";
import { SignUp } from "@clerk/nextjs";
import {
  originFromHostHeaders,
  resolveAllowedRedirectOrigins,
  resolvePostAuthRedirect,
} from "@/lib/loginRedirect";
import { SignUpConsentGate } from "./SignUpConsentGate";

const appearance = {
  layout: {
    logoPlacement: "none" as const,
    showOptionalFields: false,
  },
  variables: {
    colorPrimary: "hsl(0 0% 9%)",
    colorBackground: "hsl(0 0% 100%)",
    colorInputBackground: "hsl(0 0% 98%)",
    colorInputText: "hsl(0 0% 9%)",
    colorText: "hsl(0 0% 9%)",
    colorTextSecondary: "hsl(0 0% 45%)",
    colorNeutral: "hsl(0 0% 14%)",
    borderRadius: "0.625rem",
    fontFamily: "inherit",
    fontSize: "0.9rem",
  },
  elements: {
    card: "shadow-none border-0 p-0",
    rootBox: "w-full",
    cardBox: "w-full max-w-md",
    headerTitle: "text-2xl font-bold text-foreground",
    headerSubtitle: "text-muted-foreground text-sm",
    socialButtonsBlockButton:
      "border border-border bg-background hover:bg-muted text-foreground transition-colors",
    socialButtonsBlockButtonText: "font-medium",
    dividerLine: "bg-border",
    dividerText: "text-muted-foreground text-xs",
    formFieldLabel: "text-sm font-medium text-foreground",
    formFieldInput:
      "border border-border bg-background rounded-lg text-foreground placeholder:text-muted-foreground focus:ring-2 focus:ring-black/10 focus:border-black transition-colors",
    formButtonPrimary:
      "bg-zinc-900 hover:bg-zinc-800 active:bg-black text-white font-medium transition-colors",
    footerActionLink: "text-zinc-800 hover:text-black font-medium underline-offset-4 hover:underline",
    identityPreviewEditButton: "text-zinc-700 hover:text-black",
    formResendCodeLink: "text-zinc-700 hover:text-black",
    otpCodeFieldInput: "border border-border",
    alertText: "text-sm",
    formFieldErrorText: "text-destructive text-xs",
  },
};

type SignUpSearchParams = {
  redirect_url?: string | string[];
  returnUrl?: string | string[];
};

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<SignUpSearchParams>;
}) {
  const h = await headers();
  const requestOrigin = originFromHostHeaders({
    host: h.get("host"),
    forwardedHost: h.get("x-forwarded-host"),
    forwardedProto: h.get("x-forwarded-proto"),
  });
  const redirectUrl = resolvePostAuthRedirect(await searchParams, {
    allowedOrigins: resolveAllowedRedirectOrigins(
      requestOrigin ? [requestOrigin] : [],
    ),
  });
  return (
    <Suspense fallback={null}>
      <SignUpConsentGate>
        <SignUp
          appearance={appearance}
          forceRedirectUrl={redirectUrl}
          fallbackRedirectUrl={redirectUrl}
        />
      </SignUpConsentGate>
    </Suspense>
  );
}
