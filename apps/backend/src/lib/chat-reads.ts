import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

export type ChatScope = "deposit" | "sell";

export async function markChatRead(
  db: SupabaseClient,
  viewerId: string,
  scope: ChatScope,
  threadId: string,
) {
  const now = new Date().toISOString();
  await db.from("chat_reads").upsert(
    {
      viewer_id: viewerId,
      scope,
      thread_id: threadId,
      last_read_at: now,
    },
    { onConflict: "viewer_id,scope,thread_id" },
  );
}

type LatestMsg = {
  threadId: string;
  senderRole: string;
  createdAt: string;
  preview: string;
};

function pickLatest(
  rows: {
    thread_id: string;
    sender_role: string;
    created_at: string;
    body?: string | null;
  }[],
): Map<string, LatestMsg> {
  const map = new Map<string, LatestMsg>();
  for (const row of rows) {
    if (map.has(row.thread_id)) continue;
    map.set(row.thread_id, {
      threadId: row.thread_id,
      senderRole: row.sender_role,
      createdAt: row.created_at,
      preview: String(row.body || "").trim().slice(0, 80),
    });
  }
  return map;
}

export async function unreadDepositThreads(
  db: SupabaseClient,
  opts: {
    viewerId: string;
    /** When set, only threads for this member (user portal). */
    userId?: string;
    /** Admin: unread when latest is from user. User: from admin. */
    expectSender: "user" | "admin";
  },
) {
  let depositIds: string[] | null = null;
  if (opts.userId) {
    const { data } = await db
      .from("deposits")
      .select("id")
      .eq("user_id", opts.userId)
      .order("created_at", { ascending: false })
      .limit(100);
    depositIds = (data || []).map((d) => d.id as string);
    if (depositIds.length === 0) return [];
  }

  let msgQuery = db
    .from("deposit_messages")
    .select("deposit_id, sender_role, created_at, body")
    .order("created_at", { ascending: false })
    .limit(400);

  if (depositIds) msgQuery = msgQuery.in("deposit_id", depositIds);

  const { data: msgs } = await msgQuery;
  const latest = pickLatest(
    (msgs || []).map((m) => ({
      thread_id: m.deposit_id as string,
      sender_role: m.sender_role as string,
      created_at: m.created_at as string,
      body: m.body as string | null,
    })),
  );
  if (latest.size === 0) return [];

  const ids = [...latest.keys()];
  const { data: reads } = await db
    .from("chat_reads")
    .select("thread_id, last_read_at")
    .eq("viewer_id", opts.viewerId)
    .eq("scope", "deposit")
    .in("thread_id", ids);

  const readMap = new Map(
    (reads || []).map((r) => [r.thread_id as string, r.last_read_at as string]),
  );

  const metaIds = ids.filter((id) => {
    const m = latest.get(id)!;
    if (m.senderRole !== opts.expectSender) return false;
    const at = readMap.get(id);
    return !at || at < m.createdAt;
  });

  if (metaIds.length === 0) return [];

  const { data: deps } = await db
    .from("deposits")
    .select(
      "id, amount_usdt, network, status, user_phone, users:user_id ( name )",
    )
    .in("id", metaIds)
    .eq("status", "pending");

  return (deps || []).map((d) => {
    const m = latest.get(d.id as string)!;
    const users = d.users as { name?: string | null } | null;
    return {
      scope: "deposit" as const,
      id: d.id as string,
      title: users?.name || (d.user_phone as string) || "Deposit",
      subtitle: `${Number(d.amount_usdt)} USDT · ${d.network} · ${d.status}`,
      preview: m.preview || "New message",
      at: m.createdAt,
      href: `/deposit/${d.id}`,
      adminHref: `/deposits/${d.id}`,
    };
  });
}

export async function unreadSellThreads(
  db: SupabaseClient,
  opts: {
    viewerId: string;
    role: "user" | "agent";
    userId?: string;
    agentId?: string;
  },
) {
  // Only live trades — finished orders drop out of inbox / bell.
  let orderQuery = db
    .from("sell_orders")
    .select("id, amount_usdt, status, created_at")
    .in("status", ["open", "paid"])
    .order("created_at", { ascending: false })
    .limit(100);

  if (opts.role === "user" && opts.userId) {
    orderQuery = orderQuery.eq("user_id", opts.userId);
  } else if (opts.role === "agent" && opts.agentId) {
    orderQuery = orderQuery.eq("agent_id", opts.agentId);
  } else {
    return [];
  }

  const { data: orders } = await orderQuery;
  const live = orders || [];
  const orderIds = live.map((o) => o.id as string);
  if (orderIds.length === 0) return [];

  const { data: msgs } = await db
    .from("chat_messages")
    .select("order_id, sender_role, created_at, body")
    .in("order_id", orderIds)
    .order("created_at", { ascending: false })
    .limit(400);

  const latest = pickLatest(
    (msgs || []).map((m) => ({
      thread_id: m.order_id as string,
      sender_role: m.sender_role as string,
      created_at: m.created_at as string,
      body: m.body as string | null,
    })),
  );

  const expect = opts.role === "user" ? "agent" : "user";
  const { data: reads } = await db
    .from("chat_reads")
    .select("thread_id, last_read_at")
    .eq("viewer_id", opts.viewerId)
    .eq("scope", "sell")
    .in("thread_id", orderIds);

  const readMap = new Map(
    (reads || []).map((r) => [r.thread_id as string, r.last_read_at as string]),
  );

  const orderMeta = new Map(
    live.map((o) => [o.id as string, o] as const),
  );

  return orderIds
    .filter((id) => {
      const m = latest.get(id);
      if (!m || m.senderRole !== expect) return false;
      const at = readMap.get(id);
      return !at || at < m.createdAt;
    })
    .map((id) => {
      const m = latest.get(id)!;
      const o = orderMeta.get(id)!;
      return {
        scope: "sell" as const,
        id,
        title: "Sell order",
        subtitle: `${Number(o.amount_usdt)} USDT · ${o.status}`,
        preview: m.preview || "New message",
        at: m.createdAt,
        href: `/sell/${id}`,
        adminHref: `/orders`,
      };
    });
}
