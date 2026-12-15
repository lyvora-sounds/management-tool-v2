import type { BoardQuarterDto } from "@/lib/boardQuarters";

export type CreateTaskFormProps = {
  listId: string;
  boardQuarters?: BoardQuarterDto[];
  /** The epic the board is filtered by: new tickets are created inside it. */
  defaultEpic?: { id: string; title: string; color: string } | null;
};
