import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { AdminImpersonationClient } from "./AdminImpersonationClient";

export default async function AdminPage() {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");
  return <AdminImpersonationClient />;
}
