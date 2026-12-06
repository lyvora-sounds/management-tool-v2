#!/usr/bin/env node
/** Minimal kiki-api stand-in for Help screenshot capture (local only). */
import http from "node:http";

const users = [
  {
    id: "usr_demo_1",
    clerkId: "user_demo_1",
    email: "teammate@acme.test",
    name: "Demo User",
  },
  {
    id: "usr_demo_2",
    clerkId: "user_demo_2",
    email: "ana.torres@acme.test",
    name: "Ana Torres",
  },
];

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", "http://127.0.0.1");
  res.setHeader("Access-Control-Allow-Origin", req.headers.origin || "*");
  res.setHeader("Access-Control-Allow-Headers", "authorization, content-type");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  const json = (status, body) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(body));
  };

  if (req.method === "GET" && url.pathname === "/v1/admin/me") {
    return json(200, { isPlatformAdmin: true });
  }
  if (req.method === "GET" && url.pathname === "/v1/admin/users") {
    const q = (url.searchParams.get("q") || "").toLowerCase();
    const filtered = users.filter(
      (u) => u.email.includes(q) || (u.name || "").toLowerCase().includes(q) || u.id.includes(q),
    );
    return json(200, { users: filtered });
  }
  if (req.method === "POST" && url.pathname === "/v1/admin/impersonation") {
    return json(200, {
      token: "mock-ticket-not-used",
      expiresInSeconds: 600,
      sessionMaxDurationInSeconds: 1800,
      target: users[0],
    });
  }
  if (req.method === "POST" && url.pathname === "/v1/admin/impersonation/end") {
    return json(200, { ok: true });
  }
  if (req.method === "GET" && url.pathname === "/v1/me/workspace") {
    return json(200, { userId: "usr_admin", boards: [], appearance: null });
  }
  if (req.method === "GET" && url.pathname === "/v1/notifications") {
    return json(200, []);
  }
  if (req.method === "GET" && url.pathname === "/v1/settings/security") {
    return json(200, {
      email: "teammate@acme.test",
      emailEnabled: false,
      phone: null,
      phoneEnabled: false,
      totpEnabled: false,
    });
  }
  if (req.method === "POST" && url.pathname === "/v1/settings/security") {
    return json(403, {
      error: "impersonating",
      message: "Not allowed while signed in as another user",
    });
  }
  if (req.method === "GET" && url.pathname === "/v1/settings/ai") {
    return json(200, {
      provider: "openai",
      hasApiKey: false,
      maskedApiKey: "",
      model: "",
      baseUrl: "",
      voiceLanguage: "en-US",
    });
  }
  if (req.method === "GET" && url.pathname === "/v1/legal/export") {
    return json(200, { ok: true });
  }
  if (req.method === "GET" && url.pathname === "/v1/me/dashboard") {
    return json(200, {
      userId: "usr_demo",
      userName: "Maya Rivera",
      onboarding: {
        done: {
          createBoard: true,
          addList: true,
          createTicket: true,
          inviteTeammate: true,
          connectAi: true,
        },
        completedCount: 5,
        total: 5,
        isComplete: true,
        dismissed: true,
        tourSeen: true,
      },
      boards: [],
      totalTasks: 0,
      totalPending: 0,
      overdue: 0,
      completedThisWeek: 0,
      upcomingTasks: [],
      recentActivity: [],
      assignedTasks: [],
      priorityCounts: { urgent: 0, high: 0, medium: 0, low: 0, none: 0 },
      completedLast7: [],
    });
  }
  if (req.method === "GET") {
    // Prefer empty arrays for list-shaped GETs so UI `.map` calls do not crash.
    return json(200, []);
  }

  json(404, { error: "not_found", path: url.pathname });
});

server.listen(4010, "127.0.0.1", () => {
  console.log("mock admin api on http://127.0.0.1:4010");
});
