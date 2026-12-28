import { NextResponse } from "next/server";
import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import {
  canonicalInvestorsOrigin,
  investorsOrigins,
  primaryAppUrl,
  resolveRequestHost,
  shouldRewriteInvestorsPath,
} from "./lib/investorsHost";
import { forwardedClientIpSecret, withForwardedClientIp } from "./lib/forwardedClientIp";
import { mcpApiDestination } from "./lib/mcpApiRewrites";
import {
  createRateLimiter,
  extractClientIp,
  rateLimitHeaders,
} from "./lib/rateLimit";

const isPublicRoute = createRouteMatcher([
  "/",
  "/sign-in(.*)",
  "/sign-up(.*)",
  "/functions",
  "/how-it-works",
  "/stats",
  "/privacy",
  "/terms",
  "/cookies",
  "/help(.*)",
  "/share/task(.*)",
  "/book(.*)",
  // MCP authenticates machine clients with board-scoped bearer credentials.
  "/api/mcp(.*)",
  "/.well-known/oauth-protected-resource(.*)",
  "/.well-known/oauth-authorization-server",
  // GitHub redirects the browser here after install and after user authorization.
  // The route still requires the Clerk session before it links an installation.
  "/api/integrations/github/setup(.*)",
]);

const isShareTaskRoute = createRouteMatcher(["/share/task(.*)"]);
const isBookRoute = createRouteMatcher(["/book(.*)"]);
const shareTaskLimiter = createRateLimiter({ limit: 60, windowMs: 60_000 });
const bookLimiter = createRateLimiter({ limit: 60, windowMs: 60_000 });

export default clerkMiddleware(
  async (auth, req) => {
    if (isShareTaskRoute(req) || isBookRoute(req)) {
      const limiter = isBookRoute(req) ? bookLimiter : shareTaskLimiter;
      const result = limiter.check(extractClientIp(req.headers));
      if (!result.allowed) {
        return new NextResponse("Too many requests", {
          status: 429,
          headers: {
            "content-type": "text/plain; charset=utf-8",
            "cache-control": "no-store",
            ...rateLimitHeaders(result),
          },
        });
      }
    }

    const investorsOrigin = canonicalInvestorsOrigin(
      resolveRequestHost(req.headers),
    );
    if (investorsOrigin) {
      const rawPath = req.nextUrl.pathname;
      const safePath =
        rawPath.startsWith("/") &&
        !rawPath.startsWith("//") &&
        !rawPath.includes("\\")
          ? rawPath
          : "/";
      const targetUrl = new URL(investorsOrigin);
      targetUrl.pathname = safePath;
      targetUrl.search = req.nextUrl.search;
      const target = targetUrl.toString();
      const signIn = new URL("/sign-in", `${primaryAppUrl()}/`);
      signIn.searchParams.set("redirect_url", target);
      await auth.protect({ unauthenticatedUrl: signIn.toString() });
      if (shouldRewriteInvestorsPath(req.nextUrl.pathname)) {
        const url = req.nextUrl.clone();
        url.pathname = "/investors";
        return NextResponse.rewrite(url);
      }
      return;
    }

    // Forward MCP calls with the client's signed address. Without the secret, next.config.ts forwards them.
    const forwardingSecret = forwardedClientIpSecret();
    if (forwardingSecret) {
      const destination = mcpApiDestination(
        { NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL },
        req.nextUrl.pathname,
        req.nextUrl.search,
      );
      if (destination) {
        const headers = await withForwardedClientIp(req.headers, forwardingSecret);
        return NextResponse.rewrite(destination, { request: { headers } });
      }
    }

    if (!isPublicRoute(req)) {
      await auth.protect();
    }
  },
  {
    authorizedParties: [primaryAppUrl(), ...investorsOrigins()],
  },
);

export const config = {
  matcher: [
    // /api/health is skipped on purpose: the container probe must not depend on Clerk (see app/api/health).
    "/((?!_next|api/health$|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api(?!/health$)|trpc)(.*)",
  ],
};
