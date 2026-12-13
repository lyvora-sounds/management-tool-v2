import { Suspense } from "react";
import { auth, currentUser } from "@clerk/nextjs/server";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { InvestorsPortal } from "@/components/cost-analysis/InvestorsPortal";
import { isInvestorAuthorized } from "@/lib/investorsAccess";
import {
  canonicalInvestorsOrigin,
  primaryAppUrl,
  resolveRequestHost,
} from "@/lib/investorsHost";

function buildSearchSuffix(
  params: Record<string, string | string[] | undefined>,
): string {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (Array.isArray(value)) {
      for (const entry of value) qs.append(key, entry);
    } else if (typeof value === "string") {
      qs.set(key, value);
    }
  }
  const encoded = qs.toString();
  return encoded ? `?${encoded}` : "";
}

export default async function InvestorsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { userId } = await auth();
  if (!userId) {
    const investorsOrigin = canonicalInvestorsOrigin(
      resolveRequestHost(await headers()),
    );
    if (investorsOrigin) {
      const searchSuffix = buildSearchSuffix(await searchParams);
      const target = new URL(`/${searchSuffix}`, `${investorsOrigin}/`).toString();
      redirect(
        `${primaryAppUrl()}/sign-in?redirect_url=${encodeURIComponent(target)}`,
      );
    }
    redirect("/sign-in");
  }

  if (process.env.INVESTORS_ALLOWED_EMAILS?.trim()) {
    const user = await currentUser();
    const candidates = (user?.emailAddresses ?? []).map((entry) => ({
      emailAddress: entry.emailAddress,
      verified: entry.verification?.status === "verified",
    }));
    if (!isInvestorAuthorized(candidates)) {
      notFound();
    }
  }

  return (
    <Suspense>
      <InvestorsPortal />
    </Suspense>
  );
}
