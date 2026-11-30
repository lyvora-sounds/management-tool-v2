import { beforeEach, describe, expect, it } from "vitest";
import { commandMatches, useTicketCommands, type TicketCommand } from "@/store/useTicketCommands";

const command = (label: string, keywords?: string): TicketCommand => ({ id: label, label, keywords, run: () => {} });

describe("commandMatches", () => {
  it("matches everything when nothing is typed", () => {
    expect(commandMatches(command("Copy link"), "")).toBe(true);
    expect(commandMatches(command("Copy link"), "   ")).toBe(true);
  });

  it("needs every typed word, in any order, ignoring case", () => {
    expect(commandMatches(command("Copy branch command"), "BRANCH copy")).toBe(true);
    expect(commandMatches(command("Copy branch command"), "copy link")).toBe(false);
  });

  it("also looks in the keywords", () => {
    expect(commandMatches(command("Priority: Urgent", "p1 critical"), "critical")).toBe(true);
  });
});

describe("useTicketCommands", () => {
  beforeEach(() => useTicketCommands.setState({ ticket: null }));

  it("holds the open ticket's commands and gives them back live", () => {
    let labels = ["a"];
    const commands = () => labels.map((label) => command(label));
    useTicketCommands.getState().provide({ title: "Ticket", commands });
    expect(useTicketCommands.getState().ticket?.commands().map((c) => c.label)).toEqual(["a"]);
    labels = ["a", "b"];
    expect(useTicketCommands.getState().ticket?.commands().map((c) => c.label)).toEqual(["a", "b"]);
  });

  it("does not clear a ticket that replaced the one being released", () => {
    const first = () => [command("first")];
    const second = () => [command("second")];
    useTicketCommands.getState().provide({ title: "One", commands: first });
    useTicketCommands.getState().provide({ title: "Two", commands: second });
    useTicketCommands.getState().release(first);
    expect(useTicketCommands.getState().ticket?.title).toBe("Two");
    useTicketCommands.getState().release(second);
    expect(useTicketCommands.getState().ticket).toBeNull();
  });
});
