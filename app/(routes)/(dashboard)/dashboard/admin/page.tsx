import { auth } from "@clerk/nextjs/server";
import { notFound, redirect } from "next/navigation";
import { apiServerGet } from "@/lib/apiServer";
import { isImpersonatingSession, shouldHideAdminPage } from "@/lib/impersonation";
import { AdminImpersonationClient } from "./AdminImpersonationClient";

/**
 * Platform-admin only, and never while impersonating.
 * Server-gates on Clerk `actor` + `/v1/admin/me` so target-user sessions never
 * see admin chrome (defense in depth; API still 403s).
 */
export default async function AdminPage() {
  const { userId, actor } = await auth();
  if (!userId) redirect("/sign-in");

  const impersonating = isImpersonatingSession(actor as { sub?: string } | null);
  if (impersonating) notFound();

  const me = await apiServerGet<{ isPlatformAdmin?: boolean }>("/v1/admin/me");
  if (
    shouldHideAdminPage({
      isPlatformAdmin: Boolean(me.ok && me.data.isPlatformAdmin),
      isImpersonating: impersonating,
    })
  ) {
    notFound();
  }

  return <AdminImpersonationClient />;
}
