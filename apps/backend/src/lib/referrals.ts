import "server-only";

import { randomBytes } from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getPlatformSettings } from "@/lib/platform-settings";

export function normalizeInvite(raw: string) {
  return raw.trim().toUpperCase();
}

export function newUserInviteCode() {
  return `ZP${randomBytes(4).toString("hex").toUpperCase()}`;
}

export async function allocateUserInviteCode(db: SupabaseClient) {
  for (let i = 0; i < 8; i += 1) {
    const code = newUserInviteCode();
    const { data } = await db
      .from("users")
      .select("id")
      .ilike("invite_code", code)
      .maybeSingle();
    if (!data) return code;
  }
  return `ZP${randomBytes(6).toString("hex").toUpperCase()}`;
}

export async function findUserReferrer(db: SupabaseClient, invite: string) {
  const code = normalizeInvite(invite);
  if (!code) return { ok: true as const, referrer: null };
  if (code.startsWith("AG")) {
    return {
      ok: false as const,
      error: "Use a member invite code. Agent codes are not accepted.",
    };
  }

  const { data: agent } = await db
    .from("agents")
    .select("id")
    .ilike("invite_code", code)
    .maybeSingle();
  if (agent) {
    return {
      ok: false as const,
      error: "Use a member invite code. Agent codes are not accepted.",
    };
  }

  const { data: referrer } = await db
    .from("users")
    .select("id, invite_code, agent_id, status, role")
    .ilike("invite_code", code)
    .maybeSingle();

  if (!referrer || referrer.role !== "user") {
    return { ok: false as const, error: "Invite code not found." };
  }
  if (referrer.status === "locked") {
    return { ok: false as const, error: "That invite code is not active." };
  }

  return {
    ok: true as const,
    referrer: {
      id: String(referrer.id),
      inviteCode: String(referrer.invite_code || code),
      agentId: referrer.agent_id ? String(referrer.agent_id) : null,
    },
  };
}

export async function creditReferralCommission(
  db: SupabaseClient,
  opts: {
    depositId: string;
    refereeId: string;
    depositUsdt: number;
  },
) {
  const amount = Number(opts.depositUsdt);
  if (!Number.isFinite(amount) || amount <= 0) return;

  const { data: referee } = await db
    .from("users")
    .select("id, referred_by")
    .eq("id", opts.refereeId)
    .maybeSingle();
  const referredBy = normalizeInvite(String(referee?.referred_by || ""));
  if (!referredBy) return;

  const { data: referrer } = await db
    .from("users")
    .select("id, balance_usdt, status, role")
    .ilike("invite_code", referredBy)
    .maybeSingle();
  if (!referrer || referrer.role !== "user") return;
  if (referrer.id === opts.refereeId) return;
  if (referrer.status === "locked") return;

  const settings = await getPlatformSettings();
  const pct = Number(settings.teamCommissionPercent);
  if (!Number.isFinite(pct) || pct <= 0) return;

  const commission = +((amount * pct) / 100).toFixed(6);
  if (commission <= 0) return;

  const { error: insertErr } = await db.from("referral_earnings").insert({
    referrer_id: referrer.id,
    referee_id: opts.refereeId,
    deposit_id: opts.depositId,
    deposit_usdt: amount,
    commission_percent: pct,
    commission_usdt: commission,
  });

  if (insertErr) {
    if (insertErr.code === "23505") return;
    console.error("[referral credit insert]", insertErr.message);
    return;
  }

  const nextBalance = Number(referrer.balance_usdt || 0) + commission;
  const { error: balErr } = await db
    .from("users")
    .update({
      balance_usdt: nextBalance,
      updated_at: new Date().toISOString(),
    })
    .eq("id", referrer.id);

  if (balErr) {
    console.error("[referral credit balance]", balErr.message);
    await db.from("referral_earnings").delete().eq("deposit_id", opts.depositId);
  }
}

export async function referralSummary(
  db: SupabaseClient,
  inviteCode: string,
  referrerId: string,
) {
  const invite = normalizeInvite(inviteCode);
  const { data: team } = invite
    ? await db
        .from("users")
        .select("id, name, phone, created_at")
        .eq("role", "user")
        .ilike("referred_by", invite)
        .order("created_at", { ascending: false })
        .limit(500)
    : { data: [] as { id: string; name: string; phone: string; created_at: string }[] };

  const members = (team || []).map((row) => ({
    id: String(row.id),
    name: String(row.name || "Member"),
    phone: String(row.phone || ""),
    createdAt: String(row.created_at || ""),
  }));
  const teamIds = members.map((m) => m.id);

  let depositedUsdt = 0;
  if (teamIds.length > 0) {
    const { data: teamDeps } = await db
      .from("deposits")
      .select("amount_usdt, status")
      .in("user_id", teamIds)
      .in("status", ["approved", "completed"]);
    depositedUsdt = (teamDeps || []).reduce(
      (sum, d) => sum + Number(d.amount_usdt || 0),
      0,
    );
  }

  const { data: earnings, error: earnErr } = await db
    .from("referral_earnings")
    .select("commission_usdt")
    .eq("referrer_id", referrerId);
  if (earnErr) {
    console.error("[referral earnings]", earnErr.message);
  }
  const earnedUsdt = (earnings || []).reduce(
    (sum, row) => sum + Number(row.commission_usdt || 0),
    0,
  );

  const settings = await getPlatformSettings();
  return {
    members: members.length,
    memberList: members,
    depositedUsdt: +depositedUsdt.toFixed(6),
    earnedUsdt: +earnedUsdt.toFixed(6),
    commissionPercent: settings.teamCommissionPercent,
  };
}
