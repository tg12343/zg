import { jsonErr, jsonOk } from "@/lib/api/http";
import { getSessionFromRequest } from "@/lib/auth/session";
import { CONTEST_PRIZE_USDT, contestWeek } from "@/lib/contest-week";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export async function GET(req: Request) {
  if (!isSupabaseConfigured()) {
    return jsonErr("Supabase not configured.", 503, "SUPABASE_NOT_CONFIGURED");
  }
  const session = await getSessionFromRequest(req);
  if (!session) return jsonErr("Not authenticated.", 401);
  if (session.role !== "user") return jsonErr("Forbidden.", 403);

  const week = contestWeek();

  return jsonOk({
    active: true,
    title: "Weekly USDT contest",
    prizeUsdt: CONTEST_PRIZE_USDT,
    weekId: week.weekId,
    weekStart: week.start.toISOString(),
    weekEnd: week.end.toISOString(),
    timezone: "Asia/Kolkata",
    rules: [
      "The contest week runs Monday 00:00 to Sunday 23:59 India time.",
      "Completed P2P sells this week count toward the desk contest.",
      "The week’s highest USDT trader wins a 1,000 USDT bonus.",
      "The desk announces and credits the bonus after the week closes.",
    ],
  });
}
