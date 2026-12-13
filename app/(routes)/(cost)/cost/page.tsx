import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { CostAnalysis } from "@/components/cost-analysis/CostAnalysis";

export const metadata = {
  title: "Infrastructure cost",
  robots: { index: false, follow: false },
};

export default async function CostPage() {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");
  return <CostAnalysis />;
}
