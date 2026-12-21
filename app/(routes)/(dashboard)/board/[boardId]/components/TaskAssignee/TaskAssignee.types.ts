import type { BoardUser } from "../TaskCard/TaskCard.types";

export type Props = {
  taskId: string;
  // Where Claude's availability is read from; without it Claude is not offered.
  boardId?: string;
  boardUsers: BoardUser[];
  assignee: BoardUser | null | undefined;
  canManage: boolean;
  memberCanAssign: boolean;
  onAssigneeChange: (assignee: BoardUser | null) => void;
};
