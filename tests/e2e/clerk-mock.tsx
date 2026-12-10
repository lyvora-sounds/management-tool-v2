/**
 * Stands in for `@clerk/nextjs` in the component tests (see playwright-ct.config.mts): everything is Clerk's own
 * except `useUser` and `useReverification`, which answer from a user the test sets with `setMockUser`. Nothing here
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
