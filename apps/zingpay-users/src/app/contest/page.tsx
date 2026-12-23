"use client";

import { RequireAuth } from "@/components/auth/RequireAuth";
import { UserShell } from "@/components/user/UserShell";
import { apiGet } from "@/lib/api/client";
import {
  contestTimeLeft,
  formatContestRange,
  type ContestPayload,
} from "@/lib/contest";
import { formatUsdt } from "@/lib/format";
import { portalHref } from "@/lib/portals";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

export default function ContestPage() {
  return (
    <RequireAuth roles={["user", "agent", "superadmin"]}>
      <ContestInner />
    </RequireAuth>
  );
}

function ContestInner() {
  const [contest, setContest] = useState<ContestPayload | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await apiGet<ContestPayload>("/api/user/contest");
      if (cancelled) return;
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setContest(res.data);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <UserShell title="Weekly contest">
      <div className="space-y-3.5">
        <section className="relative overflow-hidden rounded-[18px] bg-navy px-4 py-5 text-white">
          <div
            className="pointer-events-none absolute -right-8 -top-10 h-36 w-36 rounded-full bg-accent/25 blur-2xl"
            aria-hidden
          />
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-accent">
            Weekly USDT contest
          </p>
          <h1 className="mt-2 font-display text-[1.35rem] font-semibold leading-tight tracking-tight sm:text-[1.4rem]">
            Highest trade wins {formatUsdt(contest?.prizeUsdt ?? 1000)}
          </h1>
          <p className="mt-2 text-[13px] leading-relaxed text-white/65">
            {contest
              ? `${formatContestRange(contest.weekStart, contest.weekEnd)} · ${contestTimeLeft(contest.weekEnd)}`
              : "Loading this week’s window…"}
          </p>
        </section>

        {error ? (
          <p className="rounded-xl bg-danger-soft px-3 py-2 text-[12px] font-medium text-danger">
            {error}
          </p>
        ) : null}

        <section className="rounded-[14px] border border-line bg-bg-elevated px-4 py-3.5">
          <p className="text-[13px] font-semibold text-ink">How it works</p>
          <ol className="mt-2 space-y-2.5">
            {(
              contest?.rules || [
                "The contest week runs Monday 00:00 to Sunday 23:59 India time.",
                "Completed P2P sells this week count toward the desk contest.",
                "The week’s highest USDT trader wins a 1,000 USDT bonus.",
                "The desk announces and credits the bonus after the week closes.",
              ]
            ).map((rule, i) => (
              <li
                key={rule}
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
