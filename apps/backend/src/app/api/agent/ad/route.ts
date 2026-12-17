import { jsonErr, jsonOk } from "@/lib/api/http";
import { AD_COLS, mapAd, type AdRow } from "@/lib/ads";
import { writeAudit } from "@/lib/audit";
import { isSession, requireAgent } from "@/lib/auth/require-agent";
import {
  parsePaymentModes,
  serializePaymentModes,
} from "@/lib/payment-modes";
import { getAdminDb } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export async function GET(req: Request) {
  if (!isSupabaseConfigured()) {
    return jsonErr("Supabase not configured.", 503, "SUPABASE_NOT_CONFIGURED");
  }
  const session = await requireAgent(req);
  if (!isSession(session)) return session;
  if (session.role !== "agent") {
    return jsonErr("Agent session required.", 403);
  }

  const db = getAdminDb();
  const { data, error } = await db
    .from("agent_ads")
    .select(AD_COLS)
    .eq("agent_id", session.sub)
    .order("updated_at", { ascending: false })
    .limit(40);

  if (error) {
    console.error("[agent/ad GET]", error.message);
    if (/relation .*agent_ads/i.test(error.message)) {
      return jsonErr(
        "Missing agent_ads table. Run supabase/AGENT_ADS.sql.",
        503,
        "MIGRATION_REQUIRED",
      );
    }
    return jsonErr("Failed to load ads.", 500);
  }

  const ads = (data || []).map((row) => mapAd(row as AdRow));
  return jsonOk({
    ads,
    /** @deprecated prefer ads[] — kept for older clients */
    ad: ads[0] ?? null,
  });
}

function parseAdBody(body: {
  title?: string;
  body?: string;
  priceInrPerUsdt?: number | null;
  minUsdt?: number;
  maxUsdt?: number;
  availableUsdt?: number;
  paymentMethods?: string | string[];
  paymentModeIds?: string[];
  status?: string;
} | null) {
  const title = String(body?.title || "").trim();
  if (title.length < 3) return { error: "Title must be at least 3 characters." };
  if (title.length > 80) return { error: "Title is too long." };

  const adBody = String(body?.body || "").trim().slice(0, 500);
  const modes = parsePaymentModes(
    body?.paymentModeIds?.length
      ? body.paymentModeIds
      : body?.paymentMethods,
  );
  if (modes.length === 0) {
    return { error: "Select at least one payment mode." };
  }
  const minUsdt = Number(body?.minUsdt ?? 10);
  const maxUsdt = Number(body?.maxUsdt ?? 5000);
  if (!Number.isFinite(minUsdt) || minUsdt <= 0) {
    return { error: "Enter a valid minimum USDT." };
  }
  if (!Number.isFinite(maxUsdt) || maxUsdt < minUsdt) {
    return { error: "Max USDT must be at least the minimum." };
  }
  const availableUsdt = Number(
    body?.availableUsdt != null ? body.availableUsdt : maxUsdt,
  );
  if (!Number.isFinite(availableUsdt) || availableUsdt <= 0) {
    return { error: "Enter available USDT for this offer." };
  }
  if (availableUsdt < minUsdt) {
    return { error: "Available USDT must be at least the minimum." };
  }
  const price = Number(body?.priceInrPerUsdt);
  if (!Number.isFinite(price) || price <= 0) {
    return { error: "Enter your rate (₹ per USDT)." };
  }
  const status = body?.status === "active" ? "active" : "paused";

  return {
    payload: {
      title,
      body: adBody,
      price_inr_per_usdt: price,
      min_usdt: minUsdt,
      max_usdt: maxUsdt,
      available_usdt: availableUsdt,
      payment_methods: serializePaymentModes(modes),
      status,
      updated_at: new Date().toISOString(),
    },
  };
}

export async function PUT(req: Request) {
  if (!isSupabaseConfigured()) {
    return jsonErr("Supabase not configured.", 503, "SUPABASE_NOT_CONFIGURED");
  }
  const session = await requireAgent(req);
  if (!isSession(session)) return session;
  if (session.role !== "agent") {
    return jsonErr("Agent session required.", 403);
  }

  const body = (await req.json().catch(() => null)) as {
    id?: string;
    title?: string;
    body?: string;
    priceInrPerUsdt?: number | null;
    minUsdt?: number;
    maxUsdt?: number;
    availableUsdt?: number;
    paymentMethods?: string | string[];
    paymentModeIds?: string[];
    status?: string;
  } | null;

  const parsed = parseAdBody(body);
  if ("error" in parsed && parsed.error) return jsonErr(parsed.error);
  const { payload } = parsed as {
    payload: Record<string, unknown>;
  };

  const db = getAdminDb();
  const id = String(body?.id || "").trim();
  let row: AdRow | null = null;
  let errorMsg = "";

  if (id) {
    const { data, error } = await db
      .from("agent_ads")
      .update(payload)
      .eq("id", id)
      .eq("agent_id", session.sub)
      .select(AD_COLS)
      .maybeSingle();
    if (error) errorMsg = error.message;
    else if (!data) return jsonErr("Ad not found.", 404);
    else row = data as AdRow;
  } else {
    const { data, error } = await db
      .from("agent_ads")
      .insert({ ...payload, agent_id: session.sub })
      .select(AD_COLS)
      .single();
    if (error) errorMsg = error.message;
    else row = data as AdRow;
  }

  if (!row) {
    console.error("[agent/ad PUT]", errorMsg);
    if (/relation .*agent_ads/i.test(errorMsg)) {
      return jsonErr(
        "Missing agent_ads table. Run supabase/AGENT_ADS.sql.",
        503,
        "MIGRATION_REQUIRED",
      );
    }
    return jsonErr("Could not save ad.", 500);
  }

  await writeAudit(db, {
    actorId: session.sub,
    actorRole: session.role,
    action: id ? "ad:update" : "ad:create",
    meta: `${row.id} · ${row.status} · ${row.title}`,
  });

  return jsonOk({ ad: mapAd(row) });
}

export async function PATCH(req: Request) {
  if (!isSupabaseConfigured()) {
    return jsonErr("Supabase not configured.", 503, "SUPABASE_NOT_CONFIGURED");
  }
  const session = await requireAgent(req);
  if (!isSession(session)) return session;
  if (session.role !== "agent") {
    return jsonErr("Agent session required.", 403);
  }

  const body = (await req.json().catch(() => null)) as {
    id?: string;
    status?: string;
  } | null;

  const id = String(body?.id || "").trim();
  if (!id) return jsonErr("Missing ad id.");
  const status =
    body?.status === "active"
      ? "active"
      : body?.status === "paused"
        ? "paused"
        : null;
  if (!status) return jsonErr("Status must be active or paused.");

  const db = getAdminDb();
  const { data, error } = await db
    .from("agent_ads")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("agent_id", session.sub)
    .select(AD_COLS)
    .maybeSingle();

  if (error) {
    console.error("[agent/ad PATCH]", error.message);
    return jsonErr("Could not update ad.", 500);
  }
  if (!data) return jsonErr("Ad not found.", 404);

  await writeAudit(db, {
    actorId: session.sub,
    actorRole: session.role,
    action: status === "active" ? "ad:active" : "ad:paused",
    meta: `${data.id} · ${(data as AdRow).title}`,
  });

  return jsonOk({ ad: mapAd(data as AdRow) });
}

export async function DELETE(req: Request) {
  if (!isSupabaseConfigured()) {
    return jsonErr("Supabase not configured.", 503, "SUPABASE_NOT_CONFIGURED");
  }
  const session = await requireAgent(req);
  if (!isSession(session)) return session;
  if (session.role !== "agent") {
    return jsonErr("Agent session required.", 403);
  }

  const url = new URL(req.url);
  let id = url.searchParams.get("id") || "";
  if (!id) {
    const body = (await req.json().catch(() => null)) as { id?: string } | null;
    id = String(body?.id || "").trim();
  }
  if (!id) return jsonErr("Missing ad id.");

  const db = getAdminDb();
  const { data, error } = await db
    .from("agent_ads")
    .delete()
    .eq("id", id)
    .eq("agent_id", session.sub)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("[agent/ad DELETE]", error.message);
    return jsonErr("Could not delete ad.", 500);
  }
  if (!data) return jsonErr("Ad not found.", 404);

  await writeAudit(db, {
    actorId: session.sub,
    actorRole: session.role,
    action: "ad:deleted",
    meta: id,
  });

  return jsonOk({ ok: true });
}
