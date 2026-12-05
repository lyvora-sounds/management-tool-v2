import type { BoardUser } from "../TaskCard/TaskCard.types";

export type Props = {
  taskId: string;
  boardUsers: BoardUser[];
  codeReviewer: BoardUser | null | undefined;
  canManage: boolean;
  memberCanAssign: boolean;
  onCodeReviewerChange: (codeReviewer: BoardUser | null) => void;
};
