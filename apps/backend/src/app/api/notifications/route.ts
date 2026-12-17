import { jsonErr, jsonOk } from "@/lib/api/http";
import { getSessionFromRequest } from "@/lib/auth/session";
import {
  unreadDepositThreads,
  unreadSellThreads,
} from "@/lib/chat-reads";
import { getAdminDb } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export async function GET(req: Request) {
  if (!isSupabaseConfigured()) {
    return jsonErr("Supabase not configured.", 503, "SUPABASE_NOT_CONFIGURED");
  }
  const session = await getSessionFromRequest(req);
  if (!session) return jsonErr("Not authenticated.", 401);

  const db = getAdminDb();
  const threads: {
    scope: "deposit" | "sell";
    id: string;
    title: string;
    subtitle: string;
    preview: string;
    at: string;
    href: string;
    adminHref: string;
  }[] = [];

  if (session.role === "superadmin") {
    const deps = await unreadDepositThreads(db, {
      viewerId: session.sub,
      expectSender: "user",
    });
    threads.push(...deps);
  } else if (session.role === "user") {
    const [deps, sells] = await Promise.all([
      unreadDepositThreads(db, {
        viewerId: session.sub,
        userId: session.sub,
        expectSender: "admin",
      }),
      unreadSellThreads(db, {
        viewerId: session.sub,
        role: "user",
        userId: session.sub,
      }),
    ]);
    threads.push(...deps, ...sells);
  } else if (session.role === "agent") {
    const sells = await unreadSellThreads(db, {
      viewerId: session.sub,
      role: "agent",
      agentId: session.sub,
    });
    threads.push(...sells);
  } else {
    return jsonErr("Forbidden.", 403);
  }

  threads.sort((a, b) => (a.at < b.at ? 1 : -1));

  return jsonOk({
    unread: threads.length,
    threads: threads.slice(0, 40),
  });
}
