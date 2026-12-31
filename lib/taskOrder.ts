import { apiFetch } from "@/lib/apiClient";
import { isLocalFirstEnabled } from "@/lib/local-first/flags";
import { enqueueAndSend } from "@/lib/local-first/outbox";

export type TaskOrderPayload = {
  items: { id: string; order: number; listId: string }[];
  /** The only ticket the API may move to another list. */
  movedTaskId: string;
  fromListId?: string | null;
  toListId?: string | null;
};

/** The order of every ticket on the board after `movedTaskId` was moved, or null when that ticket is not there. */
export function taskOrderPayload(
  lists: readonly { id: string; tasks: readonly { id: string }[] }[],
  movedTaskId: string,
  fromListId: string | null,
  toListId: string,
): TaskOrderPayload | null {
  const items = lists.flatMap((list) => list.tasks.map((task, order) => ({ id: task.id, order, listId: list.id })));
  return items.some((item) => item.id === movedTaskId) ? { items, movedTaskId, fromListId, toListId } : null;
}

let queue: Promise<unknown> = Promise.resolve();

/** Sends order updates one after another, so overlapping moves reach the API in the order they were made. */
export function sendTaskOrder(payload: TaskOrderPayload): Promise<Response | null> {
  const path = "/api/tasks/updateOrder";
  const send = () =>
    isLocalFirstEnabled()
      ? enqueueAndSend({ method: "PATCH", path, body: payload })
      : apiFetch(path, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
  const next = queue.then(send, send);
  queue = next.catch(() => undefined);
  return next;
}
