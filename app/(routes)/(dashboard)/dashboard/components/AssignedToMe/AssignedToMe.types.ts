export interface BoardListSummary {
  id: string;
  title: string;
  order: number;
  stage?: "backlog" | "active" | "done" | null;
  effectiveStage?: "backlog" | "active" | "done";
}

export interface AssignedTask {
  id: string;
  title: string;
  completed: boolean;
  priority: string | null;
  dueDate: Date | string | null;
  quarter?: string | null;
  assigneeId?: string | null;
  qaId?: string | null;
  collaborators?: { userId: string }[];
  epic?: { id: string; title: string; color: string } | null;
  _count?: { comments: number; attachments: number };
  subtasks?: { id: string; completed: boolean }[];
  list: {
    id: string;
    title: string;
    board: {
      id: string;
      title: string;
      list?: BoardListSummary[];
    };
  };
}

export interface AssignedToMeProps {
  tasks: AssignedTask[];
  /** Every open ticket the person is on: `tasks` holds only the first few. */
  total: number;
  userId: string;
}

