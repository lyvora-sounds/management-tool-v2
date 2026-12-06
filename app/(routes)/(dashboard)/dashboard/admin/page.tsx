import { auth } from "@clerk/nextjs/server";
import { notFound, redirect } from "next/navigation";
import { apiServerGet } from "@/lib/apiServer";
import { AdminImpersonationClient } from "./AdminImpersonationClient";

/**
 * Platform-admin only. Server-gates on `/v1/admin/me` so non-admins never load the shell
 * (defense in depth; API still 403s).
 */
export default async function AdminPage() {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  const me = await apiServerGet<{ isPlatformAdmin?: boolean }>("/v1/admin/me");
  if (!me.ok || !me.data.isPlatformAdmin) notFound();

  return <AdminImpersonationClient />;
}
