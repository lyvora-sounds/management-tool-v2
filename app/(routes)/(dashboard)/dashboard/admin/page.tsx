import { auth } from "@clerk/nextjs/server";
import { notFound, redirect } from "next/navigation";
import { apiServerGet } from "@/lib/apiServer";
import { adminPageDecision } from "@/lib/adminAccess";
import { isImpersonatingSession } from "@/lib/impersonation";
import { AdminBookmark } from "./AdminBookmark";

/**
 * Bookmarks to `/dashboard/admin`. Non-admins and any Clerk actor session get a
 * 404 on the server. An eligible admin is handed to the client: a live board
 * impersonation session 404s there (the token is not a cookie, so the server
 * cannot see it); otherwise the client goes to Settings → Admin.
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
  return <AdminBookmark />;
}
