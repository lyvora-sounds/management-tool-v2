import { auth } from "@clerk/nextjs/server";
import { notFound, redirect } from "next/navigation";
import { apiServerGet } from "@/lib/apiServer";
import { ADMIN_SETTINGS_HREF, adminPageDecision } from "@/lib/adminAccess";
import { isImpersonatingSession } from "@/lib/impersonation";

/**
 * Bookmarks to `/dashboard/admin` land on Settings → Admin for a board admin or
 * a platform admin. Everyone else, and any Clerk actor session, gets a 404.
 * Board impersonation is not visible here (no cookie); the client guard returns
 * that session to its board.
 */
export default async function AdminPage() {
  const { userId, actor } = await auth();
  if (!userId) redirect("/sign-in");

  const impersonating = isImpersonatingSession(actor as { sub?: string } | null);
  if (impersonating) notFound();

  const [me, boards] = await Promise.all([
    apiServerGet<{ isPlatformAdmin?: boolean }>("/v1/admin/me"),
    apiServerGet<{ isBoardAdmin?: boolean }>("/v1/board-impersonation/boards"),
  ]);

  const decision = adminPageDecision({
    isPlatformImpersonating: impersonating,
    isPlatformAdmin: Boolean(me.ok && me.data.isPlatformAdmin),
    isBoardAdmin: Boolean(boards.ok && boards.data.isBoardAdmin),
  });
  if (decision === "not-found") notFound();
  redirect(ADMIN_SETTINGS_HREF);
}
