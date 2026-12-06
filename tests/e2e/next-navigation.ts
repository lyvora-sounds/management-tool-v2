export function useRouter() {
  return {
    replace(href: string) {
      window.dispatchEvent(new CustomEvent("app:replace", { detail: href }));
    },
    push(href: string) {
      window.dispatchEvent(new CustomEvent("app:replace", { detail: href }));
    },
    refresh() {},
    back() {},
    forward() {},
    prefetch() {},
  };
}

export function usePathname() {
  return typeof window !== "undefined" ? window.location.pathname : "/dashboard";
}

export function useSearchParams() {
  return new URLSearchParams();
}

/** Stub for Clerk / App Router callers in Playwright component tests. */
export function useSelectedLayoutSegments(): string[] {
  return [];
}

/** Next.js redirect type enum stub used by @clerk/nextjs. */
export const RedirectType = {
  push: "push",
  replace: "replace",
} as const;

export function redirect(href: string): never {
  throw new Error(href);
}
