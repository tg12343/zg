import { jsonErr, jsonOk } from "@/lib/api/http";
import { hitRateLimit } from "@/lib/api/rate-limit";
import { getSessionFromRequest } from "@/lib/auth/session";
import {
  DEPOSIT_COLS,
  mapDeposit,
  normalizeTxRef,
  type DepositNetwork,
  type DepositRow,
} from "@/lib/deposits";
import { getPlatformSettings } from "@/lib/platform-settings";
import { getAdminDb } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export async function GET(req: Request) {
  if (!isSupabaseConfigured()) {
    return jsonErr("Supabase not configured.", 503, "SUPABASE_NOT_CONFIGURED");
  }
  const session = await getSessionFromRequest(req);
  if (!session) return jsonErr("Not authenticated.", 401);
  if (session.role !== "user") return jsonErr("Forbidden.", 403);

  const db = getAdminDb();
  const { data, error } = await db
    .from("deposits")
    .select(DEPOSIT_COLS)
    .eq("user_id", session.sub)
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    console.error("[deposits GET]", error.message);
    return jsonErr("Failed to load deposits.", 500);
  }

  return jsonOk({
    deposits: (data || []).map((row) => mapDeposit(row as DepositRow)),
  });
}

export async function POST(req: Request) {
  if (!isSupabaseConfigured()) {
    return jsonErr("Supabase not configured.", 503, "SUPABASE_NOT_CONFIGURED");
  }
  const session = await getSessionFromRequest(req);
  if (!session) return jsonErr("Not authenticated.", 401);
  if (session.role !== "user") return jsonErr("Forbidden.", 403);

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const limit = hitRateLimit(`deposit:${ip}:${session.sub}`, 40, 15 * 60 * 1000);
  if (!limit.allowed) {
    return jsonErr(
      `Too many deposit submissions. Retry in ${limit.retryAfterSec}s.`,
      429,
    );
  }

  const body = (await req.json().catch(() => null)) as {
    amountUsdt?: number;
    network?: string;
    txHash?: string;
    proofUrl?: string;
  } | null;

  const settings = await getPlatformSettings();
  const minUsdt = settings.minUsdtDeposit || 20;

  const amount = Number(body?.amountUsdt);
  const network = String(body?.network || "").toUpperCase() as DepositNetwork;
  if (!Number.isFinite(amount) || amount <= 0) {
    return jsonErr("Enter a valid USDT amount.");
  }
  if (amount < minUsdt) {
    return jsonErr(`Minimum deposit is ${minUsdt} USDT.`);
  }
  if (network !== "TRC20" && network !== "BEP20") {
    return jsonErr("Network must be TRC20 or BEP20.");
  }
  const hashCheck = normalizeTxRef(String(body?.txHash || ""));
  if (!hashCheck.ok) return jsonErr(hashCheck.error);

  const proofUrl = String(body?.proofUrl || "").trim();
  if (!proofUrl) return jsonErr("Upload a screenshot of the transaction.");
  if (proofUrl.length > 900_000) {
    return jsonErr("Screenshot is too large. Use a smaller image.");
  }

  const db = getAdminDb();
  const { data: user, error: userErr } = await db
    .from("users")
    .select("id, phone, status, agent_id")
    .eq("id", session.sub)
    .maybeSingle();

  if (userErr || !user) return jsonErr("User not found.", 404);
  if (user.status === "locked") return jsonErr("Account locked.", 403);

  const { data: existing } = await db
    .from("deposits")
    .select("id")
    .eq("network", network)
    .ilike("tx_hash", hashCheck.hash)
    .maybeSingle();
  if (existing) {
    return jsonErr("This transaction id was already submitted.");
  }

  const now = new Date().toISOString();
  const { data: inserted, error } = await db
    .from("deposits")
    .insert({
      user_id: user.id,
      user_phone: user.phone || session.phone || "",
      agent_id: user.agent_id || null,
      amount_usdt: amount,
      network,
      tx_hash: hashCheck.hash,
      proof_url: proofUrl,
      status: "pending",
      created_at: now,
      updated_at: now,
    })
    .select(DEPOSIT_COLS)
    .single();

  if (error || !inserted) {
    console.error("[deposits POST]", error?.message);
    if (error?.message?.includes("deposits_network_tx")) {
      return jsonErr("This transaction id was already submitted.");
    }
    return jsonErr("Could not save deposit.", 500);
  }

  await db.from("audits").insert({
    actor_id: session.sub,
    actor_role: session.role,
    action: "deposit:submit",
    meta: inserted.id,
  });

  return jsonOk({ deposit: mapDeposit(inserted as DepositRow) });
}
