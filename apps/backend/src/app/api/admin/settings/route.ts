import { jsonErr, jsonOk } from "@/lib/api/http";
import { isSession, requireAdmin } from "@/lib/auth/require-admin";
import {
  getPlatformSettings,
  mapPlatformSettings,
} from "@/lib/platform-settings";
import { getAdminDb } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";

function normalizeTelegram(raw: string) {
  const value = raw.trim();
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;
  const handle = value.replace(/^@/, "").replace(/^t\.me\//i, "");
  return handle ? `https://t.me/${handle}` : "";
}

function normalizeWhatsapp(raw: string) {
  const value = raw.trim();
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;
  const digits = value.replace(/\D/g, "");
  return digits.length >= 8 ? `https://wa.me/${digits}` : value;
}

export async function GET(req: Request) {
  if (!isSupabaseConfigured()) {
    return jsonErr("Supabase not configured.", 503, "SUPABASE_NOT_CONFIGURED");
  }
  const session = await requireAdmin(req);
  if (!isSession(session)) return session;
  return jsonOk({ settings: await getPlatformSettings() });
}

export async function PATCH(req: Request) {
  if (!isSupabaseConfigured()) {
    return jsonErr("Supabase not configured.", 503, "SUPABASE_NOT_CONFIGURED");
  }
  const session = await requireAdmin(req);
  if (!isSession(session)) return session;

  const body = (await req.json().catch(() => null)) as {
    usdtInrRate?: number;
    minUsdtDeposit?: number;
    minSellUsdt?: number;
    teamCommissionPercent?: number;
    trc20Address?: string;
    bep20Address?: string;
    trc20QrUrl?: string;
    bep20QrUrl?: string;
    supportTelegram?: string;
    supportWhatsapp?: string;
    apkUrl?: string;
  } | null;

  const patch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
    updated_by: session.sub,
  };

  if (body?.usdtInrRate !== undefined) {
    const rate = Number(body.usdtInrRate);
    if (!Number.isFinite(rate) || rate <= 0) {
      return jsonErr("Enter a valid USDT → INR rate.");
    }
    patch.usdt_inr_rate = rate;
  }
  if (body?.minUsdtDeposit !== undefined) {
    const min = Number(body.minUsdtDeposit);
    if (!Number.isFinite(min) || min < 0) {
      return jsonErr("Enter a valid minimum USDT deposit.");
    }
    patch.min_usdt_deposit = min;
  }
  if (body?.minSellUsdt !== undefined) {
    const min = Number(body.minSellUsdt);
    if (!Number.isFinite(min) || min < 0) {
      return jsonErr("Enter a valid minimum sell amount.");
    }
    patch.min_sell_usdt = min;
  }
  if (body?.teamCommissionPercent !== undefined) {
    const pct = Number(body.teamCommissionPercent);
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
      return jsonErr("Team commission must be between 0 and 100%.");
    }
    patch.team_commission_percent = pct;
  }
  if (body?.trc20Address !== undefined) {
    patch.trc20_address = String(body.trc20Address || "").trim();
  }
  if (body?.bep20Address !== undefined) {
    patch.bep20_address = String(body.bep20Address || "").trim();
  }
  if (body?.trc20QrUrl !== undefined) {
    patch.trc20_qr_url = String(body.trc20QrUrl || "").trim();
  }
  if (body?.bep20QrUrl !== undefined) {
    patch.bep20_qr_url = String(body.bep20QrUrl || "").trim();
  }
  if (body?.supportTelegram !== undefined) {
    patch.support_telegram = normalizeTelegram(String(body.supportTelegram || ""));
  }
  if (body?.supportWhatsapp !== undefined) {
    patch.support_whatsapp = normalizeWhatsapp(String(body.supportWhatsapp || ""));
  }
  if (body?.apkUrl !== undefined) {
    patch.apk_url = String(body.apkUrl || "").trim();
  }

  if (Object.keys(patch).length <= 2) return jsonErr("Nothing to update.");

  const db = getAdminDb();
  await db.from("platform_settings").upsert({ id: 1 }, { onConflict: "id" });

  const { data, error } = await db
    .from("platform_settings")
    .update(patch)
    .eq("id", 1)
    .select("*")
    .maybeSingle();

  if (error || !data) {
    console.error("[admin/settings]", error?.message);
    return jsonErr(
      error?.message?.includes("platform_settings")
        ? "Settings table missing. Run supabase/PLATFORM_SETTINGS.sql."
        : "Could not save settings.",
      500,
    );
  }

  await db.from("audits").insert({
    actor_id: session.sub,
    actor_role: session.role,
    action: "settings:update",
    meta: JSON.stringify(patch),
  });

  return jsonOk({
    settings: mapPlatformSettings(data as Record<string, unknown>),
  });
}
