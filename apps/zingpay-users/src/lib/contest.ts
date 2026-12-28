export type ContestPayload = {
  active: boolean;
  title: string;
  headline: string;
  body: string;
  popupTitle: string;
  popupBody: string;
  prizeUsdt: number;
  weekId: string;
  weekStart: string;
  weekEnd: string;
  timezone: string;
  rules: string[];
};

export const CONTEST_FALLBACK: ContestPayload = {
  active: true,
  title: "Weekly contest",
  headline: "Highest USDT trade wins 1,000 USDT bonus",
  body: "Desk promo for this week.",
  popupTitle: "Highest USDT trade. 1,000 USDT bonus.",
  popupBody:
    "Complete P2P sells this week. The desk names the winner after close.",
  prizeUsdt: 1000,
  weekId: "",
  weekStart: "",
  weekEnd: "",
  timezone: "Asia/Kolkata",
  rules: [
    "The contest week runs Monday 00:00 to Sunday 23:59 India time.",
    "Completed P2P sells this week count toward the desk contest.",
    "The week’s highest USDT trader wins the posted bonus.",
    "The desk announces and credits the bonus after the week closes.",
  ],
};

export function contestPopupKey(weekId: string) {
  return `zingpay.contest.popup.${weekId}`;
}

export function formatContestRange(weekStart: string, weekEnd: string) {
  const start = new Date(weekStart);
  const last = new Date(new Date(weekEnd).getTime() - 1000);
  if (Number.isNaN(start.getTime()) || Number.isNaN(last.getTime())) {
    return "This week";
  }
  const opts: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Kolkata",
  };
  return `${start.toLocaleDateString("en-IN", opts)} – ${last.toLocaleDateString("en-IN", opts)}`;
}

export function contestTimeLeft(weekEnd: string) {
  const ms = new Date(weekEnd).getTime() - Date.now();
  if (ms <= 0) return "Closing now";
  const totalMin = Math.floor(ms / 60000);
  const days = Math.floor(totalMin / (60 * 24));
  const hours = Math.floor((totalMin % (60 * 24)) / 60);
  if (days > 0) return `${days}d ${hours}h left`;
  const mins = totalMin % 60;
  if (hours > 0) return `${hours}h ${mins}m left`;
  return `${mins}m left`;
}
