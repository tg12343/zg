"use client";

import { portalHref } from "@/lib/portals";
import Link from "next/link";

export default function AppError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center px-6 text-center">
      <p className="font-display text-2xl font-semibold tracking-tight text-ink">
        This page couldn’t load
      </p>
      <p className="mt-2 max-w-sm text-[14px] leading-relaxed text-ink-soft">
        Reload to try again, or go back to home.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => reset()}
          className="ios-press rounded-full bg-ink px-5 py-2.5 text-[13px] font-semibold text-white"
        >
          Reload
        </button>
        <Link
          href={portalHref("app", "/home")}
          className="ios-press rounded-full border border-line bg-bg-elevated px-5 py-2.5 text-[13px] font-semibold text-ink"
        >
          Back
        </Link>
      </div>
    </main>
  );
}
