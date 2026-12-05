import { apiFetch } from "@/lib/apiClient";
import { isFunctionalStorageAllowed } from "@/lib/cookieConsent";
import { getLocalFirstDb, type LocalFirstDb, type OutboxRow } from "./db";

export type OutboxMutation = {
  method: string;
  path: string;
  body: unknown;
};

function sendMutation(
  mutation: OutboxMutation,
  fetchImpl: typeof apiFetch,
): Promise<Response> {
  return fetchImpl(mutation.path, {
    method: mutation.method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(mutation.body),
  });
}

export async function enqueueOutbox(
  mutation: OutboxMutation,
  db?: LocalFirstDb,
): Promise<OutboxRow> {
  const store = db ?? getLocalFirstDb();
  const row: OutboxRow = {
    id: crypto.randomUUID(),
    method: mutation.method,
    path: mutation.path,
    body: JSON.stringify(mutation.body),
    createdAt: Date.now(),
    attempts: 0,
  };
  await store.outbox.put(row);
  return row;
}

/**
 * Persist then send when IndexedDB works. If the DB cannot open or enqueue fails, fall back to a
 * direct fetch so a drag is never dropped solely because storage is unavailable.
 * On network failure (after a successful enqueue) the row stays for a later flush.
 * Any HTTP response drops the row so UI rollback cannot double-apply later.
 */
export async function enqueueAndSend(
  mutation: OutboxMutation,
  fetchImpl: typeof apiFetch = apiFetch,
  db?: LocalFirstDb,
): Promise<Response | null> {
  if (!isFunctionalStorageAllowed()) {
    return sendMutation(mutation, fetchImpl);
  }
  const store = db ?? getLocalFirstDb();
  let row: OutboxRow;
  try {
    row = await enqueueOutbox(mutation, store);
  } catch {
    return sendMutation(mutation, fetchImpl);
  }

  try {
    const response = await sendMutation(mutation, fetchImpl);
    await store.outbox.delete(row.id);
    return response;
  } catch {
    await store.outbox.update(row.id, { attempts: row.attempts + 1 });
    return null;
  }
}

export async function flushOutbox(
  fetchImpl: typeof apiFetch = apiFetch,
  db?: LocalFirstDb,
): Promise<{ sent: number; failed: number }> {
  // Consent gate applies when opening the singleton. An explicit db is used for
  // tests and for consent-revocation wipe (flush pending rows before IndexedDB delete).
  if (!db && !isFunctionalStorageAllowed()) {
    return { sent: 0, failed: 0 };
  }
  const store = db ?? getLocalFirstDb();
  const pending = await store.outbox.orderBy("createdAt").toArray();
  let sent = 0;
  let failed = 0;
  for (const row of pending) {
    try {
      const response = await fetchImpl(row.path, {
        method: row.method,
        headers: { "Content-Type": "application/json" },
        body: row.body,
      });
      await store.outbox.delete(row.id);
      if (response.ok) sent += 1;
      else failed += 1;
    } catch {
      await store.outbox.update(row.id, { attempts: row.attempts + 1 });
      failed += 1;
      break;
    }
  }
  return { sent, failed };
}