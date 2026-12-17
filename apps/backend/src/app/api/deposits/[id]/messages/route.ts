import { jsonErr, jsonOk } from "@/lib/api/http";
import { hitRateLimit } from "@/lib/api/rate-limit";
import { getSessionFromRequest } from "@/lib/auth/session";
import { markChatRead } from "@/lib/chat-reads";
import {
  DEPOSIT_COLS,
  DEPOSIT_MESSAGE_COLS,
  mapDepositMessage,
  type DepositMessageRow,
  type DepositRow,
} from "@/lib/deposits";
import { getAdminDb } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";

async function gateDeposit(
  req: Request,
  depositId: string,
): Promise<
  | {
      ok: true;
      session: { sub: string; role: string };
      deposit: DepositRow;
    }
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
  if (session.role !== "user" && session.role !== "superadmin") {
    return { ok: false, response: jsonErr("Forbidden.", 403) };
  }

  const db = getAdminDb();
  const { data, error } = await db
    .from("deposits")
    .select(DEPOSIT_COLS)
    .eq("id", depositId)
    .maybeSingle();

  if (error || !data) {
    return { ok: false, response: jsonErr("Deposit not found.", 404) };
  }
  const deposit = data as DepositRow;
  if (session.role === "user" && deposit.user_id !== session.sub) {
    return { ok: false, response: jsonErr("Forbidden.", 403) };
  }
  return { ok: true, session, deposit };
}

export async function GET(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const gate = await gateDeposit(req, id);
  if (!gate.ok) return gate.response;

  const url = new URL(req.url);
  const after = url.searchParams.get("after") || "";

  const db = getAdminDb();
  let query = db
    .from("deposit_messages")
    .select(DEPOSIT_MESSAGE_COLS)
    .eq("deposit_id", id)
    .order("created_at", { ascending: true })
    .limit(200);

  if (after) query = query.gt("created_at", after);

  const { data, error } = await query;
  if (error) {
    console.error("[deposit messages GET]", error.message);
    return jsonErr("Failed to load messages.", 500);
  }

  if (!after) {
    await markChatRead(db, gate.session.sub, "deposit", id);
  }

  return jsonOk({
    messages: (data || []).map((row) =>
      mapDepositMessage(row as DepositMessageRow),
    ),
  });
}

export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const gate = await gateDeposit(req, id);
  if (!gate.ok) return gate.response;

  const { session } = gate;
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const limit = hitRateLimit(`depchat:${ip}:${session.sub}`, 60, 5 * 60 * 1000);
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
    .from("deposit_messages")
    .insert({
      deposit_id: id,
      sender_role: session.role === "superadmin" ? "admin" : "user",
      sender_id: session.sub,
      body: text,
      attachment_url: attachmentUrl || null,
    })
    .select(DEPOSIT_MESSAGE_COLS)
    .single();

  if (error || !data) {
    console.error("[deposit messages POST]", error?.message);
    return jsonErr("Could not send message.", 500);
  }

  return jsonOk({ message: mapDepositMessage(data as DepositMessageRow) });
}
