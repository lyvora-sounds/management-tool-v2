export interface BoardWithStats {
  id: string;
  title: string;
  color: string | null;
  updatedAt: Date;
  isOwner: boolean;
  totalTasks: number;
  completedTasks: number;
  totalLists: number;
}

export interface BoardCardProps {
  board: BoardWithStats;
  /** The star of the Library; without a handler there is no star. */
  favorite?: boolean;
  isPrivate?: boolean;
  onToggleFavorite?: (id: string, favorite: boolean) => void;
  onDeleted?: (id: string) => void;
}
