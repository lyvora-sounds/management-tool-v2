export type CommentItem = {
  id: string;
  content: string;
  createdAt: string;
  user: { name: string | null; email: string; isAgent?: boolean };
  // Cambio que Kiki aplicó con este comentario; `reverted` = ya se deshizo.
  change?: { id: string; reverted: boolean } | null;
  // Sugerencia de triage; `pending` = aún sin aplicar.
  suggestion?: { pending: boolean } | null;
};

export type TaskCommentsProps = {
  taskId: string;
  // The board of the ticket: where Claude's availability is read from.
  boardId?: string;
  // Personas del tablero que se pueden mencionar con «@».
  members?: { id: string; name: string | null; email: string }[];
  // Avisa del número de comentarios cuando termina la primera carga y cada vez que cambia.
  onCountChange?: (count: number) => void;
  // For the Worklogs panel: who is looking, and whether they administer the board (they may change anyone's entry).
  ownUserId?: string;
  canManage?: boolean;
};
