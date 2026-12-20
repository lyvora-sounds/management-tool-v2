import { redirect } from "next/navigation";
import { CreateBoardModal } from "../components/boards/CreateBoardModal/CreateBoardModal";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "../components/PageHeader";
import { BoardLibrary } from "../components/boards/BoardLibrary/BoardLibrary";
import { apiServerGet } from "@/lib/apiServer";
import type { ApiBoardCard } from "@/lib/api/types";

export default async function BoardsPage() {
  const read = await apiServerGet<ApiBoardCard[]>("/v1/me/boards");
  if (!read.ok) redirect("/sign-in");
  const boards = read.data;

  const t = await getTranslations("boards");

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 p-4 sm:p-8">
      <PageHeader eyebrow={t("totalCount", { count: boards.length })} title={t("title")} action={<CreateBoardModal />} />
      <BoardLibrary stats={boards.map((board) => ({ ...board, updatedAt: new Date(board.updatedAt) }))} />
    </div>
  );
}
