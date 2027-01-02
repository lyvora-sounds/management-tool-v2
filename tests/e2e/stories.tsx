import { ImportTicketsModal } from "@/app/(routes)/(dashboard)/board/[boardId]/components/ImportTicketsModal/ImportTicketsModal";
import { BoardMembers } from "@/app/(routes)/(dashboard)/board/[boardId]/components/BoardMembers/BoardMembers";
import * as React from "react";
import { NextIntlClientProvider } from "next-intl";
import { AccessDeniedNotice } from "@/app/(routes)/(dashboard)/dashboard/components/AccessDeniedNotice/AccessDeniedNotice";
import { TaskShareModal } from "@/app/(routes)/(dashboard)/board/[boardId]/components/TaskShareModal/TaskShareModal";
import { SignUpConsentGate } from "@/app/(auth)/sign-up/[[...sign-up]]/SignUpConsentGate";
import { CookieBanner } from "@/components/CookieBanner";
import { HomeFooter } from "@/components/Shared/HomeFooter/HomeFooter";
import { AppearanceSettings } from "@/app/(routes)/(dashboard)/dashboard/settings/components/AppearanceSettings";
import { TwoFactorSettings } from "@/app/(routes)/(dashboard)/dashboard/settings/components/TwoFactorSettings";
import { TaskAssignee } from "@/app/(routes)/(dashboard)/board/[boardId]/components/TaskAssignee/TaskAssignee";
import { BoardClaudeInstructionsModal } from "@/app/(routes)/(dashboard)/board/[boardId]/components/BoardClaudeInstructionsModal/BoardClaudeInstructionsModal";
import { TaskComments } from "@/app/(routes)/(dashboard)/board/[boardId]/components/TaskComments/TaskComments";
import { BoardAccessProvider } from "@/app/(routes)/(dashboard)/board/[boardId]/components/BoardAccess";
import { PriorityMark } from "@/app/(routes)/(dashboard)/board/[boardId]/components/TaskPriority/PriorityMark";
import { PRIORITIES } from "@/app/(routes)/(dashboard)/board/[boardId]/components/TaskPriority/TaskPriority.constants";
import { useCallback, useEffect, useRef, useState } from "react";
import { AddPropertyMenu } from "@/app/(routes)/(dashboard)/board/[boardId]/components/TaskModal/AddPropertyMenu";
import { focusPropertyControl } from "@/app/(routes)/(dashboard)/board/[boardId]/components/TaskModal/focusPropertyControl";
import { TaskCustomFields, type EmptyCustomField } from "@/app/(routes)/(dashboard)/board/[boardId]/components/TaskCustomFields/TaskCustomFields";
import { TaskStateAge } from "@/app/(routes)/(dashboard)/board/[boardId]/components/TaskModal/TaskStateAge";
import { FieldGroupToggle, useFieldGroups } from "@/app/(routes)/(dashboard)/board/[boardId]/components/TaskModal/fieldGroups";
import { TaskFollow } from "@/app/(routes)/(dashboard)/board/[boardId]/components/TaskModal/TaskFollow";
import { TaskWorklogs } from "@/app/(routes)/(dashboard)/board/[boardId]/components/TaskComments/TaskWorklogs";
import { BoardLibrary } from "@/app/(routes)/(dashboard)/dashboard/components/boards/BoardLibrary/BoardLibrary";
import { TaskDevelopment } from "@/app/(routes)/(dashboard)/board/[boardId]/components/TaskModal/TaskDevelopment";
import { TaskAttachments } from "@/app/(routes)/(dashboard)/board/[boardId]/components/TaskAttachments/TaskAttachments";
import { TicketSheetBar } from "@/app/(routes)/(dashboard)/board/[boardId]/components/TaskModal/TicketSheetBar";
import { ShortcutsHelp } from "@/app/(routes)/(dashboard)/board/[boardId]/components/TaskModal/ShortcutsHelp";
import { Toaster } from "sonner";
import { ClaudeAgentSettings } from "@/app/(routes)/(dashboard)/dashboard/organizations/ClaudeAgentSettings";
import { HelpSearch } from "@/components/Help/HelpSearch";
import { ErrorState } from "@/components/Shared/ErrorState/ErrorState";
import { OfflineBanner } from "@/components/Shared/OfflineBanner/OfflineBanner";
import { ChoiceSelect } from "@/components/ui/choice-select";
import { ChoiceCheckbox } from "@/components/ui/choice-checkbox";
import { DateField } from "@/components/ui/date-field";
import { ConfirmProvider, useConfirm } from "@/components/ui/confirm-dialog";
import { PriorityBadge } from "@/components/Shared/PriorityBadge/PriorityBadge";
import { TaskRelations, type RelationCandidate } from "@/app/(routes)/(dashboard)/board/[boardId]/components/TaskModal/TaskRelations";
import { BoardRelationsProvider, useBoardRelations } from "@/app/(routes)/(dashboard)/board/[boardId]/components/BoardRelations";
import { useBoardStore } from "@/app/(routes)/(dashboard)/board/[boardId]/store/useBoardStore";
import type { ListWithTasks } from "@/app/(routes)/(dashboard)/board/[boardId]/components/TaskCard/TaskCard.types";
import { TaskDescriptionEditor } from "@/app/(routes)/(dashboard)/board/[boardId]/components/TaskDescriptionEditor/TaskDescriptionEditor";
import { TaskDescriptionView } from "@/app/(routes)/(dashboard)/board/[boardId]/components/TaskModal/TaskDescriptionView";
import { toggleTaskItem } from "@/lib/taskListHtml";
import { ASK_KIKI_EVENT } from "@/app/(routes)/(dashboard)/board/[boardId]/components/TaskComments/TaskComments.constants";
import { TaskPeek } from "@/app/(routes)/(dashboard)/board/[boardId]/components/TaskCard/TaskPeek";
import type { TaskWithLabels } from "@/app/(routes)/(dashboard)/board/[boardId]/components/TaskCard/TaskCard.types";
import { GlobalSearch } from "@/app/(routes)/(dashboard)/dashboard/components/GlobalSearch/GlobalSearch";
import { useTicketCommands } from "@/store/useTicketCommands";
import { BoardRoadmap } from "@/app/(routes)/(dashboard)/board/[boardId]/components/BoardRoadmap/BoardRoadmap";
import { AccountProfileSettings } from "@/app/(routes)/(dashboard)/dashboard/settings/components/account/AccountProfileSettings";
import { AccountEmailsSettings } from "@/app/(routes)/(dashboard)/dashboard/settings/components/account/AccountEmailsSettings";
import { AccountConnectedSettings } from "@/app/(routes)/(dashboard)/dashboard/settings/components/account/AccountConnectedSettings";
import { GoogleCalendarSettings } from "@/app/(routes)/(dashboard)/dashboard/settings/components/account/GoogleCalendarSettings";
import { setMockActor, setMockUser } from "./clerk-mock";
import { BoardImpersonationRuntime } from "@/components/Shared/BoardImpersonationRuntime/BoardImpersonationRuntime";
import { BoardImpersonationFrame } from "@/app/(routes)/(dashboard)/board/[boardId]/components/BoardImpersonationFrame/BoardImpersonationFrame";
import { AdminBookmark } from "@/app/(routes)/(dashboard)/dashboard/admin/AdminBookmark";
import { ImpersonationBanner } from "@/components/Shared/ImpersonationBanner/ImpersonationBanner";
import { ImpersonationAuditLog } from "@/app/(routes)/(dashboard)/dashboard/settings/components/ImpersonationAuditLog";
import { BoardImpersonationSettings } from "@/app/(routes)/(dashboard)/dashboard/settings/components/BoardImpersonationSettings";
import { BOARD_AUDIT_ACTIONS, saveBoardImpersonation, clearBoardImpersonation } from "@/lib/boardImpersonation";
import { BoardFilters } from "@/app/(routes)/(dashboard)/board/[boardId]/components/BoardFilters/BoardFilters";
import type { BoardFiltersState } from "@/app/(routes)/(dashboard)/board/[boardId]/components/BoardFilters/BoardFilters.types";
import { MyTasksView } from "@/app/(routes)/(dashboard)/dashboard/tasks/components/MyTasksView";
import { KikiTicketMenu, type KikiTicketAction } from "@/app/(routes)/(dashboard)/board/[boardId]/components/TaskModal/KikiTicketMenu";
import { TaskAiImprove } from "@/app/(routes)/(dashboard)/board/[boardId]/components/TaskAiImprove/TaskAiImprove";
import { SuggestDependenciesOnRequest } from "@/app/(routes)/(dashboard)/board/[boardId]/components/BoardContent/BoardContent";
import { IMPROVE_TICKET_EVENT, SUGGEST_DEPENDENCIES_EVENT } from "@/lib/kikiEvents";
import { ActivateKikiNotice } from "@/components/Kiki/ActivateKikiNotice";
import { McpSettings } from "@/app/(routes)/(dashboard)/dashboard/settings/components/McpSettings";
import { KikiSettings } from "@/app/(routes)/(dashboard)/dashboard/settings/components/KikiSettings";
import { BoardObservability } from "@/app/(routes)/(dashboard)/board/[boardId]/components/BoardObservability/BoardObservability";
import en from "@/messages/en.json";

export function ShareStory() {
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <TaskShareModal boardId="board-1" taskId="task-1" taskTitle="Checkout" open onClose={() => {}} />
    </NextIntlClientProvider>
  );
}

export function AccessDeniedStory() {
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <div style={{ padding: 24 }}>
        <AccessDeniedNotice />
      </div>
    </NextIntlClientProvider>
  );
}

export function CookieConsentStory() {
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <div className="min-h-screen flex flex-col justify-end">
        <CookieBanner />
        <HomeFooter />
      </div>
    </NextIntlClientProvider>
  );
}

export function SignUpConsentStory() {
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <div style={{ padding: 24 }}>
        <SignUpConsentGate>
          <div data-testid="clerk-signup-widget">Clerk SignUp Widget</div>
        </SignUpConsentGate>
      </div>
    </NextIntlClientProvider>
  );
}

export function TwoFactorSettingsStory() {
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <div style={{ padding: 24, maxWidth: 720 }}>
        <TwoFactorSettings />
      </div>
    </NextIntlClientProvider>
  );
}

export function AppearanceSettingsStory() {
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <div style={{ padding: 24, maxWidth: 720 }}>
        <AppearanceSettings />
      </div>
    </NextIntlClientProvider>
  );
}

export function TaskCommentsStory({ onCount }: { onCount?: (count: number) => void }) {
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <BoardAccessProvider canEdit>
        <div style={{ height: 520, width: 420, display: "flex", flexDirection: "column" }}>
          <TaskComments taskId="task-1" members={[]} onCountChange={onCount} />
        </div>
      </BoardAccessProvider>
    </NextIntlClientProvider>
  );
}

export function PriorityMarksStory() {
  return (
    <div style={{ padding: 24, display: "flex", gap: 16 }}>
      {PRIORITIES.map((priority) => (
        <PriorityMark key={priority.value} priority={priority} label={priority.label} />
      ))}
    </div>
  );
}

export function AddPropertyStory({ items = true, onSelect }: { items?: boolean; onSelect?: (key: string) => void }) {
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <div style={{ padding: 24 }} data-testid="host">
        <AddPropertyMenu
          items={
            items
              ? [
                  { key: "labels", label: "Labels", icon: null, group: "ticket" },
                  { key: "cf:1", label: "Story points", icon: null, group: "custom" },
                ]
              : []
          }
          onSelect={(key) => onSelect?.(key)}
        />
      </div>
    </NextIntlClientProvider>
  );
}

/** The ticket's custom fields wired to the menu the way the ticket dialog does it. */
export function CustomFieldsMenuStory() {
  const [empty, setEmpty] = useState<EmptyCustomField[]>([]);
  const [added, setAdded] = useState<string[]>([]);
  const handleEmpty = useCallback((fields: EmptyCustomField[]) => setEmpty(fields), []);
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <BoardAccessProvider canEdit>
        <div style={{ padding: 24, width: 600 }}>
          <TaskCustomFields
            taskId="task-1"
            boardId="board-1"
            revealedFieldIds={added}
            onEmptyFieldsChange={handleEmpty}
            onDismiss={(id) => setAdded((prev) => prev.filter((key) => key !== id))}
          />
          <AddPropertyMenu
            items={empty
              .filter((field) => !added.includes(field.id))
              .map((field) => ({ key: field.id, label: field.name, icon: null, group: "custom" as const }))}
            onSelect={(key) => {
              setAdded((prev) => [...prev, key]);
              window.setTimeout(() => focusPropertyControl(`cf:${key}`), 150);
            }}
          />
        </div>
      </BoardAccessProvider>
    </NextIntlClientProvider>
  );
}

export function TaskBranchStory() {
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <div style={{ padding: 24, display: "flex", justifyContent: "flex-end" }}>
        <TaskDevelopment taskId="task-1" />
      </div>
    </NextIntlClientProvider>
  );
}

export function TaskAttachmentsStory({ revealed = false, onDismiss }: { revealed?: boolean; onDismiss?: () => void }) {
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <BoardAccessProvider canEdit>
        <div style={{ padding: 24, width: 420 }}>
          <TaskAttachments taskId="task-1" revealed={revealed} onDismiss={onDismiss} />
        </div>
      </BoardAccessProvider>
    </NextIntlClientProvider>
  );
}

export function TicketSheetStory({ canEdit = true, completed = false }: { canEdit?: boolean; completed?: boolean }) {
  const [log, setLog] = useState<string[]>([]);
  const act = (name: string) => () => setLog((current) => [...current, name]);
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <div style={{ padding: 24 }}>
        <TicketSheetBar
          canEdit={canEdit}
          completed={completed}
          onComment={act("comment")}
          onAssign={act("assign")}
          onShare={act("share")}
          onToggleCompleted={act("toggle")}
        />
        <p data-testid="log">{log.join(",")}</p>
      </div>
    </NextIntlClientProvider>
  );
}

export function ShortcutsHelpStory() {
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <ShortcutsHelp open onOpenChange={() => {}} />
    </NextIntlClientProvider>
  );
}

/** The palette with a ticket "open": the ticket hands it two commands, as the real one does. */
export function TicketPaletteStory({ onRun, withTicket = true }: { onRun: (id: string) => void; withTicket?: boolean }) {
  useEffect(() => {
    if (!withTicket) return;
    const commands = () => [
      { id: "assign-me", label: "Assign to me", keywords: "assign", run: () => onRun("assign-me") },
      { id: "copy-link", label: "Copy link to this ticket", keywords: "link url", run: () => onRun("copy-link") },
    ];
    useTicketCommands.getState().provide({ title: "Checkout", commands });
    return () => useTicketCommands.getState().release(commands);
  }, [onRun, withTicket]);
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <GlobalSearch />
    </NextIntlClientProvider>
  );
}

export function TaskPeekStory({ commentCount = 2, onOpenTicket }: { commentCount?: number; onOpenTicket?: () => void }) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(true);
  const task = {
    id: "task-1",
    title: "Checkout",
    description: "<h3>Summary</h3><p>Pay with a <strong>card</strong></p>",
    priority: "high",
    completed: false,
    dueDate: null,
    quarter: "2026-Q4",
    epic: null,
    labels: [],
    assignee: { id: "u1", name: "Ana", email: "ana@example.com" },
    _count: { comments: commentCount, attachments: 0 },
  } as unknown as TaskWithLabels;
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <div ref={cardRef} tabIndex={0} style={{ position: "relative", margin: 40, width: 240, height: 60, border: "1px solid #888" }}>
        <span data-testid="card-state">{open ? "peeking" : "closed"}</span>
        <TaskPeek
          task={task}
          listTitle="In progress"
          open={open}
          onOpenChange={setOpen}
          onOpenTicket={() => {
            setOpen(false);
            onOpenTicket?.();
          }}
          cardRef={cardRef}
        />
      </div>
    </NextIntlClientProvider>
  );
}

export function DescriptionEditorStory({
  content = "",
  onSave,
  tickets,
  people,
}: {
  content?: string;
  onSave: (html: string) => void;
  tickets?: { key: string; title: string }[];
  people?: { id: string; name: string }[];
}) {
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <div style={{ width: 520, padding: 16 }}>
        <TaskDescriptionEditor content={content} onSave={onSave} onCancel={() => {}} tickets={tickets} people={people} />
      </div>
    </NextIntlClientProvider>
  );
}

/** The read view with a state of its own, as the ticket keeps it: ticking an item rewrites the stored HTML. */
export function DescriptionViewStory({
  html,
  canEdit = true,
  taskId,
  onOpenTicket,
}: {
  html: string;
  canEdit?: boolean;
  taskId?: string;
  onOpenTicket?: (ticket: { id: string; boardId: string }) => void;
}) {
  const [value, setValue] = useState(html);
  const [edits, setEdits] = useState(0);
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <div style={{ width: 520, padding: 16 }}>
        <TaskDescriptionView
          html={value}
          taskId={taskId}
          onOpenTicket={onOpenTicket}
          canEdit={canEdit}
          onEdit={() => setEdits((n) => n + 1)}
          onToggleItem={(index) => setValue((current) => toggleTaskItem(current, index) ?? current)}
        />
        <output data-testid="edits">{edits}</output>
        <output data-testid="stored">{value}</output>
      </div>
    </NextIntlClientProvider>
  );
}

export function TaskRelationsStory({
  canEdit = true,
  revealed = false,
  candidates = [],
  onOpen,
  onChanged,
  onCount,
}: {
  canEdit?: boolean;
  revealed?: boolean;
  candidates?: RelationCandidate[];
  onOpen?: (id: string) => void;
  onChanged?: () => void;
  onCount?: (count: number) => void;
}) {
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <BoardAccessProvider canEdit={canEdit}>
        <Toaster richColors position="bottom-right" />
        <div style={{ width: 640, padding: 16 }}>
          <TaskRelations
            taskId="t1"
            revealed={revealed}
            candidates={candidates}
            onOpenTicket={(id) => onOpen?.(id)}
            onChanged={onChanged}
            onCountChange={onCount}
            onDismiss={() => {}}
          />
        </div>
      </BoardAccessProvider>
    </NextIntlClientProvider>
  );
}

function BlockedReadout() {
  const { blockedIds } = useBoardRelations();
  const complete = (taskId: string) =>
    useBoardStore.setState((state) => ({
      lists: state.lists.map((list) => ({ ...list, tasks: list.tasks.map((task) => (task.id === taskId ? { ...task, completed: true } : task)) })),
    }));
  return (
    <div>
      <output data-testid="blocked">{[...blockedIds].sort().join(",")}</output>
      <button onClick={() => complete("a")}>complete a</button>
    </div>
  );
}

/** The board's relations provider over a store with three tickets: a blocks b, and b blocks c. */
export function BoardRelationsStory() {
  useBoardStore.setState({
    lists: [
      {
        id: "l1",
        title: "Todo",
        tasks: ["a", "b", "c"].map((id) => ({ id, title: id, completed: false, labels: [] })),
      } as unknown as ListWithTasks,
    ],
  });
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <BoardRelationsProvider boardId="b1">
        <BlockedReadout />
      </BoardRelationsProvider>
    </NextIntlClientProvider>
  );
}

/** The roadmap over a store with four tickets: a, b and c have dates, d has none. */
export function RoadmapStory({ canEdit = true, quarters = [], quarterOfC = null }: { canEdit?: boolean; quarterOfC?: string | null; quarters?: { key: string; startDate: string; endDate: string }[] }) {
  const task = (id: string, number: number, patch: Record<string, unknown>) => ({
    id,
    number,
    title: `Ticket ${id}`,
    completed: false,
    labels: [],
    startDate: null,
    dueDate: null,
    quarter: null,
    epicId: "e1",
    assigneeId: null,
    ...patch,
  });
  const lists = [
    {
      id: "l1",
      title: "Todo",
      tasks: [
        task("a", 1, { startDate: new Date("2027-02-01T12:00:00"), dueDate: new Date("2027-02-10T12:00:00") }),
        task("b", 2, { startDate: new Date("2027-02-05T12:00:00"), dueDate: new Date("2027-02-20T12:00:00") }),
        task("c", 3, { startDate: new Date("2027-03-01T12:00:00"), dueDate: new Date("2027-03-05T12:00:00"), quarter: quarterOfC }),
        task("d", 4, {}),
      ],
    },
  ] as unknown as ListWithTasks[];
  useBoardStore.setState({ lists });
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <BoardAccessProvider canEdit={canEdit} boardKey="KI">
        <BoardRelationsProvider boardId="b1">
          <div style={{ height: 600, width: "100%", display: "flex", flexDirection: "column" }}>
            <BoardRoadmap
              lists={useBoardStore.getState().lists}
              boardUsers={[]}
              epics={[{ id: "e1", title: "Launch", color: "#7c3aed" }]}
              boardQuarters={quarters}
            />
          </div>
          <Toaster />
        </BoardRelationsProvider>
      </BoardAccessProvider>
    </NextIntlClientProvider>
  );
}

function AskKiki() {
  const { suggest } = useBoardRelations();
  return <button onClick={() => void suggest()}>ask kiki</button>;
}

/** One ticket's relations with the board's provider, so what Kiki proposed on the roadmap shows in the ticket too. */
export function TaskSuggestionsStory() {
  useBoardStore.setState({ lists: [] });
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <BoardAccessProvider canEdit>
        <BoardRelationsProvider boardId="b1">
          <Toaster richColors position="bottom-right" />
          <AskKiki />
          <div style={{ width: 640, padding: 16 }}>
            <TaskRelations taskId="t1" revealed={false} candidates={[]} onOpenTicket={() => {}} onDismiss={() => {}} />
          </div>
        </BoardRelationsProvider>
      </BoardAccessProvider>
    </NextIntlClientProvider>
  );
}

function ConfirmButton() {
  const confirm = useConfirm();
  const [answer, setAnswer] = React.useState("none");
  return (
    <>
      <button onClick={async () => setAnswer((await confirm({ message: "Delete the epic Launch? This cannot be undone." })) ? "yes" : "no")}>delete</button>
      <output data-testid="answer">{answer}</output>
    </>
  );
}

/** The app's own replacements for the browser's select, confirm, date and checkbox. */
export function ControlsStory() {
  const [role, setRole] = React.useState("member");
  const [day, setDay] = React.useState("2027-02-03");
  const [checked, setChecked] = React.useState(false);
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <ConfirmProvider>
        <div style={{ width: 360, padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
          <ChoiceSelect aria-label="Role" value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="viewer">Viewer</option>
            <option value="member">Member</option>
            <option value="admin">Admin</option>
          </ChoiceSelect>
          <output data-testid="role">{role}</output>
          <DateField aria-label="Start" value={day} onChange={(e) => setDay(e.target.value)} />
          <output data-testid="day">{day}</output>
          <label>
            <ChoiceCheckbox checked={checked} onChange={(e) => setChecked(e.target.checked)} aria-label="Write access" /> Write access
          </label>
          <output data-testid="checked">{String(checked)}</output>
          <ConfirmButton />
          <div data-testid="priorities">
            {(["urgent", "high", "medium", "low", null] as const).map((p) => (
              <div key={String(p)}>
                <PriorityBadge priority={p} label={p ? p[0]!.toUpperCase() + p.slice(1) : "No priority"} />
              </div>
            ))}
          </div>
        </div>
      </ConfirmProvider>
    </NextIntlClientProvider>
  );
}

/** The page that failed, the page that is not there, and the banner for a lost connection. */
export function FeedbackStory({ onRetry }: { onRetry?: () => void }) {
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <OfflineBanner />
      <ErrorState reference="1325383664" onRetry={onRetry} />
      <ErrorState kind="notFound" />
    </NextIntlClientProvider>
  );
}

/** The help center's list of guides with its search box. */
export function HelpSearchStory() {
  const guides = [
    { slug: "tickets", title: "Write and organize tickets", summary: "Use the slash menu.", steps: 5, text: "write and organize tickets use the slash menu keyboard shortcuts" },
    { slug: "kiki", title: "Work with Kiki", summary: "Add your own AI key.", steps: 5, text: "work with kiki add your own ai key suggest dependencies" },
  ];
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <HelpSearch guides={guides} />
    </NextIntlClientProvider>
  );
}

type MockEmail = { id: string; emailAddress: string; verified: boolean };
type MockAccount = { id: string; provider: string; emailAddress: string };
type AccountFail = Partial<Record<"createEmailAddress" | "destroyEmail" | "destroyAccount" | "update", string>>;

declare global {
  interface Window {
    __clerkCalls?: unknown[][];
  }
}

/** A Clerk user that lives in the page: every call it gets is recorded in `window.__clerkCalls`, and `fail` makes one throw a Clerk error code. */
function mockClerkUser(state: { emails: MockEmail[]; accounts: MockAccount[]; primary: string; firstName: string; lastName: string }, fail: AccountFail) {
  const calls = (window.__clerkCalls ??= []);
  const refresh = () => setMockUser(build());
  const boom = (key: keyof AccountFail) => {
    if (fail[key]) throw { errors: [{ code: fail[key] }] };
  };
  const emailResource = (item: MockEmail) => ({
    id: item.id,
    emailAddress: item.emailAddress,
    verification: { status: item.verified ? "verified" : "unverified" },
    prepareVerification: async (args: unknown) => void calls.push(["prepareVerification", item.id, args]),
    attemptVerification: async ({ code }: { code: string }) => {
      calls.push(["attemptVerification", item.id, code]);
      if (code !== "123456") throw { errors: [{ code: "form_code_incorrect" }] };
      item.verified = true;
    },
    destroy: async () => {
      calls.push(["destroyEmail", item.id]);
      boom("destroyEmail");
      state.emails = state.emails.filter((other) => other.id !== item.id);
    },
  });
  const build = () => ({
    firstName: state.firstName,
    lastName: state.lastName,
    imageUrl: "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==",
    hasImage: false,
    primaryEmailAddressId: state.primary,
    reload: async () => refresh(),
    update: async (changes: { firstName?: string; lastName?: string; primaryEmailAddressId?: string }) => {
      calls.push(["update", changes]);
      boom("update");
      if (changes.primaryEmailAddressId) state.primary = changes.primaryEmailAddressId;
      if (changes.firstName !== undefined) state.firstName = changes.firstName;
      if (changes.lastName !== undefined) state.lastName = changes.lastName;
      refresh();
    },
    setProfileImage: async (args: unknown) => void calls.push(["setProfileImage", args]),
    createEmailAddress: async ({ email }: { email: string }) => {
      calls.push(["createEmailAddress", email]);
      boom("createEmailAddress");
      const created = { id: `e${state.emails.length + 1}`, emailAddress: email, verified: false };
      state.emails.push(created);
      return emailResource(created);
    },
    emailAddresses: state.emails.map(emailResource),
    externalAccounts: state.accounts.map((item) => ({
      id: item.id,
      provider: item.provider,
      emailAddress: item.emailAddress,
      username: "",
      destroy: async () => {
        calls.push(["destroyAccount", item.id]);
        boom("destroyAccount");
        state.accounts = state.accounts.filter((other) => other.id !== item.id);
      },
    })),
    createExternalAccount: async (args: unknown) => {
      calls.push(["createExternalAccount", args]);
      return { verification: {} };
    },
  });
  setMockUser(build());
}

export function AccountSettingsStory({
  emails = [{ id: "e1", emailAddress: "ana@example.com", verified: true }] as MockEmail[],
  accounts = [] as MockAccount[],
  fail = {} as AccountFail,
  locked = false,
}) {
  React.useState(() => {
    window.__clerkCalls = [];
    mockClerkUser({ emails: emails.map((item) => ({ ...item })), accounts: accounts.map((item) => ({ ...item })), primary: emails[0]?.id ?? "", firstName: "Ana", lastName: "Torres" }, fail);
  });
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <ConfirmProvider>
        <Toaster />
        <div style={{ padding: 24, maxWidth: 640, display: "flex", flexDirection: "column", gap: 16 }}>
          <AccountProfileSettings locked={locked} />
          <AccountEmailsSettings locked={locked} />
          <AccountConnectedSettings locked={locked} />
        </div>
      </ConfirmProvider>
    </NextIntlClientProvider>
  );
}

/** The Google Calendar card of Settings; `outcome` is what the address carries when Google sends the person back. */
export function GoogleCalendarSettingsStory({ locked = false, outcome = null as string | null }) {
  const [shown, setShown] = React.useState<string | null>(outcome);
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <ConfirmProvider>
        <Toaster />
        <div style={{ padding: 24, maxWidth: 640 }}>
          <GoogleCalendarSettings locked={locked} outcome={shown} onOutcomeShown={() => setShown(null)} />
        </div>
      </ConfirmProvider>
    </NextIntlClientProvider>
  );
}

const myTask = (n: number) => ({
  id: `t${n}`,
  title: `Ticket number ${n}`,
  completed: false,
  priority: "medium",
  dueDate: null,
  assigneeId: "u1",
  qaId: null,
  list: { id: "l1", title: "To do", board: { id: "b1", title: "Plan", color: null, list: [{ id: "l1", title: "To do", order: 0 }] } },
  labels: [],
  subtasks: [],
  collaborators: [],
  _count: { comments: 0, attachments: 0 },
});

export function MyTasksStory({ count = 2, nextCursor = null as string | null, total = 2 }) {
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <Toaster />
      <MyTasksView
        initialTasks={Array.from({ length: count }, (_, i) => myTask(i + 1))}
        initialNextCursor={nextCursor}
        initialCounts={{ total, pending: total, completed: 0, overdue: 0, dueToday: 0 }}
        userId="u1"
        boards={[{ id: "b1", title: "Plan", list: [{ id: "l1", title: "To do", order: 0 }] }]}
      />
    </NextIntlClientProvider>
  );
}

function clerkReady() {
  if (typeof window === "undefined") return;
  window.Clerk = { loaded: true, session: { getToken: async () => "tok" } };
}

export function GlobalSearchStory({ actor = null }: { actor?: string | null } = {}) {
  clerkReady();
  if (typeof window !== "undefined") setMockActor(actor);
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <GlobalSearch />
    </NextIntlClientProvider>
  );
}

export function BoardImpersonationBannerStory() {
  clerkReady();
  if (typeof window !== "undefined") {
    saveBoardImpersonation({
      sessionToken: "secret-token",
      expiresAt: "2099-01-01T00:00:00.000Z",
      board: { id: "board_1", title: "Roadmap", organizationId: "org_1" },
      target: { id: "user_2", email: "bob@example.com", name: "Bob" },
    });
  }
  useEffect(() => () => clearBoardImpersonation(), []);
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <div data-testid="banner-root">
        <Toaster />
        <ImpersonationBanner />
      </div>
    </NextIntlClientProvider>
  );
}

export function ImpersonationAuditStory() {
  clerkReady();
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <ImpersonationAuditLog
        path="/api/boards/board_1/impersonation/audit"
        actions={BOARD_AUDIT_ACTIONS}
        testId="board-impersonation-audit"
      />
    </NextIntlClientProvider>
  );
}

export function BoardImpersonationSettingsStory() {
  clerkReady();
  useEffect(() => () => clearBoardImpersonation(), []);
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <Toaster />
      <BoardImpersonationSettings />
    </NextIntlClientProvider>
  );
}

const frameInitial = {
  title: "Admin title",
  isOwner: true,
  canManage: true,
  canEdit: true,
  links: [],
  memberCanAssign: true,
  boardKey: "AD",
  keyLocked: false,
  lists: [],
  people: [],
};

export function ScopedBoardFrameStory() {
  clerkReady();
  if (typeof window !== "undefined") {
    saveBoardImpersonation({
      sessionToken: "secret-token",
      expiresAt: "2099-01-01T00:00:00.000Z",
      board: { id: "board_1", title: "Roadmap", organizationId: "org_1" },
      target: { id: "user_2", email: "bob@example.com", name: "Bob" },
    });
  }
  useEffect(() => () => clearBoardImpersonation(), []);
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <BoardImpersonationFrame boardId="board_1" initial={frameInitial} />
    </NextIntlClientProvider>
  );
}

export function ExpiringBoardSessionStory() {
  clerkReady();
  if (typeof window !== "undefined") {
    saveBoardImpersonation({
      sessionToken: "secret-token",
      expiresAt: "2026-12-11T12:00:01.000Z",
      board: { id: "board_1", title: "Roadmap", organizationId: "org_1" },
      target: { id: "user_2", email: "bob@example.com", name: "Bob" },
    });
  }
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <div data-testid="runtime-root">
        <Toaster />
        <BoardImpersonationRuntime />
      </div>
    </NextIntlClientProvider>
  );
}

export function BoardSessionUserStory() {
  clerkReady();
  if (typeof window !== "undefined") {
    setMockUser({ id: "user_a" });
    saveBoardImpersonation({
      sessionToken: "secret-token",
      expiresAt: "2099-01-01T00:00:00.000Z",
      board: { id: "board_1", title: "Roadmap", organizationId: "org_1" },
      target: { id: "user_2", email: "bob@example.com", name: "Bob" },
    });
  }
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <div data-testid="user-root">
        <BoardImpersonationRuntime />
        <button type="button" onClick={() => setMockUser({ id: "user_b" })}>
          Switch user
        </button>
      </div>
    </NextIntlClientProvider>
  );
}

export function AdminBookmarkStory() {
  clerkReady();
  if (typeof window !== "undefined") {
    saveBoardImpersonation({
      sessionToken: "secret-token",
      expiresAt: "2099-01-01T00:00:00.000Z",
      board: { id: "board_1", title: "Roadmap", organizationId: "org_1" },
      target: { id: "user_2", email: "bob@example.com", name: "Bob" },
    });
  }
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <AdminBookmark />
    </NextIntlClientProvider>
  );
}

export function BoardFiltersStory() {
  const [filters, setFilters] = useState<BoardFiltersState>({ dueDate: "all", labelIds: [], archiveStatus: "active", quarter: "all", epicId: "all", memberId: "all" });
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <div style={{ padding: 24 }}>
        <BoardFilters
          filters={filters}
          onChange={setFilters}
          availableLabels={[{ id: "l1", title: "Bug", color: "#ef4444" }]}
          availableEpics={[{ id: "e1", title: "Launch", color: "#3b82f6" }, { id: "e2", title: "Security", color: "#22c55e" }]}
        />
        <output data-testid="epic">{filters.epicId}</output>
      </div>
    </NextIntlClientProvider>
  );
}

export function ActivateKikiStory() {
  const [activated, setActivated] = useState(0);
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <Toaster />
      <div style={{ padding: 24, maxWidth: 480 }}>
        <ActivateKikiNotice onActivated={() => setActivated((n) => n + 1)} />
        <output data-testid="activated">{activated}</output>
      </div>
    </NextIntlClientProvider>
  );
}

export function KikiSettingsStory() {
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <Toaster />
      <div style={{ padding: 24, maxWidth: 760 }}>
        <KikiSettings />
      </div>
    </NextIntlClientProvider>
  );
}

/** The ticket's Kiki menu next to the improve panel, as the ticket draws them: the menu starts the improvement by event. */
export function KikiTicketMenuStory() {
  const [chosen, setChosen] = useState<KikiTicketAction[]>([]);
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <Toaster />
      <div style={{ padding: 24, maxWidth: 520 }}>
        <KikiTicketMenu
          onChoose={(action) => {
            setChosen((list) => [...list, action]);
            if (action === "improve") window.dispatchEvent(new CustomEvent(IMPROVE_TICKET_EVENT));
          }}
        />
        <TaskAiImprove showTrigger={false} taskId="t1" currentTitle="Fix login" currentDescription="<p>It fails</p>" onApply={async () => {}} />
        <output data-testid="chosen">{chosen.join(",")}</output>
      </div>
    </NextIntlClientProvider>
  );
}

/** The board's side of "Suggest dependencies": the header menu fires the event, this shows the roadmap and asks. */
export function SuggestOnRequestStory({ canEdit = true }) {
  const [view, setView] = useState("kanban");
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <BoardRelationsProvider boardId="b1">
        <SuggestDependenciesOnRequest canEdit={canEdit} showRoadmap={() => setView("roadmap")} />
        <button type="button" data-testid="fire" onClick={() => window.dispatchEvent(new CustomEvent(SUGGEST_DEPENDENCIES_EVENT))}>
          fire
        </button>
        <output data-testid="view">{view}</output>
      </BoardRelationsProvider>
    </NextIntlClientProvider>
  );
}

/** The MCP section on its own: pick the app, make a token, see it connect. */
export function McpSettingsStory() {
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <Toaster />
      <div style={{ padding: 24, maxWidth: 900 }}>
        <McpSettings />
      </div>
    </NextIntlClientProvider>
  );
}

export function TaskStateAgeStory({ listId = "list-1" }: { listId?: string }) {
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <TaskStateAge taskId="task-1" listId={listId} />
    </NextIntlClientProvider>
  );
}

export function FieldGroupsStory() {
  const groups = useFieldGroups();
  return (
    <div style={{ padding: 24 }}>
      <FieldGroupToggle id="g-details" label="Details" open={groups.isOpen("details")} onToggle={() => groups.toggle("details")} />
      <div style={{ display: groups.isOpen("details") ? "block" : "none" }}>
        <button type="button">Priority</button>
      </div>
      <button type="button" onClick={groups.openAll}>Reach a control</button>
    </div>
  );
}

export function TaskFollowStory() {
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <div style={{ padding: 24 }}>
        <TaskFollow taskId="task-1" />
      </div>
    </NextIntlClientProvider>
  );
}

export function TaskWorklogsStory({ canEdit = true, canManage = false }: { canEdit?: boolean; canManage?: boolean }) {
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <BoardAccessProvider canEdit={canEdit}>
        <div style={{ padding: 24, width: 360 }}>
          <TaskWorklogs taskId="task-1" ownUserId="u1" canManage={canManage} />
        </div>
      </BoardAccessProvider>
    </NextIntlClientProvider>
  );
}

export function BoardLibraryStory() {
  const stats = ["b1", "b2"].map((id) => ({ id, title: id, color: null, updatedAt: new Date("2026-12-01T00:00:00Z"), isOwner: true, totalTasks: 4, completedTasks: 1, totalLists: 3 }));
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <div style={{ padding: 24 }}>
        <BoardLibrary stats={stats} />
      </div>
    </NextIntlClientProvider>
  );
}

/** The organization's Claude tab. */
export function ClaudeAgentSettingsStory() {
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <Toaster />
      <ConfirmProvider>
        <div style={{ padding: 24, maxWidth: 760 }}>
          <ClaudeAgentSettings organizationId="o1" />
        </div>
      </ConfirmProvider>
    </NextIntlClientProvider>
  );
}

/** The ticket's activity with Claude in it, and the assignee picker that offers Claude. */
export function ClaudeThreadStory({ canEdit = true }: { canEdit?: boolean }) {
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <Toaster />
      <BoardAccessProvider canEdit={canEdit}>
        <div style={{ padding: 24, maxWidth: 720 }}>
          <TaskComments taskId="t1" boardId="b1" members={[]} />
        </div>
      </BoardAccessProvider>
    </NextIntlClientProvider>
  );
}

export function ClaudeAssigneeStory() {
  const [assignee, setAssignee] = useState<{ id: string; name: string | null; email: string } | null>(null);
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <Toaster />
      <div style={{ padding: 24 }}>
        <TaskAssignee
          taskId="t1"
          boardId="b1"
          boardUsers={[{ id: "u2", name: "Bea", email: "bea@example.com" }]}
          assignee={assignee}
          canManage
          memberCanAssign
          onAssigneeChange={setAssignee}
        />
        <p data-testid="assignee-now">{assignee ? assignee.email : "nobody"}</p>
      </div>
    </NextIntlClientProvider>
  );
}

const OBSERVABILITY_CREATED_AT = new Date(Date.now() - 40 * 86_400_000);

export function ObservabilityStory({ canManage = true }: { canManage?: boolean }) {
  clerkReady();
  const people = [
    { id: "u1", name: "Ana Ruiz", email: "ana@example.com" },
    { id: "u2", name: "Ben Cruz", email: "ben@example.com" },
    { id: "u3", name: "Cara Lim", email: "cara@example.com" },
  ];
  const titles = ["Checkout flow", "Invoice export", "Login redirect", "Search filters", "Mobile layout", "Email digest", "Audit trail", "Onboarding tour"];
  const task = (i: number) => ({
    id: `t${i + 1}`,
    number: i + 1,
    title: titles[i],
    createdAt: OBSERVABILITY_CREATED_AT,
    epicId: "e1",
    collaborators: [],
    labels: [],
  });
  const lists = [
    { id: "l1", title: "Backlog", order: 0, tasks: [task(0), task(1)] },
    { id: "l2", title: "In progress", order: 1, tasks: [task(2), task(3)] },
    { id: "l3", title: "Review", order: 2, tasks: [task(4)] },
    { id: "l4", title: "Done", order: 3, tasks: [task(5), task(6), task(7)] },
  ] as unknown as ListWithTasks[];
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <div className="min-h-screen bg-background p-6 text-foreground">
        <BoardObservability boardId="b1" boardKey="KI" boardUsers={people} canManage={canManage} lists={lists} epics={[{ id: "e1", title: "Launch" }]} />
      </div>
      <Toaster />
    </NextIntlClientProvider>
  );
}

export function BoardMembersStory() {
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <BoardMembers boardId="b1" open onClose={() => {}} />
    </NextIntlClientProvider>
  );
}

export function ClaudeInstructionsStory() {
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <Toaster />
      <BoardClaudeInstructionsModal boardId="b1" open onClose={() => {}} />
    </NextIntlClientProvider>
  );
}

export function ImportTicketsStory() {
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <Toaster />
      <ImportTicketsModal boardId="b1" open onClose={() => {}} />
    </NextIntlClientProvider>
  );
}
