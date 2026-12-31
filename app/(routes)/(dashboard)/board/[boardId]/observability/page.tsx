import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ACCESS_DENIED_HREF } from "@/lib/ticketShare";
import { apiServerGet } from "@/lib/apiServer";
import { listsFromApi } from "@/lib/api/boardView";
import type { ApiBoardView } from "@/lib/api/types";
import { BoardObservability } from "../components/BoardObservability/BoardObservability";

interface BoardObservabilityPageProps {
  params: Promise<{ boardId: string }>;
}

export default async function BoardObservabilityPage({ params }: BoardObservabilityPageProps) {
  const { boardId } = await params;
  const read = await apiServerGet<ApiBoardView>(`/v1/boards/${encodeURIComponent(boardId)}/view`, { dates: "keep" });
  if (!read.ok) redirect(read.status === 401 ? "/sign-in" : ACCESS_DENIED_HREF);

  const view = read.data;
  return (
    <div className="flex flex-col h-full p-3 sm:p-6 gap-4 sm:gap-6 min-w-0">
      <Suspense fallback={null}>
        <BoardObservability
          boardId={boardId}
          boardKey={view.board.key}
          boardUsers={view.people}
          canManage={view.canManage}
          lists={listsFromApi(view)}
          standalone
        />
      </Suspense>
    </div>
  );
}
