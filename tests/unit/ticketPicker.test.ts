import { describe, expect, it } from "vitest";
import type { CalendarBoardTicketOption } from "@/lib/calendar/fetch";
import {
  EMPTY_TICKET_PICKER_FILTERS,
  activeTicketPickerFilterCount,
  collectTicketPickerOptions,
  filterBoardTickets,
} from "@/lib/calendar/ticketPicker";

const ana = { id: "u1", name: "Ana Ruiz", email: "ana@example.com" };
const luis = { id: "u2", name: "Luis Perez", email: "luis@example.com" };
const qaBea = { id: "u3", name: "Bea Cruz", email: "bea@example.com" };
const epicLaunch = { id: "e1", title: "Cloud Run", color: "#6366f1" };
const labelBug = { id: "lb1", title: "Bug", color: "#ef4444" };
const labelApi = { id: "lb2", title: "API", color: "#06b6d4" };

const tickets: CalendarBoardTicketOption[] = [
  {
    id: "t1",
    title: "Deploy staging Cloud Run worker",
    completed: false,
    listId: "l-todo",
    listTitle: "Por hacer",
    ticketKey: "KI-00101",
    priority: "urgent",
    assignee: ana,
    qa: qaBea,
    reporter: luis,
    epic: epicLaunch,
    labels: [labelBug, labelApi],
    startDate: "2026-12-10T00:00:00.000Z",
    dueDate: "2026-12-12T23:59:00.000Z",
    deadlineKind: "date",
    quarter: null,
  },
  {
    id: "t2",
    title: "Add QA metrics export",
    completed: false,
    listId: "l-progress",
    listTitle: "En progreso",
    ticketKey: "KI-00102",
    priority: "medium",
    assignee: luis,
    qa: null,
    reporter: ana,
    epic: null,
    labels: [labelApi],
    startDate: null,
    dueDate: null,
    deadlineKind: "date",
    quarter: null,
  },
  {
    id: "t3",
    title: "Quarterly audit review",
    completed: false,
    listId: "l-todo",
    listTitle: "Por hacer",
    ticketKey: "KI-00103",
    priority: null,
    assignee: null,
    qa: qaBea,
    reporter: null,
    epic: epicLaunch,
    labels: [],
    startDate: null,
    dueDate: null,
    deadlineKind: "eoq",
    quarter: "2026-Q4",
  },
];

describe("collectTicketPickerOptions", () => {
  it("extracts unique sorted lists, assignees, QAs, epics, and labels", () => {
    expect(collectTicketPickerOptions(tickets)).toEqual({
      lists: [
        { id: "l-todo", title: "Por hacer" },
        { id: "l-progress", title: "En progreso" },
      ],
      assignees: [
        { id: "u1", label: "Ana Ruiz" },
        { id: "u2", label: "Luis Perez" },
      ],
      qas: [{ id: "u3", label: "Bea Cruz" }],
      epics: [epicLaunch],
      labels: [labelApi, labelBug],
    });
  });
});

describe("filterBoardTickets", () => {
  it("matches query against ticketKey, title, assignee, QA, epic, and labels", () => {
    expect(filterBoardTickets(tickets, { ...EMPTY_TICKET_PICKER_FILTERS, query: "ki-00102" }).map((t) => t.id)).toEqual(["t2"]);
    expect(filterBoardTickets(tickets, { ...EMPTY_TICKET_PICKER_FILTERS, query: "ana ruiz" }).map((t) => t.id)).toEqual(["t1", "t2"]);
    expect(filterBoardTickets(tickets, { ...EMPTY_TICKET_PICKER_FILTERS, query: "bea" }).map((t) => t.id)).toEqual(["t1", "t3"]);
    expect(filterBoardTickets(tickets, { ...EMPTY_TICKET_PICKER_FILTERS, query: "bug" }).map((t) => t.id)).toEqual(["t1"]);
  });

  it("filters by list, assignee, QA, priority, epic, schedule, and labels with AND semantics", () => {
    expect(filterBoardTickets(tickets, { ...EMPTY_TICKET_PICKER_FILTERS, listId: "l-progress" }).map((t) => t.id)).toEqual(["t2"]);
    expect(filterBoardTickets(tickets, { ...EMPTY_TICKET_PICKER_FILTERS, assigneeId: "unassigned" }).map((t) => t.id)).toEqual(["t3"]);
    expect(filterBoardTickets(tickets, { ...EMPTY_TICKET_PICKER_FILTERS, qaId: "unassigned" }).map((t) => t.id)).toEqual(["t2"]);
    expect(filterBoardTickets(tickets, { ...EMPTY_TICKET_PICKER_FILTERS, qaId: "u3" }).map((t) => t.id)).toEqual(["t1", "t3"]);
    expect(filterBoardTickets(tickets, { ...EMPTY_TICKET_PICKER_FILTERS, priority: "none" }).map((t) => t.id)).toEqual(["t3"]);
    expect(filterBoardTickets(tickets, { ...EMPTY_TICKET_PICKER_FILTERS, epicId: "none" }).map((t) => t.id)).toEqual(["t2"]);
    expect(filterBoardTickets(tickets, { ...EMPTY_TICKET_PICKER_FILTERS, schedule: "unscheduled" }).map((t) => t.id)).toEqual(["t2"]);
    expect(filterBoardTickets(tickets, { ...EMPTY_TICKET_PICKER_FILTERS, schedule: "scheduled" }).map((t) => t.id)).toEqual(["t1", "t3"]);
    expect(filterBoardTickets(tickets, { ...EMPTY_TICKET_PICKER_FILTERS, labelIds: ["lb1", "lb2"] }).map((t) => t.id)).toEqual(["t1"]);
  });
});

describe("activeTicketPickerFilterCount", () => {
  it("counts structured filters while ignoring free-text query", () => {
    expect(activeTicketPickerFilterCount({ ...EMPTY_TICKET_PICKER_FILTERS, query: "foo" })).toBe(0);
    expect(
      activeTicketPickerFilterCount({
        ...EMPTY_TICKET_PICKER_FILTERS,
        assigneeId: "u1",
        qaId: "u3",
        schedule: "unscheduled",
        labelIds: ["lb1"],
      }),
    ).toBe(4);
  });
});
