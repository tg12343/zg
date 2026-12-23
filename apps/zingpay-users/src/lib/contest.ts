export type ContestPayload = {
  active: boolean;
  title: string;
  prizeUsdt: number;
  weekId: string;
  weekStart: string;
  weekEnd: string;
  timezone: string;
  rules: string[];
};

export function contestPopupKey(weekId: string) {
  return `zingpay.contest.popup.${weekId}`;
}

export function formatContestRange(weekStart: string, weekEnd: string) {
  const start = new Date(weekStart);
  const last = new Date(new Date(weekEnd).getTime() - 1000);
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
