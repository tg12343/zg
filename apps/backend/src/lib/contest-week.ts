import "server-only";

const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;

export const CONTEST_PRIZE_USDT = 1000;

export type ContestWeek = {
  weekId: string;
  start: Date;
  end: Date;
};

/** Monday 00:00 IST → next Monday 00:00 IST. */
export function contestWeek(now = new Date()): ContestWeek {
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  const weekday = ist.getUTCDay();
  const daysFromMonday = weekday === 0 ? 6 : weekday - 1;
  const startIstUtc = Date.UTC(
    ist.getUTCFullYear(),
    ist.getUTCMonth(),
    ist.getUTCDate() - daysFromMonday,
  );
  const start = new Date(startIstUtc - IST_OFFSET_MS);
  const end = new Date(start.getTime() + 7 * 24 * 60 * 60 * 1000);
  return {
    weekId: start.toISOString().slice(0, 10),
    start,
    end,
  };
}
