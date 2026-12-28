import { describe, it, expect } from "vitest";
import {
  ASSIGNEE_REQUIRED_FOR_IN_PROGRESS_CODE,
  getStatusTheme,
  isAssigneeRequiredError,
  isInProgressList,
  readApiError,
  requiresAssigneeForList,
  resolveDragEndGuard,
  resolveTaskErrorMessage,
  shouldBlockDragOverList,
} from "@/lib/statusTheme";

describe("isInProgressList", () => {
  it("matches localized and common In progress column titles", () => {
    expect(isInProgressList("In progress")).toBe(true);
    expect(isInProgressList("In Progress")).toBe(true);
    expect(isInProgressList("  in progress  ")).toBe(true);
    expect(isInProgressList("En progreso")).toBe(true);
    expect(isInProgressList("En curso")).toBe(true);
    expect(isInProgressList("Doing")).toBe(true);
    expect(isInProgressList("En desarrollo")).toBe(true);
  });

  it("does not match non-In-progress or Done columns", () => {
    expect(isInProgressList("To do")).toBe(false);
    expect(isInProgressList("Por hacer")).toBe(false);
    expect(isInProgressList("Backlog")).toBe(false);
    expect(isInProgressList("To Review")).toBe(false);
    expect(isInProgressList("Done")).toBe(false);
    expect(isInProgressList("Hecho")).toBe(false);
    expect(isInProgressList("Done - Progress")).toBe(false);
    expect(isInProgressList("")).toBe(false);
    expect(isInProgressList(null)).toBe(false);
    expect(isInProgressList(undefined)).toBe(false);
  });

  it("stays consistent with getStatusTheme blue in-progress theme", () => {
    expect(getStatusTheme("In progress").dot).toBe("bg-blue-500");
    expect(getStatusTheme("En progreso").dot).toBe("bg-blue-500");
    expect(getStatusTheme("Done - Progress").isDone).toBe(true);
  });
});

describe("requiresAssigneeForList", () => {
  it("requires an assignee when moving an unassigned ticket to In progress", () => {
    expect(requiresAssigneeForList("In progress", null)).toBe(true);
    expect(requiresAssigneeForList("En progreso", undefined)).toBe(true);
    expect(requiresAssigneeForList("Doing", "")).toBe(true);
  });

  it("allows moving an assigned ticket to In progress", () => {
    expect(requiresAssigneeForList("In progress", "user_123")).toBe(false);
    expect(requiresAssigneeForList("En progreso", "user_123")).toBe(false);
  });

  it("allows moving an unassigned ticket to non-In-progress lists", () => {
    expect(requiresAssigneeForList("To do", null)).toBe(false);
    expect(requiresAssigneeForList("To Review", null)).toBe(false);
    expect(requiresAssigneeForList("Done", null)).toBe(false);
    expect(requiresAssigneeForList("Custom column", null)).toBe(false);
  });
});

describe("API error handling for assignee-required rejections", () => {
  it("recognizes ASSIGNEE_REQUIRED_FOR_IN_PROGRESS error code", () => {
    expect(
      isAssigneeRequiredError({
        error: ASSIGNEE_REQUIRED_FOR_IN_PROGRESS_CODE,
        message: "An assignee is required for tickets in In progress",
      }),
    ).toBe(true);
    expect(isAssigneeRequiredError({ error: "OTHER_ERROR" })).toBe(false);
    expect(isAssigneeRequiredError(null)).toBe(false);
  });

  it("resolves localized assigneeRequired message when backend returns ASSIGNEE_REQUIRED_FOR_IN_PROGRESS", () => {
    const resolved = resolveTaskErrorMessage(
      {
        error: ASSIGNEE_REQUIRED_FOR_IN_PROGRESS_CODE,
        message: "An assignee is required for tickets in In progress",
      },
      {
        assigneeRequired: "Asigna un responsable antes de mover un ticket a En progreso",
        fallback: "Error al mover el ticket",
      },
    );
    expect(resolved).toBe(
      "Asigna un responsable antes de mover un ticket a En progreso",
    );
  });

  it("surfaces backend message for other 400 errors and falls back when absent", () => {
    expect(
      resolveTaskErrorMessage(
        { error: "VALIDATION_ERROR", message: "Timeline is required" },
        { assigneeRequired: "Assign someone", fallback: "Fallback error" },
      ),
    ).toBe("Timeline is required");

    expect(
      resolveTaskErrorMessage(
        { error: "UNKNOWN" },
        { assigneeRequired: "Assign someone", fallback: "Fallback error" },
      ),
    ).toBe("Fallback error");

    expect(
      resolveTaskErrorMessage(null, {
        assigneeRequired: "Assign someone",
        fallback: "Fallback error",
      }),
    ).toBe("Fallback error");
  });

  it("safely parses JSON error responses and returns null on non-JSON responses", async () => {
    const okJson = new Response(
      JSON.stringify({
        error: ASSIGNEE_REQUIRED_FOR_IN_PROGRESS_CODE,
        message: "An assignee is required for tickets in In progress",
      }),
      { status: 400, headers: { "Content-Type": "application/json" } },
    );
    expect(await readApiError(okJson)).toEqual({
      error: ASSIGNEE_REQUIRED_FOR_IN_PROGRESS_CODE,
      message: "An assignee is required for tickets in In progress",
    });

    const badJson = new Response("Internal Server Error", { status: 500 });
    expect(await readApiError(badJson)).toBeNull();
  });
});

describe("drag-and-drop origin return and guard regression", () => {
  it("allows dragging an already-unassigned ticket originating in In progress back over In progress", () => {
    expect(
      shouldBlockDragOverList({
        targetListId: "list-in-progress",
        targetListTitle: "In progress",
        dragOriginListId: "list-in-progress",
        assigneeId: null,
      }),
    ).toBe(false);

    expect(
      shouldBlockDragOverList({
        targetListId: "list-in-progress",
        targetListTitle: "In progress",
        dragOriginListId: "list-todo",
        assigneeId: null,
      }),
    ).toBe(true);
  });

  it("restores origin lists on drag end when dropped back onto origin after hovering another column", () => {
    expect(
      resolveDragEndGuard({
        fromListId: "list-in-progress",
        currentListId: "list-todo",
        intendedListId: "list-in-progress",
        intendedListTitle: "In progress",
        assigneeId: null,
      }),
    ).toBe("restore-origin");
  });

  it("blocks dropping an unassigned ticket from another column onto In progress", () => {
    expect(
      resolveDragEndGuard({
        fromListId: "list-todo",
        currentListId: "list-todo",
        intendedListId: "list-in-progress",
        intendedListTitle: "In progress",
        assigneeId: null,
      }),
    ).toBe("block-assignee-required");
  });

  it("allows dropping an assigned ticket onto In progress", () => {
    expect(
      resolveDragEndGuard({
        fromListId: "list-todo",
        currentListId: "list-in-progress",
        intendedListId: "list-in-progress",
        intendedListTitle: "In progress",
        assigneeId: "user_1",
      }),
    ).toBe("allow");
  });
});
