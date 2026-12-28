"use client";

import { RequireAuth } from "@/components/auth/RequireAuth";
import { UserShell } from "@/components/user/UserShell";
import { apiGet } from "@/lib/api/client";
import {
  CONTEST_FALLBACK,
  contestTimeLeft,
  formatContestRange,
  type ContestPayload,
} from "@/lib/contest";
import { formatUsdt } from "@/lib/format";
import { portalHref } from "@/lib/portals";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

export default function ContestPage() {
  return (
    <RequireAuth roles={["user"]}>
      <ContestInner />
    </RequireAuth>
  );
}

function ContestInner() {
  const [contest, setContest] = useState<ContestPayload | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await apiGet<ContestPayload>("/api/user/contest");
    if (!res.ok) {
      setError(res.error || "Could not load this week’s contest.");
      setContest(null);
    } else {
      setContest(res.data);
      setError("");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const copy = contest || CONTEST_FALLBACK;
  const rules = contest?.rules?.length ? contest.rules : CONTEST_FALLBACK.rules;

  return (
    <UserShell title="Weekly contest">
      <div className="space-y-3.5">
        <section className="relative overflow-hidden rounded-[18px] bg-navy px-4 py-5 text-white">
          <div
            className="pointer-events-none absolute -right-8 -top-10 h-36 w-36 rounded-full bg-accent/25 blur-2xl"
            aria-hidden
          />
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-accent">
            {loading && !contest ? "Weekly contest" : copy.title}
          </p>
          <h1 className="mt-2 font-display text-[1.35rem] font-semibold leading-tight tracking-tight sm:text-[1.4rem]">
            {loading && !contest
              ? "Loading this week’s contest…"
              : contest?.headline ||
                `Highest trade wins ${formatUsdt(copy.prizeUsdt)}`}
          </h1>
          <p className="mt-2 text-[13px] leading-relaxed text-white/65">
            {contest?.weekStart
              ? `${formatContestRange(contest.weekStart, contest.weekEnd)} · ${contestTimeLeft(contest.weekEnd)}`
              : loading
                ? "Loading this week’s window…"
                : "This week’s window"}
          </p>
        </section>

        {error ? (
          <div className="rounded-xl bg-danger-soft px-3 py-2">
            <p className="text-[12px] font-medium text-danger">{error}</p>
            <button
              type="button"
              onClick={() => void load()}
              className="mt-2 inline-flex min-h-11 items-center text-[12px] font-semibold text-accent"
            >
              Try again
            </button>
          </div>
        ) : null}

        {loading && !contest ? (
          <p className="rounded-[14px] border border-line bg-bg-elevated px-4 py-3.5 text-[13px] text-ink-soft">
            Loading rules…
          </p>
        ) : contest && !contest.active ? (
          <p className="rounded-[14px] border border-line bg-bg-elevated px-4 py-3.5 text-[13px] text-ink-soft">
            This week’s contest is paused. Check back after the desk posts the
            next promo.
          </p>
        ) : (
          <section className="rounded-[14px] border border-line bg-bg-elevated px-4 py-3.5">
            <p className="text-[13px] font-semibold text-ink">How it works</p>
            <ol className="mt-2 space-y-2.5">
              {rules.map((rule, i) => (
                <li
                  key={`${i}-${rule}`}
                  className="flex gap-2.5 text-[13px] leading-relaxed text-ink-soft"
                >
                  <span className="font-semibold tabular-nums text-ink">
                    {i + 1}.
                  </span>
                  <span>{rule}</span>
                </li>
              ))}
            </ol>
          </section>
        )}

        <Link
          href={portalHref("app", "/sell")}
          className="ios-press inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-accent px-5 text-[14px] font-semibold text-navy"
        >
          Sell USDT this week <ArrowRight size={15} />
        </Link>
      </div>
    </UserShell>
  );
}
