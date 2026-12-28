import { describe, expect, it, vi } from "vitest";

const sent: string[] = [];
let release: () => void = () => {};
vi.mock("@/lib/apiClient", () => ({
  apiFetch: vi.fn((_path: string, init: RequestInit) => {
    sent.push(JSON.parse(String(init.body)).movedTaskId);
    return new Promise<Response>((resolve) => { release = () => resolve(new Response("{}")); });
  }),
}));

import { sendTaskOrder, taskOrderPayload } from "@/lib/taskOrder";

const lists = [{ id: "l1", tasks: [{ id: "a" }] }, { id: "l2", tasks: [{ id: "b" }, { id: "c" }] }];

describe("task order", () => {
  it("names the moved ticket", () => {
    expect(taskOrderPayload(lists, "c", "l1", "l2")).toEqual({
      items: [{ id: "a", order: 0, listId: "l1" }, { id: "b", order: 0, listId: "l2" }, { id: "c", order: 1, listId: "l2" }],
      movedTaskId: "c", fromListId: "l1", toListId: "l2",
    });
    expect(taskOrderPayload(lists, "missing", "l1", "l2")).toBeNull();
  });

  it("sends overlapping moves one after another", async () => {
    const first = sendTaskOrder(taskOrderPayload(lists, "a", "l2", "l1")!);
    const second = sendTaskOrder(taskOrderPayload(lists, "b", "l1", "l2")!);
    await vi.waitFor(() => expect(sent).toEqual(["a"]));
    release();
    await first;
    await vi.waitFor(() => expect(sent).toEqual(["a", "b"]));
    release();
    await second;
  });
});
