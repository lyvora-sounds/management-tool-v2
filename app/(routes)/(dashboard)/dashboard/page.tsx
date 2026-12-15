import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { apiServerGet } from "@/lib/apiServer";
import type { ApiDashboard } from "@/lib/api/types";
import { CreateBoardModal } from "./components/boards/CreateBoardModal/CreateBoardModal";
import { DashboardStats } from "./components/DashboardStats/DashboardStats";
import { UpcomingTasks } from "./components/UpcomingTasks/UpcomingTasks";
import { RecentActivity } from "./components/RecentActivity/RecentActivity";
import { AssignedToMe } from "./components/AssignedToMe/AssignedToMe";
import { RecentBoards } from "./components/RecentBoards/RecentBoards";
import { PANEL, SectionLabel } from "./components/SectionLabel";
import { WeeklyActivity } from "./components/WeeklyActivity/WeeklyActivity";
import { PriorityBreakdownChart } from "./components/PriorityBreakdownChart/PriorityBreakdownChart";
import { Greeting } from "./components/Greeting/Greeting";
import { OnboardingChecklist } from "./components/OnboardingChecklist/OnboardingChecklist";
import { AccessDeniedNotice } from "./components/AccessDeniedNotice/AccessDeniedNotice";
import { isAccessDeniedAccess } from "@/lib/ticketShare";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ access?: string }>;
}) {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");
  const { access } = await searchParams;

  const read = await apiServerGet<ApiDashboard>("/v1/me/dashboard");
  if (!read.ok) {
    const tDash = await getTranslations("dashboard");
    const tCommon = await getTranslations("common");
    return (
      <div className="flex flex-col items-center justify-center h-screen gap-3">
        <p className="text-sm font-medium">{tDash("unavailable")}</p>
        <p className="text-xs text-muted-foreground">{tDash("unavailableHint")}</p>
        <a href="/dashboard" className="text-xs underline text-muted-foreground hover:text-foreground">
          {tCommon("retry")}
        </a>
      </div>
    );
  }

  const {
    boards,
    totalTasks,
    totalPending,
    overdue,
    completedThisWeek,
    upcomingTasks,
    recentActivity,
    assignedTasks,
    assignedTotal,
    priorityCounts,
    onboarding,
  } = read.data;
  const user = { id: read.data.userId, name: read.data.userName };
  const completedLast7 = read.data.completedLast7.map((at) => new Date(at));

  const now = new Date();
  const last7Days = new Date(now);
  last7Days.setDate(now.getDate() - 6);
  last7Days.setHours(0, 0, 0, 0);

  // Formatear fecha en zona local (YYYY-MM-DD) sin conversión UTC
  const toLocalKey = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

  // Construir array de los últimos 7 días con conteo de completadas
  const weeklyDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(last7Days);
    d.setDate(last7Days.getDate() + i);
    const key = toLocalKey(d);
    const count = completedLast7.filter((completedAt) => toLocalKey(completedAt) === key).length;
    return { date: key, count };
  });

  const tBoards = await getTranslations("boards");

  // Se deja de mostrar cuando el usuario la cierra y cuando ya no queda nada
  // por hacer: enseñar cinco checks verdes para siempre no ayuda a nadie.
  const showOnboarding = !onboarding.dismissed && !onboarding.isComplete;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 sm:p-8">
      {isAccessDeniedAccess(access) && <AccessDeniedNotice />}
      <Greeting name={user.name} />

      {showOnboarding && (
        <OnboardingChecklist state={onboarding} firstBoardId={boards[0]?.id} />
      )}

      <DashboardStats
        totalPending={totalPending}
        overdue={overdue}
        completedThisWeek={completedThisWeek}
        totalBoards={boards.length}
        totalTasks={totalTasks}
        completedTasks={totalTasks - totalPending}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="flex min-w-0 flex-col gap-6">
          <UpcomingTasks tasks={upcomingTasks} />
          <AssignedToMe tasks={assignedTasks} total={assignedTotal} userId={user.id} />
          <section className={PANEL}>
            <SectionLabel aside={<CreateBoardModal />}>{tBoards("myBoards")}</SectionLabel>
            <RecentBoards boards={boards} />
          </section>
        </div>

        <aside className="flex min-w-0 flex-col gap-6">
          <WeeklyActivity days={weeklyDays} />
          <PriorityBreakdownChart counts={priorityCounts} />
          <RecentActivity logs={recentActivity} />
        </aside>
      </div>
    </div>
  );
}
