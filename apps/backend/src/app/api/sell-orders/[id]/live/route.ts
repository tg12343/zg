import { jsonErr } from "@/lib/api/http";
import { getSessionFromRequest } from "@/lib/auth/session";
import {
  SELL_ORDER_COLS,
  mapChatMessage,
  mapSellOrder,
  type ChatMessageRow,
  type SellOrderRow,
} from "@/lib/sell-orders";
import { getAdminDb } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function canAccess(
  session: { sub: string; role: string },
  order: SellOrderRow,
) {
  if (session.role === "user") return order.user_id === session.sub;
  if (session.role === "agent") return order.agent_id === session.sub;
  return false;
}

function sseEncode(event: string, data: unknown) {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

export async function GET(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  if (!isSupabaseConfigured()) {
    return jsonErr("Supabase not configured.", 503, "SUPABASE_NOT_CONFIGURED");
  }
  const session = await getSessionFromRequest(req);
  if (!session) return jsonErr("Not authenticated.", 401);
  if (session.role !== "user" && session.role !== "agent") {
    return jsonErr("Forbidden.", 403);
  }

  const { id } = await ctx.params;
  const db = getAdminDb();
  const { data, error } = await db
    .from("sell_orders")
    .select(SELL_ORDER_COLS)
    .eq("id", id)
    .maybeSingle();

  if (error || !data) return jsonErr("Order not found.", 404);
  const order = data as SellOrderRow;
  if (!canAccess(session, order)) return jsonErr("Forbidden.", 403);

  const encoder = new TextEncoder();
  let closed = false;
  let heartbeat: ReturnType<typeof setInterval> | null = null;
  let channel: ReturnType<ReturnType<typeof getAdminDb>["channel"]> | null =
    null;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const push = (event: string, payload: unknown) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(sseEncode(event, payload)));
        } catch {
          closed = true;
        }
      };

      push("hello", { orderId: id });

      channel = db
        .channel(`order-live:${id}:${session.sub}:${Date.now()}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "chat_messages",
            filter: `order_id=eq.${id}`,
          },
          (payload) => {
            const row = payload.new as ChatMessageRow;
            if (!row?.id) return;
            push("message", { message: mapChatMessage(row) });
          },
        )
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "sell_orders",
            filter: `id=eq.${id}`,
          },
          async () => {
            const { data: fresh } = await db
              .from("sell_orders")
              .select(SELL_ORDER_COLS)
              .eq("id", id)
              .maybeSingle();
            if (fresh) {
              push("order", { order: mapSellOrder(fresh as SellOrderRow) });
            }
          },
        )
        .subscribe((status) => {
          if (status === "SUBSCRIBED") {
            push("ready", { mode: "realtime" });
          }
          if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
            push("fallback", { reason: status });
          }
        });

      heartbeat = setInterval(() => {
        push("ping", { t: Date.now() });
      }, 25_000);

      const onAbort = () => {
        if (closed) return;
        closed = true;
        if (heartbeat) clearInterval(heartbeat);
        heartbeat = null;
        if (channel) {
          void db.removeChannel(channel);
          channel = null;
        }
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      };

      req.signal.addEventListener("abort", onAbort);
    },
    cancel() {
      closed = true;
      if (heartbeat) clearInterval(heartbeat);
      if (channel) void db.removeChannel(channel);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
