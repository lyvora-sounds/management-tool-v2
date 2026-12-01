 export type Props = {
  content: string;
  onSave: (html: string) => void;
  onCancel: () => void;
  loading?: boolean;
  /** The board's other tickets, for `#`: the key a link is written with, and the title that finds it. */
  tickets?: { key: string; title: string }[];
  /** The board's people, for `@`. */
  people?: { id: string; name: string }[];
};

export type ToolbarButtonProps = {
  onClick: () => void;
  active?: boolean;
  title: string;
  children: React.ReactNode;
};