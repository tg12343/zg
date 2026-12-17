import Link from "next/link";

export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center px-6 text-center">
      <p className="font-display text-2xl font-semibold tracking-tight text-ink">
        You’re offline
      </p>
      <p className="mt-2 max-w-sm text-[14px] leading-relaxed text-ink-soft">
        DoingPay cached this device on your last visit. Reconnect to sync
        balances and new orders — then it will feel instant again.
      </p>
      <Link
        href="/"
        className="ios-press mt-6 rounded-full bg-ink px-5 py-2.5 text-[13px] font-semibold text-white"
      >
        Try again
      </Link>
    </main>
  );
}
