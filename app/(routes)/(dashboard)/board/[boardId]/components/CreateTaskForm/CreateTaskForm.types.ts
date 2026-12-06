import type { BoardQuarterDto } from "@/lib/boardQuarters";

export type CreateTaskFormProps = {
  listId: string;
  boardQuarters?: BoardQuarterDto[];
};
