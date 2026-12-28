import "server-only";

import { CONTEST_PRIZE_USDT, contestWeek } from "@/lib/contest-week";
import { getAdminDb } from "@/lib/supabase/admin";

export type ContestSettingsDto = {
  active: boolean;
  title: string;
  headline: string;
  body: string;
  popupTitle: string;
  popupBody: string;
  prizeUsdt: number;
  rules: string[];
  weekId: string;
  weekStart: string;
  weekEnd: string;
  timezone: string;
};

const DEFAULT_RULES = [
  "The contest week runs Monday 00:00 to Sunday 23:59 India time.",
  "Completed P2P sells this week count toward the desk contest.",
  "The week’s highest USDT trader wins the posted bonus.",
  "The desk announces and credits the bonus after the week closes.",
];

export const CONTEST_DEFAULTS = {
  active: true,
  title: "Weekly contest",
  headline: "Highest USDT trade wins 1,000 USDT bonus",
  body: "Desk promo for this week.",
  popupTitle: "Highest USDT trade. 1,000 USDT bonus.",
  popupBody:
    "Complete P2P sells this week. The desk names the winner after close.",
  prizeUsdt: CONTEST_PRIZE_USDT,
  rules: DEFAULT_RULES,
};

function splitRules(raw: unknown) {
  const lines = String(raw || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  return lines.length > 0 ? lines : [...DEFAULT_RULES];
}

export function mapContestSettings(
  row: Record<string, unknown> | null | undefined,
): ContestSettingsDto {
  const week = contestWeek();
  const prize = Number(row?.contest_prize_usdt ?? CONTEST_DEFAULTS.prizeUsdt);
  return {
    active: row?.contest_active === false ? false : true,
    title:
      String(row?.contest_title || CONTEST_DEFAULTS.title).trim() ||
      CONTEST_DEFAULTS.title,
    headline:
      String(row?.contest_headline || CONTEST_DEFAULTS.headline).trim() ||
      CONTEST_DEFAULTS.headline,
    body:
      String(row?.contest_body || CONTEST_DEFAULTS.body).trim() ||
      CONTEST_DEFAULTS.body,
    popupTitle:
      String(row?.contest_popup_title || CONTEST_DEFAULTS.popupTitle).trim() ||
      CONTEST_DEFAULTS.popupTitle,
    popupBody:
      String(row?.contest_popup_body || CONTEST_DEFAULTS.popupBody).trim() ||
      CONTEST_DEFAULTS.popupBody,
    prizeUsdt:
      Number.isFinite(prize) && prize >= 0 ? prize : CONTEST_DEFAULTS.prizeUsdt,
    rules: splitRules(row?.contest_rules),
    weekId: week.weekId,
    weekStart: week.start.toISOString(),
    weekEnd: week.end.toISOString(),
    timezone: "Asia/Kolkata",
  };
}

export async function getContestSettings(): Promise<ContestSettingsDto> {
  const db = getAdminDb();
  const { data, error } = await db
    .from("platform_settings")
    .select("*")
    .eq("id", 1)
    .maybeSingle();
  if (error) {
    console.error("[contest_settings]", error.message);
    return mapContestSettings(null);
  }
  return mapContestSettings(data as Record<string, unknown> | null);
}
