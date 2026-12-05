import Dexie, { type EntityTable } from "dexie";
import type { ListWithTasks } from "@/app/(routes)/(dashboard)/board/[boardId]/components/TaskCard/TaskCard.types";
import type { apiFetch } from "@/lib/apiClient";
import { isFunctionalStorageAllowed } from "@/lib/cookieConsent";

const LOCAL_FIRST_DB_NAME = "kikiboard-local-first";

export function assertLocalFirstStorageAllowed(): void {
  if (!isFunctionalStorageAllowed()) {
    throw new Error("Local-first IndexedDB requires functional cookie consent");
  }
}

type FetchImpl = typeof apiFetch;

export type BoardCacheRow = {
  boardId: string;
  lists: ListWithTasks[];
  updatedAt: number;
};

export type OutboxRow = {
  id: string;
  method: string;
  path: string;
  body: string;
  createdAt: number;
  attempts: number;
};

export type LocalFirstDb = Dexie & {
  boardCache: EntityTable<BoardCacheRow, "boardId">;
  outbox: EntityTable<OutboxRow, "id">;
};

/** Browser IndexedDB for Strategy A: board snapshot cache + mutation outbox. */
export function createLocalFirstDb(name = LOCAL_FIRST_DB_NAME): LocalFirstDb {
  const db = new Dexie(name) as LocalFirstDb;
  db.version(1).stores({
    boardCache: "boardId, updatedAt",
    outbox: "id, createdAt",
  });
  return db;
}

let singleton: LocalFirstDb | null = null;

export function getLocalFirstDb(): LocalFirstDb {
  if (typeof indexedDB === "undefined") {
    throw new Error("IndexedDB is not available");
  }
  assertLocalFirstStorageAllowed();
  singleton ??= createLocalFirstDb();
  return singleton;
}

/**
 * Best-effort flush of pending outbox mutations, then wipe IndexedDB.
 * Does not require functional consent (rejection / opt-out / sign-out path).
 * Callers may inject fetchImpl in tests; production uses apiFetch.
 */
export async function clearLocalFirstDb(fetchImpl?: FetchImpl): Promise<void> {
  if (typeof indexedDB === "undefined") return;

  let opened: LocalFirstDb | null = null;
  try {
    opened = singleton ?? createLocalFirstDb();
    if (!opened.isOpen()) await opened.open();
    const { flushOutbox } = await import("./outbox");
    const fetch =
      fetchImpl ?? (await import("@/lib/apiClient")).apiFetch;
    await flushOutbox(fetch, opened);
  } catch {
    /* best-effort flush before wipe */
  } finally {
    if (singleton) {
      singleton.close();
      singleton = null;
    } else if (opened?.isOpen()) {
      opened.close();
    }
  }

  try {
    await Dexie.delete(LOCAL_FIRST_DB_NAME);
  } catch {
    /* private mode / quota */
  }
}
