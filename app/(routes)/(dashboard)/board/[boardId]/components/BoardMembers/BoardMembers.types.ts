export type BoardOwner = {
  id: string;
  name: string | null;
  email: string;
};

export type Member = {
  id: string;
  role: string;
  user: { name: string | null; email: string };
};

/** Reaches the board through its organization or a team: managed there, not here. */
export type InheritedPerson = {
  id: string;
  name: string | null;
  email: string;
  role: "admin" | "member" | "viewer";
  via: "organization" | "team";
};

export type Invitation = {
  id: string;
  email: string;
  createdAt: string;
  source?: "board" | "organization";
  organizationId?: string | null;
};

export type Props = {
  boardId: string;
  open: boolean;
  onClose: () => void;
};
