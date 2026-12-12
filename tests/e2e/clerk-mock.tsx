/**
 * Stands in for `@clerk/nextjs` in the component tests (see playwright-ct.config.mts): everything is Clerk's own
 * except `useUser`, `useSession`, and `useReverification`, which answer from a user the test sets. Nothing here
 * talks to Clerk.
 */
import { useSyncExternalStore } from "react";

export * from "../../node_modules/@clerk/nextjs/dist/esm/index.js";

type Listener = () => void;
let current: unknown = null;
const listeners = new Set<Listener>();

export function setMockUser(user: unknown) {
  current = user;
  listeners.forEach((listener) => listener());
}

let actorSub: string | null = null;
const sessionListeners = new Set<Listener>();

/** Clerk actor subject for tests. Null means a normal session. */
export function setMockActor(sub: string | null) {
  actorSub = sub;
  sessionListeners.forEach((listener) => listener());
}

export function useClerk() {
  return {
    signOut: async () => {
      window.dispatchEvent(new CustomEvent("app:sign-out"));
    },
  };
}

export function useSession() {
  const sub = useSyncExternalStore(
    (listener) => (sessionListeners.add(listener), () => void sessionListeners.delete(listener)),
    () => actorSub,
    () => null,
  );
  return {
    isLoaded: true,
    isSignedIn: true,
    session: {
      id: "sess_test",
      actor: sub ? { sub } : null,
      getToken: async () => "tok",
    },
  };
}

export function useUser() {
  const user = useSyncExternalStore(
    (listener) => (listeners.add(listener), () => void listeners.delete(listener)),
    () => current,
    () => current,
  );
  return { isLoaded: true, isSignedIn: Boolean(user), user };
}

/** The real hook asks the person to confirm who they are when Clerk needs it; the test decides by `mockReverification`. */
export const mockReverification: { cancel: boolean } = { cancel: false };
export function useReverification<Args extends unknown[], R>(fn: (...args: Args) => Promise<R>) {
  return async (...args: Args): Promise<R> => {
    if (mockReverification.cancel) throw { code: "reverification_cancelled" };
    return fn(...args);
  };
}
