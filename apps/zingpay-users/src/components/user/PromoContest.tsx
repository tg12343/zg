"use client";

import { Button } from "@/components/ui/Button";
import { apiGet } from "@/lib/api/client";
import {
  contestPopupKey,
  contestTimeLeft,
  formatContestRange,
  type ContestPayload,
} from "@/lib/contest";
import { formatUsdt } from "@/lib/format";
import { portalHref } from "@/lib/portals";
import { ArrowRight, Trophy, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

export function ContestBanner({ contest }: { contest: ContestPayload | null }) {
  const prize = contest?.prizeUsdt ?? 1000;
  const range = contest
    ? formatContestRange(contest.weekStart, contest.weekEnd)
    : "This week";
  const left = contest ? contestTimeLeft(contest.weekEnd) : "Live now";

  return (
    <Link
      href={portalHref("app", "/contest")}
      className="ios-press relative block overflow-hidden rounded-[16px] border border-accent/25 bg-accent-soft px-3.5 py-3.5"
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-navy text-accent">
          <Trophy size={18} />
        </span>
        <div className="min-w-0 flex-1 pr-1">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-accent">
            Weekly contest · {range}
          </p>
          <p className="mt-0.5 font-display text-[15px] font-semibold leading-snug tracking-tight text-ink">
            Highest USDT trade wins {formatUsdt(prize)} bonus
          </p>
          <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">
            Desk promo for this week. {left}.
          </p>
        </div>
        <ArrowRight size={16} className="mt-2 shrink-0 text-accent" />
      </div>
    </Link>
  );
}

export function ContestPopup({
  contest,
  onClose,
}: {
  contest: ContestPayload;
  onClose: () => void;
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  if (!mounted) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-navy/45 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="contest-popup-title"
    >
      <div className="relative max-h-[min(88dvh,36rem)] w-full max-w-md overflow-y-auto rounded-[20px] border border-line bg-bg-elevated shadow-[0_20px_60px_rgba(10,22,40,0.18)]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close contest message"
          className="ios-press absolute right-2 top-2 z-10 flex h-11 w-11 items-center justify-center rounded-full text-white/80 hover:bg-white/10"
        >
          <X size={18} />
        </button>
        <div className="bg-navy px-5 pb-5 pt-6 text-white">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-accent">
            This week’s promo
          </p>
          <h2
            id="contest-popup-title"
            className="mt-2 pr-8 font-display text-[1.35rem] font-semibold leading-tight tracking-tight sm:text-[1.45rem]"
          >
            Highest USDT trade. {formatUsdt(contest.prizeUsdt)} bonus.
          </h2>
          <p className="mt-2 text-[13px] leading-relaxed text-white/65">
            {formatContestRange(contest.weekStart, contest.weekEnd)} ·{" "}
            {contestTimeLeft(contest.weekEnd)}. Complete P2P sells this week.
            The desk names the winner after close.
          </p>
        </div>
        <div className="space-y-3 px-5 py-4">
          <div className="rounded-[12px] border border-line px-3 py-2.5">
            <p className="text-[10px] font-medium text-ink-faint">Prize</p>
            <p className="mt-1 font-display text-[1.15rem] font-semibold tabular-nums text-ink">
              {formatUsdt(contest.prizeUsdt)}
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Link
              href={portalHref("app", "/contest")}
              onClick={onClose}
              className="ios-press inline-flex min-h-11 flex-1 items-center justify-center rounded-full bg-navy px-4 text-[14px] font-semibold text-white"
            >
              See promo
            </Link>
            <Button variant="ghost" className="min-h-11 px-4" onClick={onClose}>
              Later
            </Button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export function useWeeklyContest() {
  const [contest, setContest] = useState<ContestPayload | null>(null);
  const [popupOpen, setPopupOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await apiGet<ContestPayload>("/api/user/contest");
      if (cancelled || !res.ok || !res.data.active) return;
      setContest(res.data);
      try {
        const key = contestPopupKey(res.data.weekId);
        if (!window.localStorage.getItem(key)) setPopupOpen(true);
      } catch {
        setPopupOpen(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  function dismissPopup() {
    setPopupOpen(false);
    if (!contest) return;
    try {
      window.localStorage.setItem(contestPopupKey(contest.weekId), "1");
    } catch {
      /* ignore quota / private mode */
    }
  }

  return { contest, popupOpen, dismissPopup };
}
