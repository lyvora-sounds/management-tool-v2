"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, ArrowRightLeft, Building2, Check, ChevronDown, ChevronsUpDown, Clock, FolderKanban, Github, UserPlus, Loader2, Mail, Plus, Search, Trash2, Users, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CreateBoardModal } from "../components/boards/CreateBoardModal/CreateBoardModal";
import { useBoardPolling } from "@/hooks/use-board-polling";
import { apiFetch } from "@/lib/apiClient";
import { GithubConnection } from "./GithubConnection";
import { ClaudeAgentSettings } from "./ClaudeAgentSettings";
import { ClaudeLogo } from "@/components/Shared/ClaudeLogo";
import { PageHeader } from "../components/PageHeader";
import { OrgAvatar, OrgTabs, RolePill } from "./orgUi";
import { cn } from "@/lib/utils";
import { ChoiceSelect } from "@/components/ui/choice-select";
import { useConfirm } from "@/components/ui/confirm-dialog";

type Board = { id: string; title: string; color: string | null; canMove: boolean };
type Organization = {
  id: string;
  name: string;
  description: string | null;
  role: "owner" | "admin" | "member";
  boards: Board[];
  _count: { boards: number; members: number; teams: number };
};
type Member = { role: string; user: { id: string; name: string | null; email: string } };
type AvailablePerson = Member["user"] & { organizations: { id: string; name: string }[] };
type PendingInvitation = {
  id: string;
  email: string;
  status: string;
  role: string;
  expiresAt: string;
  organizationId: string;
  createdAt: string;
  source?: "organization" | "board";
  boardId?: string | null;
  boardTitle?: string | null;
};
type Team = { id: string; name: string; members: { user: Member["user"] }[]; boardAccess: { role: string; board: { id: string; title: string } }[] };

const looksLikeEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

/** Split a free-text field into unique emails (comma, semicolon, or whitespace). */
const parseEmails = (value: string) =>
  [...new Set(value.split(/[,;\s]+/).map((part) => part.trim().toLowerCase()).filter(Boolean))];

/** Keep the viewport where the user left it after React reflows (focus/open/expand must not yank scroll). */
async function withPreservedScroll<T>(work: () => Promise<T> | T): Promise<T> {
  const y = typeof window === "undefined" ? 0 : window.scrollY;
  const result = await work();
  if (typeof window !== "undefined") {
    const restore = () => window.scrollTo({ top: y, left: 0, behavior: "instant" });
    restore();
    requestAnimationFrame(() => {
      restore();
      requestAnimationFrame(restore);
    });
  }
  return result;
}

export function OrganizationsClient({
  githubNotice = null,
  githubOrganizationId = null,
}: {
  githubNotice?: "connected" | "error" | "requested" | "updated" | "waiting" | "choose" | null;
  githubOrganizationId?: string | null;
}) {
  const t = useTranslations("organizations");
  const tCommon = useTranslations("common");
  const router = useRouter();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [orgTab, setOrgTab] = useState<"members" | "teams" | "github" | "claude">(githubNotice && githubNotice !== "error" ? "github" : "members");
  const [expanded, setExpanded] = useState<string | null>(
    githubNotice && githubNotice !== "error" ? githubOrganizationId : null,
  );
  const [members, setMembers] = useState<Record<string, Member[]>>({});
  const [teams, setTeams] = useState<Record<string, Team[]>>({});
  const [availablePeople, setAvailablePeople] = useState<Record<string, AvailablePerson[]>>({});
  const [pendingInvitations, setPendingInvitations] = useState<Record<string, PendingInvitation[]>>({});
  const [selectedEmails, setSelectedEmails] = useState<string[]>([]);
  const [inviteEmails, setInviteEmails] = useState<string[]>([]);
  const [memberSearch, setMemberSearch] = useState("");
  const [memberPickerOpen, setMemberPickerOpen] = useState(false);
  const [searchingPeople, setSearchingPeople] = useState(false);
  const [memberRole, setMemberRole] = useState("member");
  const [submittingPeople, setSubmittingPeople] = useState(false);
  const [updatingMember, setUpdatingMember] = useState<string | null>(null);
  const [teamName, setTeamName] = useState("");
  const [teamMemberSelection, setTeamMemberSelection] = useState<Record<string, string>>({});
  const [teamBoardSelection, setTeamBoardSelection] = useState<Record<string, string>>({});
  const [teamBoardRole, setTeamBoardRole] = useState<Record<string, string>>({});
  const [createOpen, setCreateOpen] = useState(false);
  const [movingBoard, setMovingBoard] = useState<{ board: Board; source: Organization } | null>(null);
  const [destinationId, setDestinationId] = useState("");
  const [moveStep, setMoveStep] = useState<"select" | "confirm">("select");
  const [moveConfirmation, setMoveConfirmation] = useState("");
  const [moving, setMoving] = useState(false);
  const noticedGithub = useRef(false);
  const memberSearchRef = useRef<HTMLInputElement>(null);

  const loadOrganizations = useCallback(async () => {
    const response = await apiFetch("/api/organizations", { cache: "no-store" });
    if (!response.ok) throw new Error();
    const data = await response.json();
    await withPreservedScroll(() => {
      setOrganizations(data);
    });
  }, []);

  useEffect(() => {
    apiFetch("/api/organizations")
      .then(async (response) => {
        if (!response.ok) throw new Error();
        setOrganizations(await response.json());
      })
      .catch(() => toast.error(t("loadError")))
      .finally(() => setLoading(false));
  }, [t]);

  useEffect(() => {
    if (!expanded) return;
    const timer = window.setTimeout(() => {
      setSearchingPeople(true);
      apiFetch(`/api/organizations/${expanded}/available-members?q=${encodeURIComponent(memberSearch)}`)
        .then(async (response) => response.ok ? response.json() : [])
        .then((people) =>
          withPreservedScroll(() => {
            setAvailablePeople((value) => ({ ...value, [expanded]: people }));
          }),
        )
        .finally(() => setSearchingPeople(false));
    }, 250);
    return () => window.clearTimeout(timer);
  }, [expanded, memberSearch]);

  const loadDetails = useCallback(async (organizationId: string, search = "") => {
    const [membersResponse, teamsResponse, peopleResponse, invitationsResponse] = await Promise.all([
      apiFetch(`/api/organizations/${organizationId}/members`, { cache: "no-store" }),
      apiFetch(`/api/organizations/${organizationId}/teams`, { cache: "no-store" }),
      apiFetch(`/api/organizations/${organizationId}/available-members?q=${encodeURIComponent(search)}`, { cache: "no-store" }),
      apiFetch(`/api/organizations/${organizationId}/invitations`, { cache: "no-store" }),
    ]);
    if ([membersResponse, teamsResponse, peopleResponse, invitationsResponse].some((response) => response.status >= 500)) {
      throw new Error("Unable to load organization details");
    }
    const memberData = membersResponse.ok ? await membersResponse.json() : [];
    const teamData = teamsResponse.ok ? await teamsResponse.json() : [];
    const peopleData = peopleResponse.ok ? await peopleResponse.json() : [];
    const invitationData = invitationsResponse.ok ? await invitationsResponse.json() : [];
    await withPreservedScroll(() => {
      setMembers((value) => ({ ...value, [organizationId]: memberData }));
      setTeams((value) => ({ ...value, [organizationId]: teamData }));
      setAvailablePeople((value) => ({ ...value, [organizationId]: peopleData }));
      setPendingInvitations((value) => ({ ...value, [organizationId]: invitationData }));
    });
  }, []);

  useEffect(() => {
    if (!githubNotice || noticedGithub.current) return;
    noticedGithub.current = true;
    void fetch("/api/integrations/github/result", { method: "POST" });
    if (githubNotice === "connected") toast.success(t("githubConnected"));
    else if (githubNotice === "updated") toast.success(t("githubUpdated"));
    else if (githubNotice === "requested") toast.info(t("githubRequested"));
    else if (githubNotice === "waiting") toast.info(t("githubWaiting"));
    else if (githubNotice === "choose") toast.info(t("githubChoose"));
    else toast.error(t("githubConnectError"));
    if (githubNotice !== "error" && githubOrganizationId) {
      queueMicrotask(() => { void loadDetails(githubOrganizationId); });
    }
    router.replace("/dashboard/organizations");
  }, [githubNotice, githubOrganizationId, loadDetails, router, t]);

  const refreshOrganizations = useCallback(async () => {
    await Promise.all([
      loadOrganizations(),
      ...(expanded ? [loadDetails(expanded, memberSearch)] : []),
    ]);
  }, [expanded, memberSearch, loadDetails, loadOrganizations]);

  useBoardPolling(refreshOrganizations);

  useEffect(() => {
    if (!memberPickerOpen) return;
    const y = window.scrollY;
    memberSearchRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: y, left: 0, behavior: "instant" });
  }, [memberPickerOpen]);

  const resetMemberForm = () => {
    setSelectedEmails([]);
    setInviteEmails([]);
    setMemberSearch("");
    setMemberPickerOpen(false);
    setMemberRole("member");
  };

  const toggle = async (organizationId: string) => {
    await withPreservedScroll(async () => {
      // Expanding content under a focused header makes the browser scroll that header into view.
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      const next = expanded === organizationId ? null : organizationId;
      setExpanded(next);
      if (next !== expanded) setOrgTab("members");
      resetMemberForm();
      if (next) await loadDetails(next);
    });
  };

  const openMemberPicker = (open: boolean) => {
    const y = window.scrollY;
    setMemberPickerOpen(open);
    requestAnimationFrame(() => window.scrollTo({ top: y, left: 0, behavior: "instant" }));
  };

  const createOrganization = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    const response = await apiFetch("/api/organizations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, description }),
    });
    if (response.ok) {
      setName("");
      setDescription("");
      setCreateOpen(false);
      await loadOrganizations();
      toast.success(t("created"));
    } else toast.error(t("createError"));
    setCreating(false);
  };

  const toggleSelectedEmail = (email: string) => {
    const normalized = email.toLowerCase();
    setInviteEmails((current) => current.filter((item) => item !== normalized));
    setSelectedEmails((current) =>
      current.includes(normalized) ? current.filter((item) => item !== normalized) : [...current, normalized],
    );
  };

  const removeQueuedEmail = (email: string) => {
    const normalized = email.toLowerCase();
    setSelectedEmails((current) => current.filter((item) => item !== normalized));
    setInviteEmails((current) => current.filter((item) => item !== normalized));
  };

  const submitPeople = async (
    organizationId: string,
    overrides?: { selectedEmails?: string[]; inviteEmails?: string[]; memberSearch?: string },
  ) => {
    const available = availablePeople[organizationId] ?? [];
    const availableEmails = new Set(available.map((person) => person.email.toLowerCase()));
    const typed = parseEmails(overrides?.memberSearch ?? memberSearch);
    const toAdd = new Set((overrides?.selectedEmails ?? selectedEmails).map((email) => email.toLowerCase()));
    const toInvite = new Set((overrides?.inviteEmails ?? inviteEmails).map((email) => email.toLowerCase()));
    const invalid: string[] = [];

    for (const email of typed) {
      if (availableEmails.has(email)) {
        toAdd.add(email);
        toInvite.delete(email);
      } else if (looksLikeEmail(email)) toInvite.add(email);
      else invalid.push(email);
    }

    if (toAdd.size === 0 && toInvite.size === 0) {
      if (invalid.length > 0) toast.error(t("invalidInviteEmail"));
      return;
    }

    setSubmittingPeople(true);
    let added = 0;
    let invited = 0;
    let firstFailure: string | null = invalid.length > 0 ? t("invalidInviteEmail") : null;

    if (toAdd.size > 0) {
      const response = await apiFetch(`/api/organizations/${organizationId}/members/batch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emails: [...toAdd], role: memberRole }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        firstFailure ??= data?.message ?? data?.error ?? t("memberError");
      } else {
        added = data?.added?.length ?? 0;
        const failed = data?.failed ?? [];
        if (failed.length > 0) firstFailure ??= failed[0]?.message ?? t("memberError");
      }
    }

    if (toInvite.size > 0) {
      const response = await apiFetch(`/api/organizations/${organizationId}/invitations/batch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emails: [...toInvite], role: memberRole }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        firstFailure ??= data?.message ?? data?.error ?? t("inviteError");
      } else {
        invited = data?.invited?.length ?? 0;
        const failed = data?.failed ?? [];
        if (failed.length > 0) firstFailure ??= failed[0]?.message ?? t("inviteError");
      }
    }

    resetMemberForm();
    await Promise.all([loadDetails(organizationId), loadOrganizations()]);
    if (added > 0) toast.success(t("membersAdded", { count: added }));
    if (invited > 0) toast.success(t("invitesSent", { count: invited }));
    if (firstFailure) toast.error(firstFailure);
    setSubmittingPeople(false);
  };

  /** Queue typed emails as invite chips (or select matching collaborators). */
  const queueEmailFromSearch = (organizationId: string) => {
    const typed = parseEmails(memberSearch);
    if (typed.length === 0) return;
    const available = availablePeople[organizationId] ?? [];
    const availableEmails = new Set(available.map((person) => person.email.toLowerCase()));
    const nextSelected = new Set(selectedEmails);
    const nextInvites = new Set(inviteEmails);
    let sawInvalid = false;
    for (const email of typed) {
      if (availableEmails.has(email)) {
        nextSelected.add(email);
        nextInvites.delete(email);
      } else if (looksLikeEmail(email)) {
        nextInvites.add(email);
        nextSelected.delete(email);
      } else sawInvalid = true;
    }
    setSelectedEmails([...nextSelected]);
    setInviteEmails([...nextInvites]);
    setMemberSearch("");
    if (sawInvalid) toast.error(t("invalidInviteEmail"));
  };

  /** Send invitation emails for the current search immediately (Invite {email} CTA). */
  const inviteEmailsFromSearchNow = (organizationId: string) => {
    const emails = parseEmails(memberSearch).filter(looksLikeEmail);
    if (emails.length === 0 && inviteEmails.length === 0) {
      toast.error(t("invalidInviteEmail"));
      return;
    }
    // Include any chips already queued via Enter so Invite does not drop them.
    const mergedInvites = [...new Set([...inviteEmails, ...emails].map((email) => email.toLowerCase()))];
    void submitPeople(organizationId, {
      selectedEmails: [],
      inviteEmails: mergedInvites,
      memberSearch: "",
    });
  };

  const cancelInvitation = async (organizationId: string, invitationId: string) => {
    const previous = pendingInvitations[organizationId] ?? [];
    setPendingInvitations((value) => ({
      ...value,
      [organizationId]: previous.filter((item) => item.id !== invitationId),
    }));
    const response = await apiFetch(`/api/organizations/${organizationId}/invitations/${invitationId}`, {
      method: "DELETE",
    });
    if (!response.ok) {
      setPendingInvitations((value) => ({ ...value, [organizationId]: previous }));
      toast.error(t("inviteCancelError"));
    } else {
      toast.success(t("inviteCancelled"));
    }
  };

  const updateMemberRole = async (organizationId: string, userId: string, role: "admin" | "member") => {
    setUpdatingMember(userId);
    const response = await apiFetch(`/api/organizations/${organizationId}/members`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, role }),
    });
    if (response.ok) {
      await Promise.all([loadDetails(organizationId), loadOrganizations()]);
      toast.success(t("memberRoleUpdated"));
    } else {
      const data = await response.json().catch(() => null);
      toast.error(data?.message ?? data?.error ?? t("memberRoleError"));
    }
    setUpdatingMember(null);
  };

  const confirm = useConfirm();
  const removeMember = async (organizationId: string, member: Member) => {
    const displayName = member.user.name || member.user.email;
    if (!(await confirm({ message: t("removeMemberConfirm", { name: displayName }) }))) return;
    setUpdatingMember(member.user.id);
    const response = await apiFetch(`/api/organizations/${organizationId}/members`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: member.user.id }),
    });
    if (response.ok) {
      await Promise.all([loadDetails(organizationId), loadOrganizations()]);
      toast.success(t("memberRemoved"));
    } else {
      const data = await response.json().catch(() => null);
      toast.error(data?.message ?? data?.error ?? t("memberRemoveError"));
    }
    setUpdatingMember(null);
  };

  const addTeam = async (organizationId: string) => {
    const response = await apiFetch(`/api/organizations/${organizationId}/teams`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: teamName }),
    });
    if (response.ok) {
      setTeamName("");
      await Promise.all([loadDetails(organizationId), loadOrganizations()]);
      toast.success(t("teamCreated"));
    } else toast.error(t("teamError"));
  };

  const addTeamMember = async (organizationId: string, teamId: string) => {
    const userId = teamMemberSelection[teamId];
    if (!userId) return;
    const response = await apiFetch(`/api/organizations/${organizationId}/teams/${teamId}/members`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId }),
    });
    if (response.ok) {
      setTeamMemberSelection((value) => ({ ...value, [teamId]: "" }));
      await loadDetails(organizationId);
      toast.success(t("teamMemberAdded"));
    } else toast.error(t("teamMemberError"));
  };

  const assignTeamToBoard = async (organizationId: string, teamId: string) => {
    const boardId = teamBoardSelection[teamId];
    if (!boardId) return;
    const response = await apiFetch(`/api/organizations/${organizationId}/teams/${teamId}/boards`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ boardId, role: teamBoardRole[teamId] ?? "member" }),
    });
    if (response.ok) {
      await loadDetails(organizationId);
      setTeamBoardSelection((value) => ({ ...value, [teamId]: "" }));
      toast.success(t("teamAssigned"));
    } else toast.error(t("teamAssignError"));
  };

  const beginMove = (board: Board, source: Organization) => {
    const firstDestination = organizations.find((organization) => organization.id !== source.id && (organization.role === "owner" || organization.role === "admin"));
    setMovingBoard({ board, source });
    setDestinationId(firstDestination?.id ?? "");
    setMoveStep("select");
    setMoveConfirmation("");
  };

  const moveBoard = async () => {
    if (!movingBoard || !destinationId) return;
    setMoving(true);
    const response = await apiFetch(`/api/boards/${movingBoard.board.id}/organization`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ organizationId: destinationId, confirmation: moveConfirmation }),
    });
    if (response.ok) {
      await loadOrganizations();
      router.refresh();
      setMovingBoard(null);
      toast.success(t("boardMoved"));
    } else {
      const data = await response.json().catch(() => null);
      // The API sends { error: code, message }; the app's own route sent { error: text }.
      toast.error(data?.message ?? data?.error ?? t("moveError"));
    }
    setMoving(false);
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-8 p-4 sm:p-8">
      <PageHeader title={t("title")} subtitle={t("subtitle")} action={
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger render={<Button />}><Plus className="mr-2" size={16} />{t("create")}</DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>{t("create")}</DialogTitle><DialogDescription>{t("createHint")}</DialogDescription></DialogHeader>
            <form id="create-organization" onSubmit={createOrganization} className="space-y-3">
              <Input value={name} onChange={(event) => setName(event.target.value)} placeholder={t("namePlaceholder")} maxLength={100} autoFocus />
              <Input value={description} onChange={(event) => setDescription(event.target.value)} placeholder={t("descriptionPlaceholder")} />
            </form>
            <DialogFooter><Button type="submit" form="create-organization" disabled={creating || !name.trim()}>{creating ? <Loader2 className="mr-2 animate-spin" size={16} /> : <Plus className="mr-2" size={16} />}{t("create")}</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      } />

      {loading ? (
        <div className="flex justify-center py-12"><Loader2 className="animate-spin text-muted-foreground" /></div>
      ) : organizations.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-foreground/15 p-12 text-center text-sm text-muted-foreground">{t("empty")}</div>
      ) : (
        <div className="space-y-5">
          {organizations.map((organization) => {
            const canManage = organization.role === "owner" || organization.role === "admin";
            const open = expanded === organization.id;
            return (
              <section key={organization.id} className="workspace-organization overflow-hidden rounded-2xl border border-foreground/10 bg-card shadow-sm">
                <button type="button" onClick={() => void toggle(organization.id)} className="workspace-organization-header flex w-full items-center gap-4 p-5 text-left transition-colors hover:bg-muted/40">
                  <OrgAvatar name={organization.name} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2.5"><span className="truncate text-xl font-bold tracking-tight">{organization.name}</span><RolePill role={organization.role} /></div>
                    {organization.description && <p className="mt-0.5 truncate text-sm text-muted-foreground">{organization.description}</p>}
                  </div>
                  <div className="hidden items-center gap-4 text-sm text-muted-foreground md:flex">
                    <span className="flex items-center gap-1.5"><FolderKanban size={14} aria-hidden />{t("boardCount", { count: organization._count.boards })}</span>
                    <span className="flex items-center gap-1.5"><Users size={14} aria-hidden />{t("memberCount", { count: organization._count.members })}</span>
                    <span className="flex items-center gap-1.5"><Building2 size={14} aria-hidden />{t("teamCount", { count: organization._count.teams })}</span>
                  </div>
                  <ChevronDown size={18} aria-hidden className={`shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
                </button>

                <div className="border-t px-5 py-4">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-sm font-semibold"><FolderKanban size={15} className="text-violet-600 dark:text-violet-400" />{t("boards")}</div>
                    <CreateBoardModal organizationId={organization.id} onCreated={loadOrganizations} />
                  </div>
                  {organization.boards.length ? (
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {organization.boards.map((board) => (
                        <div key={board.id} className="group flex items-center gap-3 rounded-xl border border-foreground/10 bg-background p-2.5 text-sm transition-colors hover:border-violet-400/40 hover:shadow-sm">
                          <Link href={`/board/${board.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                            <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-lg text-sm font-bold text-white" style={{ backgroundColor: board.color ?? "#64748b" }}>{board.title.charAt(0).toUpperCase()}</span>
                            <span className="truncate font-semibold">{board.title}</span>
                          </Link>
                          {board.canMove && organizations.some((candidate) => candidate.id !== organization.id && (candidate.role === "owner" || candidate.role === "admin")) && (
                            <Button type="button" size="icon-sm" variant="ghost" className="opacity-0 transition-opacity focus-visible:opacity-100 group-hover:opacity-100" onClick={() => beginMove(board, organization)} aria-label={t("moveBoard")} title={t("moveBoard")}><ArrowRightLeft size={14} /></Button>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : <p className="text-xs text-muted-foreground">{t("noBoards")}</p>}
                </div>

                {open && (
                  <>
                  <OrgTabs
                    value={orgTab}
                    onChange={setOrgTab}
                    tabs={[
                      { id: "members", label: t("members"), icon: <Users size={15} aria-hidden />, count: organization._count.members },
                      { id: "teams", label: t("teams"), icon: <Building2 size={15} aria-hidden />, count: organization._count.teams },
                      { id: "github", label: "GitHub", icon: <Github size={15} aria-hidden /> },
                      { id: "claude", label: "Claude", icon: <ClaudeLogo size={15} className="text-[#D97757]" /> },
                    ]}
                  />
                  <div className="border-t bg-muted/20 p-4 sm:p-5">
                    <div role="tabpanel" className={cn("space-y-4", orgTab !== "members" && "hidden")}>
                      <div className="divide-y divide-foreground/10 rounded-2xl border border-foreground/10 bg-card px-4">
                      {(members[organization.id] ?? []).map((member) => {
                        const canEditMember = canManage && member.role !== "owner" && (organization.role === "owner" || member.role !== "admin");
                        const isUpdating = updatingMember === member.user.id;
                        return (
                          <div key={member.user.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                            <div className="flex min-w-0 flex-1 items-center gap-3"><OrgAvatar name={member.user.name || member.user.email} size="sm" /><div className="min-w-0"><p className="truncate font-semibold">{member.user.name || t("unnamedMember")}</p><p className="truncate text-xs text-muted-foreground">{member.user.email}</p></div></div>
                            {canEditMember ? (
                              <div className="flex shrink-0 items-center gap-2">
                                <ChoiceSelect
                                  className="h-8 px-2.5 text-xs"
                                  value={member.role}
                                  disabled={isUpdating}
                                  aria-label={t("memberRole", { name: member.user.name || member.user.email })}
                                  onChange={(event) => void updateMemberRole(organization.id, member.user.id, event.target.value as "admin" | "member")}
                                >
                                  <option value="member">{tCommon("member")}</option>
                                  <option value="admin">{tCommon("admin")}</option>
                                </ChoiceSelect>
                                <Button
                                  type="button"
                                  size="icon-sm"
                                  variant="ghost"
                                  disabled={isUpdating}
                                  onClick={() => void removeMember(organization.id, member)}
                                  aria-label={t("removeMember", { name: member.user.name || member.user.email })}
                                  title={t("removeMember", { name: member.user.name || member.user.email })}
                                >
                                  {isUpdating ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                                </Button>
                              </div>
                            ) : <RolePill role={member.role} />}
                          </div>
                        );
                      })}
                      </div>
                      {canManage && (
                        <div className="space-y-3 rounded-2xl border border-violet-400/25 bg-violet-500/[0.05] p-4">
                          <div className="space-y-3">
                            <div className="flex items-center gap-2 text-sm font-semibold"><UserPlus size={15} className="text-violet-600 dark:text-violet-400" aria-hidden />{t("addOrInvitePeople")}</div>
                            <div className="flex flex-col gap-2 sm:flex-row">
                              <Popover open={memberPickerOpen} onOpenChange={openMemberPicker}>
                                <PopoverTrigger
                                  render={
                                    <Button type="button" variant="outline" className="h-9 min-w-0 flex-1 justify-between rounded-xl bg-background px-3 font-normal" />
                                  }
                                >
                                  <span className="truncate">
                                    {selectedEmails.length + inviteEmails.length > 0
                                      ? t("selectedPeople", { count: selectedEmails.length + inviteEmails.length })
                                      : t("selectPerson")}
                                  </span>
                                  <ChevronsUpDown className="ml-2 shrink-0 text-muted-foreground" size={15} />
                                </PopoverTrigger>
                                <PopoverContent align="start" className="w-[min(34rem,calc(100vw-2rem))] gap-2 rounded-xl p-2">
                                  <div className="flex items-center gap-2 rounded-xl border border-foreground/10 bg-background px-3 focus-within:border-violet-400/50 focus-within:ring-2 focus-within:ring-violet-500/20">
                                    <Search size={15} className="shrink-0 text-muted-foreground" />
                                    <input
                                      ref={memberSearchRef}
                                      value={memberSearch}
                                      onChange={(event) => setMemberSearch(event.target.value)}
                                      onKeyDown={(event) => {
                                        if (event.key === "Enter") {
                                          event.preventDefault();
                                          if (event.nativeEvent.isComposing || event.keyCode === 229) return;
                                          queueEmailFromSearch(organization.id);
                                        }
                                      }}
                                      placeholder={t("searchOrInvitePeople")}
                                      className="h-9 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                                    />
                                    {searchingPeople && <Loader2 size={14} className="animate-spin text-muted-foreground" />}
                                  </div>
                                  <div className="max-h-72 overflow-y-auto rounded-lg">
                                    {(availablePeople[organization.id] ?? []).map((person) => {
                                      const selected = selectedEmails.includes(person.email.toLowerCase());
                                      return (
                                        <button
                                          key={person.id}
                                          type="button"
                                          onClick={() => toggleSelectedEmail(person.email)}
                                          className={cn("flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:outline-none", selected && "bg-violet-500/10")}
                                        >
                                          <OrgAvatar name={person.name || person.email} size="sm" />
                                          <span className="min-w-0 flex-1">
                                            <span className="flex items-center gap-2 font-medium">
                                              <span className="truncate">{person.name || t("unnamedMember")}</span>
                                              {selected && <Check size={14} className="text-violet-600 dark:text-violet-400" />}
                                            </span>
                                            <span className="block truncate text-xs text-muted-foreground">{person.email}</span>
                                            <span className="mt-1 flex flex-wrap gap-1">{person.organizations.map((item) => <Badge key={item.id} variant="secondary" className="text-xs">{item.name}</Badge>)}</span>
                                          </span>
                                        </button>
                                      );
                                    })}
                                    {!searchingPeople && (availablePeople[organization.id] ?? []).length === 0 && (
                                      <div className="space-y-3 px-3 py-6 text-center">
                                        <p className="text-xs text-muted-foreground">
                                          {memberSearch ? t("noSearchResults") : t("noAvailablePeople")}
                                        </p>
                                        {parseEmails(memberSearch).some(looksLikeEmail) && (
                                          <Button
                                            type="button"
                                            size="sm"
                                            variant="secondary"
                                            disabled={submittingPeople}
                                            onClick={() => inviteEmailsFromSearchNow(organization.id)}
                                          >
                                            <Mail size={14} className="mr-1.5" />
                                            {t("inviteThisEmail", { email: parseEmails(memberSearch).filter(looksLikeEmail).join(", ") })}
                                          </Button>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                  <p className="px-2 text-xs text-muted-foreground">{t("searchOrInviteHint")}</p>
                                </PopoverContent>
                              </Popover>
                              <ChoiceSelect className="h-9 px-3 text-sm" value={memberRole} onChange={(event) => setMemberRole(event.target.value)}><option value="member">{tCommon("member")}</option><option value="admin">{tCommon("admin")}</option></ChoiceSelect>
                              <Button
                                type="button"
                                size="sm"
                                onClick={() => void submitPeople(organization.id)}
                                disabled={submittingPeople || (selectedEmails.length === 0 && inviteEmails.length === 0 && parseEmails(memberSearch).length === 0)}
                              >
                                {submittingPeople ? <Loader2 size={14} className="animate-spin" /> : t("addOrInvite")}
                              </Button>
                            </div>
                            {(selectedEmails.length > 0 || inviteEmails.length > 0) && (
                              <div className="flex flex-wrap gap-1.5">
                                {selectedEmails.map((email) => {
                                  const person = (availablePeople[organization.id] ?? []).find((item) => item.email.toLowerCase() === email);
                                  return (
                                    <Badge key={`add-${email}`} variant="secondary" className="gap-1 pr-1">
                                      <span className="max-w-[12rem] truncate">{person?.name || email}</span>
                                      <button type="button" className="rounded-sm p-0.5 hover:bg-background/80" onClick={() => removeQueuedEmail(email)} aria-label={t("removeSelection", { email })}>
                                        <X size={12} />
                                      </button>
                                    </Badge>
                                  );
                                })}
                                {inviteEmails.map((email) => (
                                  <Badge key={`invite-${email}`} variant="outline" className="gap-1 pr-1">
                                    <Mail size={12} className="shrink-0 text-muted-foreground" />
                                    <span className="max-w-[12rem] truncate">{email}</span>
                                    <button type="button" className="rounded-sm p-0.5 hover:bg-background/80" onClick={() => removeQueuedEmail(email)} aria-label={t("removeSelection", { email })}>
                                      <X size={12} />
                                    </button>
                                  </Badge>
                                ))}
                              </div>
                            )}
                          </div>
                          <div className="space-y-2 border-t border-violet-400/20 pt-3">
                            <div className="flex items-center gap-2 text-sm font-semibold"><Clock size={15} className="text-muted-foreground" aria-hidden />{t("pendingInvitations")}<span className="rounded-full bg-foreground/5 px-1.5 text-xs font-normal tabular-nums text-muted-foreground">{(pendingInvitations[organization.id] ?? []).length}</span></div>
                            {(pendingInvitations[organization.id] ?? []).length === 0 ? (
                              <p className="text-xs text-muted-foreground">{t("noPendingInvitations")}</p>
                            ) : (
                              (pendingInvitations[organization.id] ?? []).map((invitation) => (
                                <div key={`${invitation.source ?? "organization"}-${invitation.id}`} className="flex items-center justify-between gap-3 text-sm">
                                  <div className="min-w-0 flex-1">
                                    <p className="truncate font-medium flex items-center gap-1.5">
                                      <Clock size={13} className="shrink-0 text-muted-foreground" />
                                      {invitation.email}
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                      {invitation.source === "board" && invitation.boardTitle
                                        ? t("pendingFromBoard", { board: invitation.boardTitle })
                                        : invitation.role}
                                    </p>
                                  </div>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={() => void cancelInvitation(organization.id, invitation.id)}
                                    aria-label={t("cancelInvite", { email: invitation.email })}
                                    title={t("cancelInvite", { email: invitation.email })}
                                  >
                                    <Trash2 size={14} className="mr-1.5" />
                                    {t("cancelInviteAction")}
                                  </Button>
                                </div>
                              ))
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                    <div role="tabpanel" className={cn("space-y-3", orgTab !== "teams" && "hidden")}>
                      {(teams[organization.id] ?? []).map((team) => {
                        const available = (members[organization.id] ?? []).filter((member) => !team.members.some((teamMember) => teamMember.user.id === member.user.id));
                        const assignable = organization.boards.filter((board) => !team.boardAccess.some((grant) => grant.board.id === board.id));
                        return <div key={team.id} className="space-y-3 rounded-2xl border border-foreground/10 bg-card p-4 text-sm">
                          <div className="flex items-center justify-between gap-2"><span className="text-base font-bold tracking-tight">{team.name}</span><span className="rounded-full bg-foreground/5 px-2 py-0.5 text-xs text-muted-foreground">{t("teamMembers", { count: team.members.length })}</span></div>
                          {team.members.length > 0 && <div className="flex flex-wrap gap-1.5">{team.members.map((member) => <span key={member.user.id} className="inline-flex items-center gap-1.5 rounded-full border border-foreground/10 bg-background py-0.5 pl-0.5 pr-2.5 text-xs"><OrgAvatar name={member.user.name || member.user.email} size="sm" tiny />{member.user.name || member.user.email}</span>)}</div>}
                          {team.boardAccess.length > 0 && <div className="flex flex-wrap gap-1.5">{team.boardAccess.map((grant) => <span key={grant.board.id} className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/25 bg-violet-500/10 px-2.5 py-0.5 text-xs text-violet-700 dark:text-violet-300"><FolderKanban size={12} aria-hidden />{grant.board.title}<span className="opacity-70">· {grant.role}</span></span>)}</div>}
                          {canManage && (available.length > 0 || assignable.length > 0) && <div className="space-y-3 rounded-xl border border-foreground/10 bg-muted/40 p-3">
                            {available.length > 0 && <div className="space-y-1.5">
                              <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"><UserPlus size={13} aria-hidden />{t("members")}</p>
                              <div className="flex gap-2"><ChoiceSelect className="h-9 min-w-0 flex-1 px-3 text-sm" value={teamMemberSelection[team.id] ?? ""} onChange={(event) => setTeamMemberSelection((value) => ({ ...value, [team.id]: event.target.value }))}><option value="">{t("selectMember")}</option>{available.map((member) => <option key={member.user.id} value={member.user.id}>{member.user.name || member.user.email}</option>)}</ChoiceSelect><Button type="button" size="sm" className="h-9" onClick={() => void addTeamMember(organization.id, team.id)} disabled={!teamMemberSelection[team.id]}>{tCommon("add")}</Button></div>
                            </div>}
                            {assignable.length > 0 && <div className="space-y-1.5">
                              <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"><FolderKanban size={13} aria-hidden />{t("boards")}</p>
                              <div className="flex flex-wrap gap-2 sm:flex-nowrap"><ChoiceSelect className="h-9 min-w-0 flex-1 basis-40 px-3 text-sm" value={teamBoardSelection[team.id] ?? ""} onChange={(event) => setTeamBoardSelection((value) => ({ ...value, [team.id]: event.target.value }))}><option value="">{t("selectBoard")}</option>{assignable.map((board) => <option key={board.id} value={board.id}>{board.title}</option>)}</ChoiceSelect><ChoiceSelect className="h-9 w-32 px-3 text-sm" value={teamBoardRole[team.id] ?? "member"} onChange={(event) => setTeamBoardRole((value) => ({ ...value, [team.id]: event.target.value }))}><option value="viewer">{t("viewer")}</option><option value="member">{tCommon("member")}</option><option value="admin">{tCommon("admin")}</option></ChoiceSelect><Button type="button" size="sm" className="h-9" onClick={() => void assignTeamToBoard(organization.id, team.id)} disabled={!teamBoardSelection[team.id]}>{t("assign")}</Button></div>
                            </div>}
                          </div>}
                        </div>;
                      })}
                      <div className="flex gap-2 rounded-2xl border border-dashed border-foreground/15 p-3"><Input className="h-9" value={teamName} onChange={(event) => setTeamName(event.target.value)} placeholder={t("teamName")} /><Button type="button" size="sm" className="h-9" onClick={() => void addTeam(organization.id)} disabled={!teamName.trim()}>{tCommon("create")}</Button></div>
                    </div>
                  </div>
                  <div role="tabpanel" className={cn(orgTab !== "github" && "hidden")}><GithubConnection organizationId={organization.id} canManage={canManage} /></div>
                  {orgTab === "claude" && <div role="tabpanel"><ClaudeAgentSettings organizationId={organization.id} /></div>}
                  </>
                )}
              </section>
            );
          })}
        </div>
      )}

      <Dialog open={Boolean(movingBoard)} onOpenChange={(open) => { if (!open && !moving) setMovingBoard(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("moveTitle", { title: movingBoard?.board.title ?? "" })}</DialogTitle>
            <DialogDescription>{moveStep === "select" ? t("moveSelectHint") : t("moveConfirmHint")}</DialogDescription>
          </DialogHeader>
          {movingBoard && moveStep === "select" ? (
            <div className="space-y-4">
              <div className="rounded-lg border bg-muted/30 p-3 text-sm">
                <div className="text-xs text-muted-foreground">{t("movingFrom")}</div>
                <div className="font-medium">{movingBoard.source.name}</div>
              </div>
              <label className="block space-y-1.5 text-sm font-medium">{t("destination")}<ChoiceSelect className="h-10 w-full rounded-md border bg-background px-3 font-normal" value={destinationId} onChange={(event) => setDestinationId(event.target.value)}>{organizations.filter((organization) => organization.id !== movingBoard.source.id && (organization.role === "owner" || organization.role === "admin")).map((organization) => <option key={organization.id} value={organization.id}>{organization.name}</option>)}</ChoiceSelect></label>
              <div className="flex gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 dark:bg-amber-950/20 dark:text-amber-100"><AlertTriangle size={16} className="shrink-0" /><p>{t("moveImpact")}</p></div>
              <DialogFooter><Button type="button" onClick={() => setMoveStep("confirm")} disabled={!destinationId}>{t("reviewMove")}</Button></DialogFooter>
            </div>
          ) : movingBoard ? (
            <div className="space-y-4">
              <div className="rounded-lg border p-3 text-sm"><span className="text-muted-foreground">{movingBoard.source.name}</span><ArrowRightLeft className="mx-2 inline" size={14} /><span className="font-medium">{organizations.find((organization) => organization.id === destinationId)?.name}</span></div>
              <label className="block space-y-1.5 text-sm font-medium">{t("typeToConfirm", { text: `MOVE ${movingBoard.board.title}` })}<Input value={moveConfirmation} onChange={(event) => setMoveConfirmation(event.target.value)} autoComplete="off" /></label>
              <DialogFooter><Button type="button" variant="outline" onClick={() => { setMoveStep("select"); setMoveConfirmation(""); }} disabled={moving}>{tCommon("back")}</Button><Button type="button" variant="destructive" onClick={() => void moveBoard()} disabled={moving || moveConfirmation !== `MOVE ${movingBoard.board.title}`}>{moving && <Loader2 className="mr-2 animate-spin" size={16} />}{t("confirmMove")}</Button></DialogFooter>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
