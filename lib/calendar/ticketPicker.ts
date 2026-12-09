import type {
  CalendarBoardTicketOption,
  CalendarTicketPerson,
} from "@/lib/calendar/fetch";
import { ticketHasExistingDates } from "@/lib/calendar/fetch";

export type TicketScheduleFilter = "all" | "unscheduled" | "scheduled";

export type TicketPickerFilters = {
  query: string;
  listId: string;
  assigneeId: string;
  qaId: string;
  priority: string;
  epicId: string;
  schedule: TicketScheduleFilter;
  labelIds: string[];
};

export const EMPTY_TICKET_PICKER_FILTERS: TicketPickerFilters = {
  query: "",
  listId: "all",
  assigneeId: "all",
  qaId: "all",
  priority: "all",
  epicId: "all",
  schedule: "all",
  labelIds: [],
};

export type TicketPickerPersonOption = {
  id: string;
  label: string;
};

export type TicketPickerOptions = {
  lists: { id: string; title: string }[];
  assignees: TicketPickerPersonOption[];
  qas: TicketPickerPersonOption[];
  epics: { id: string; title: string; color: string }[];
  labels: { id: string; title: string; color: string }[];
};

export function personDisplayLabel(person: CalendarTicketPerson): string {
  return person.name?.trim() || person.email;
}

export function collectTicketPickerOptions(
  tickets: CalendarBoardTicketOption[],
): TicketPickerOptions {
  const lists = new Map<string, { id: string; title: string }>();
  const assignees = new Map<string, TicketPickerPersonOption>();
  const qas = new Map<string, TicketPickerPersonOption>();
  const epics = new Map<string, { id: string; title: string; color: string }>();
  const labels = new Map<string, { id: string; title: string; color: string }>();

  for (const ticket of tickets) {
    const listKey = ticket.listId || ticket.listTitle;
    if (listKey && !lists.has(listKey)) {
      lists.set(listKey, { id: listKey, title: ticket.listTitle });
    }
    if (ticket.assignee && !assignees.has(ticket.assignee.id)) {
      assignees.set(ticket.assignee.id, {
        id: ticket.assignee.id,
        label: personDisplayLabel(ticket.assignee),
      });
    }
    if (ticket.qa && !qas.has(ticket.qa.id)) {
      qas.set(ticket.qa.id, {
        id: ticket.qa.id,
        label: personDisplayLabel(ticket.qa),
      });
    }
    if (ticket.epic && !epics.has(ticket.epic.id)) {
      epics.set(ticket.epic.id, ticket.epic);
    }
    for (const label of ticket.labels) {
      if (!labels.has(label.id)) {
        labels.set(label.id, label);
      }
    }
  }

  return {
    lists: [...lists.values()],
    assignees: [...assignees.values()].sort((a, b) => a.label.localeCompare(b.label)),
    qas: [...qas.values()].sort((a, b) => a.label.localeCompare(b.label)),
    epics: [...epics.values()].sort((a, b) => a.title.localeCompare(b.title)),
    labels: [...labels.values()].sort((a, b) => a.title.localeCompare(b.title)),
  };
}

export function activeTicketPickerFilterCount(filters: TicketPickerFilters): number {
  let count = 0;
  if (filters.listId !== "all") count += 1;
  if (filters.assigneeId !== "all") count += 1;
  if (filters.qaId !== "all") count += 1;
  if (filters.priority !== "all") count += 1;
  if (filters.epicId !== "all") count += 1;
  if (filters.schedule !== "all") count += 1;
  if (filters.labelIds.length > 0) count += 1;
  return count;
}

export function filterBoardTickets(
  tickets: CalendarBoardTicketOption[],
  filters: TicketPickerFilters,
): CalendarBoardTicketOption[] {
  const q = filters.query.trim().toLowerCase();

  return tickets.filter((ticket) => {
    if (q) {
      const haystack = [
        ticket.ticketKey ?? "",
        ticket.title,
        ticket.listTitle,
        ticket.priority ?? "",
        ticket.assignee ? personDisplayLabel(ticket.assignee) : "",
        ticket.assignee?.email ?? "",
        ticket.qa ? personDisplayLabel(ticket.qa) : "",
        ticket.qa?.email ?? "",
        ticket.reporter ? personDisplayLabel(ticket.reporter) : "",
        ticket.epic?.title ?? "",
        ...ticket.labels.map((l) => l.title),
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    if (filters.listId !== "all") {
      const listKey = ticket.listId || ticket.listTitle;
      if (listKey !== filters.listId) return false;
    }

    if (filters.assigneeId !== "all") {
      if (filters.assigneeId === "unassigned") {
        if (ticket.assignee !== null) return false;
      } else if (ticket.assignee?.id !== filters.assigneeId) {
        return false;
      }
    }

    if (filters.qaId !== "all") {
      if (filters.qaId === "unassigned") {
        if (ticket.qa !== null) return false;
      } else if (ticket.qa?.id !== filters.qaId) {
        return false;
      }
    }

    if (filters.priority !== "all") {
      if (filters.priority === "none") {
        if (ticket.priority) return false;
      } else if (ticket.priority !== filters.priority) {
        return false;
      }
    }

    if (filters.epicId !== "all") {
      if (filters.epicId === "none") {
        if (ticket.epic !== null) return false;
      } else if (ticket.epic?.id !== filters.epicId) {
        return false;
      }
    }

    if (filters.schedule !== "all") {
      const scheduled = ticketHasExistingDates(ticket);
      if (filters.schedule === "scheduled" && !scheduled) return false;
      if (filters.schedule === "unscheduled" && scheduled) return false;
    }

    if (filters.labelIds.length > 0) {
      const ticketLabelIds = new Set(ticket.labels.map((l) => l.id));
      if (!filters.labelIds.every((id) => ticketLabelIds.has(id))) return false;
    }

    return true;
  });
}
