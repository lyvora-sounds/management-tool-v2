import { LayoutDashboard, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { BoardCard } from "./BoardCard";
import { BoardListProps } from "./BoardList.types";

function EmptySection({ shared }: { shared?: boolean }) {
  const t = useTranslations("boards");
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-foreground/15 p-10 text-center">
      <span className="grid size-11 place-items-center rounded-xl border border-violet-400/25 bg-violet-500/10 text-violet-700 dark:text-violet-300">
        {shared ? <Users size={20} /> : <LayoutDashboard size={20} />}
      </span>
      <p className="text-sm text-muted-foreground">
        {shared ? t("emptyShared") : t("emptyOwn")}
      </p>
    </div>
  );
}

function BoardGrid({ boards }: { boards: BoardListProps["boards"] }) {
  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {boards.map((board) => (
        <BoardCard key={board.id} board={board} />
      ))}
    </div>
  );
}

export function BoardList({ boards }: BoardListProps) {
  const t = useTranslations("boards");
  const ownBoards = boards.filter((b) => b.isOwner);
  const sharedBoards = boards.filter((b) => !b.isOwner);

  if (boards.length === 0) {
    return <EmptySection />;
  }

  return (
    <div className="flex flex-col gap-10">
      <section className="flex flex-col gap-4">
        <div className="flex items-baseline gap-2.5">
          <h2 className="text-xl font-bold tracking-tight">{t("myBoards")}</h2>
          <span className="text-sm tabular-nums text-muted-foreground">{ownBoards.length}</span>
        </div>
        {ownBoards.length > 0 ? <BoardGrid boards={ownBoards} /> : <EmptySection />}
      </section>

      {sharedBoards.length > 0 && (
        <section className="flex flex-col gap-3">
          <div className="flex items-baseline gap-2.5">
            <h2 className="text-xl font-bold tracking-tight">{t("sharedWithMe")}</h2>
            <span className="text-sm tabular-nums text-muted-foreground">{sharedBoards.length}</span>
          </div>
          <BoardGrid boards={sharedBoards} />
        </section>
      )}
    </div>
  );
}
