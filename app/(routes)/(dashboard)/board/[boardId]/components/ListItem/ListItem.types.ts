import type { BoardQuarterDto } from "@/lib/boardQuarters";
import type { BoardUser, ListWithTasks } from "../TaskCard/TaskCard.types";

export type ListItemProps = {
  list: ListWithTasks;
  boardId: string;
  canManage: boolean;
  boardUsers: BoardUser[];
  memberCanAssign: boolean;
  boardQuarters?: BoardQuarterDto[];
  defaultEpic?: { id: string; title: string; color: string } | null;
}
