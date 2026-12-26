import { jsonErr, jsonOk } from "@/lib/api/http";
import { hitRateLimit } from "@/lib/api/rate-limit";
import { getSessionFromRequest } from "@/lib/auth/session";
import { markChatRead } from "@/lib/chat-reads";
import {
  CHAT_COLS,
  mapChatMessage,
  querySellOrders,
  type ChatMessageRow,
  type SellOrderRow,
} from "@/lib/sell-orders";
import { getAdminDb } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";

function canAccess(
  session: { sub: string; role: string },
  order: SellOrderRow,
) {
  if (session.role === "user") return order.user_id === session.sub;
  if (session.role === "agent") return order.agent_id === session.sub;
  return false;
}

async function getOrderOrDeny(
  req: Request,
  orderId: string,
): Promise<
  | { ok: true; session: { sub: string; role: string }; order: SellOrderRow }
  | { ok: false; response: Response }
> {
  if (!isSupabaseConfigured()) {
    return {
      ok: false,
      response: jsonErr(
        "Supabase not configured.",
        503,
        "SUPABASE_NOT_CONFIGURED",
      ),
    };
  }
  const session = await getSessionFromRequest(req);
  if (!session) {
    return { ok: false, response: jsonErr("Not authenticated.", 401) };
  }
  if (session.role !== "user" && session.role !== "agent") {
    return { ok: false, response: jsonErr("Forbidden.", 403) };
  }

  const db = getAdminDb();
  const { data, error } = await querySellOrders((cols) =>
    db.from("sell_orders").select(cols).eq("id", orderId).maybeSingle(),
  );

  if (error || !data) {
    return { ok: false, response: jsonErr("Order not found.", 404) };
  }
  const order = data as SellOrderRow;
  if (!canAccess(session, order)) {
    return { ok: false, response: jsonErr("Forbidden.", 403) };
  }
  return { ok: true, session, order };
}

export async function GET(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const gate = await getOrderOrDeny(req, id);
  if (!gate.ok) return gate.response;

  const url = new URL(req.url);
  const after = url.searchParams.get("after") || "";

  const db = getAdminDb();
  let query = db
    .from("chat_messages")
    .select(CHAT_COLS)
    .eq("order_id", id)
    .order("created_at", { ascending: true })
    .limit(200);

  if (after) {
    query = query.gt("created_at", after);
  }

  const { data, error } = await query;
  if (error) {
    console.error("[messages GET]", error.message);
    return jsonErr("Failed to load messages.", 500);
  }

  if (!after) {
    await markChatRead(db, gate.session.sub, "sell", id);
  }

  return jsonOk({
    messages: (data || []).map((row) =>
      mapChatMessage(row as ChatMessageRow),
    ),
  });
}

export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const gate = await getOrderOrDeny(req, id);
  if (!gate.ok) return gate.response;

  const { session, order } = gate;
  if (order.status === "completed" || order.status === "cancelled") {
    return jsonErr("This order is closed.");
  }

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const limit = hitRateLimit(`chat:${ip}:${session.sub}`, 60, 5 * 60 * 1000);
  if (!limit.allowed) {
    return jsonErr("Sending too fast. Wait a moment.", 429);
  }

  const body = (await req.json().catch(() => null)) as {
    body?: string;
    attachmentUrl?: string;
  } | null;

  const text = String(body?.body || "").trim().slice(0, 2000);
  const attachmentUrl = String(body?.attachmentUrl || "").trim();
  if (!text && !attachmentUrl) {
    return jsonErr("Message cannot be empty.");
  }
  if (attachmentUrl && !attachmentUrl.startsWith("data:image/")) {
    return jsonErr("Only compressed image attachments are supported.");
  }
  if (attachmentUrl.length > 350_000) {
    return jsonErr("Image is too large. Compress and try again.");
  }

  const db = getAdminDb();
  const { data, error } = await db
    .from("chat_messages")
    .insert({
      order_id: id,
      sender_role: session.role === "agent" ? "agent" : "user",
      sender_id: session.sub,
      body: text,
      attachment_url: attachmentUrl || null,
    })
    .select(CHAT_COLS)
    .single();

  if (error || !data) {
    console.error("[messages POST]", error?.message);
    return jsonErr("Could not send message.", 500);
  }

  return jsonOk({ message: mapChatMessage(data as ChatMessageRow) });
}
