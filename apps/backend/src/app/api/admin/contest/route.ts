import { jsonErr, jsonOk } from "@/lib/api/http";
import { isSession, requireAdmin } from "@/lib/auth/require-admin";
import {
  getContestSettings,
  mapContestSettings,
} from "@/lib/contest-settings";
import { getAdminDb } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export async function GET(req: Request) {
  if (!isSupabaseConfigured()) {
    return jsonErr("Supabase not configured.", 503, "SUPABASE_NOT_CONFIGURED");
  }
  const session = await requireAdmin(req);
  if (!isSession(session)) return session;
  return jsonOk({ contest: await getContestSettings() });
}

export async function PATCH(req: Request) {
  if (!isSupabaseConfigured()) {
    return jsonErr("Supabase not configured.", 503, "SUPABASE_NOT_CONFIGURED");
  }
  const session = await requireAdmin(req);
  if (!isSession(session)) return session;

  const body = (await req.json().catch(() => null)) as {
    active?: boolean;
    title?: string;
    headline?: string;
    body?: string;
    popupTitle?: string;
    popupBody?: string;
    prizeUsdt?: number;
    rules?: string;
  } | null;

  if (!body) return jsonErr("Invalid JSON body.");

  const patch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
    updated_by: session.sub,
  };

  if (body.active !== undefined) patch.contest_active = Boolean(body.active);
  if (body.title !== undefined) {
    const title = String(body.title || "").trim();
    if (!title) return jsonErr("Enter a contest label.");
    patch.contest_title = title.slice(0, 40);
  }
  if (body.headline !== undefined) {
    const headline = String(body.headline || "").trim();
    if (!headline) return jsonErr("Enter the contest headline.");
    patch.contest_headline = headline.slice(0, 140);
  }
  if (body.body !== undefined) {
    patch.contest_body = String(body.body || "").trim().slice(0, 180);
  }
  if (body.popupTitle !== undefined) {
    const popupTitle = String(body.popupTitle || "").trim();
    if (!popupTitle) return jsonErr("Enter the popup headline.");
    patch.contest_popup_title = popupTitle.slice(0, 140);
  }
  if (body.popupBody !== undefined) {
    patch.contest_popup_body = String(body.popupBody || "").trim().slice(0, 280);
  }
  if (body.prizeUsdt !== undefined) {
    const prize = Number(body.prizeUsdt);
    if (!Number.isFinite(prize) || prize < 0) {
      return jsonErr("Enter a valid contest prize.");
    }
    patch.contest_prize_usdt = prize;
  }
  if (body.rules !== undefined) {
    const rules = String(body.rules || "")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    if (rules.length === 0) return jsonErr("Add at least one contest rule.");
    patch.contest_rules = rules.join("\n").slice(0, 1200);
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
    console.error("[admin/contest]", error?.message);
    const missing = /contest_/i.test(error?.message || "");
    return jsonErr(
      missing
        ? "Contest columns missing. Run supabase/CONTEST.sql."
        : "Could not save contest.",
      500,
    );
  }

  await db.from("audits").insert({
    actor_id: session.sub,
    actor_role: session.role,
    action: "contest:update",
    meta: JSON.stringify(patch),
  });

  return jsonOk({
    contest: mapContestSettings(data as Record<string, unknown>),
  });
}
