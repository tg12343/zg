"use client";

import { Button } from "@/components/ui/Button";
import { BRAND } from "@/lib/brand";
import { portalHref, portalOrigin } from "@/lib/portals";
import { useAppStore } from "@/lib/store";
import {
  ArrowDownToLine,
  ArrowRight,
  ShieldCheck,
  Users,
  Wallet,
} from "lucide-react";
import { useSyncExternalStore } from "react";

const FEATURES = [
  {
    icon: ArrowDownToLine,
    title: "Deposit USDT",
    body: "TRC20 / BEP20 with TXID proof, minimums, and controlled approval.",
  },
  {
    icon: Wallet,
    title: "Sell to INR",
    body: "Sell approved USDT to your bank at the live platform rate.",
  },
  {
    icon: Users,
    title: "Invite & earn",
    body: "Share your code. Earn team commission on qualified deposits.",
  },
];

const METRICS = [
  { value: "USDT↔INR", label: "Settlement pair" },
  { value: "OTP", label: "Secure auth" },
  { value: "APK", label: "Same UI mobile" },
];

const STEPS = [
  "Open an account with email OTP — then set mobile and password.",
  "Deposit USDT on TRC20 or BEP20 and wait for confirmation.",
  "Sell to INR or invite your team for commission.",
];

function subscribeNoop() {
  return () => {};
}

const EMPTY_HOSTS = { www: "", app: "", agent: "", admin: "" };
let cachedHosts: typeof EMPTY_HOSTS | null = null;

function getClientHosts() {
  if (!cachedHosts) {
    cachedHosts = {
      www: portalOrigin("www"),
      app: portalOrigin("app"),
      agent: portalOrigin("agent"),
      admin: portalOrigin("admin"),
    };
  }
  return cachedHosts;
}

function getServerHosts() {
  return EMPTY_HOSTS;
}

export default function LandingPage() {
  const session = useAppStore((s) => s.session);
  const hosts = useSyncExternalStore(
    subscribeNoop,
    getClientHosts,
    getServerHosts,
  );
  const openHref = !session
    ? "/auth"
    : session.role === "superadmin"
      ? portalHref("admin", "/", { absolute: true })
      : session.role === "agent"
        ? portalHref("agent", "/", { absolute: true })
        : "/home";

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-bg">
      {/* ── Dark enterprise hero (Mercury-style authority) ── */}
      <section className="hero-dark relative text-white">
        <div className="relative z-10 mx-auto w-full max-w-6xl px-5 pb-16 pt-[max(16px,env(safe-area-inset-top))] md:px-8 lg:px-10 lg:pb-24">
          <header className="rise flex items-center justify-between py-3">
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/zingpay-z.svg"
                alt=""
                width={36}
                height={36}
                className="h-9 w-9"
              />
              <div>
                <p className="font-display text-[18px] font-semibold tracking-tight md:text-[20px]">
                  {BRAND.name}
                </p>
                <p className="text-[10px] uppercase tracking-[0.18em] text-white/45">
                  {BRAND.protocol}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <a
                href="/auth"
                className="hidden rounded-full border border-white/15 px-4 py-2 text-[13px] font-semibold text-white/80 transition hover:border-white/30 hover:text-white sm:inline"
              >
                Sign in
              </a>
              <a
                href={openHref}
                className="rounded-full bg-accent px-4 py-2.5 text-[13px] font-semibold text-navy shadow-[0_0_32px_-8px_rgba(0,180,160,0.7)]"
              >
                Get started
              </a>
            </div>
          </header>

          <div className="rise rise-d1 mt-12 grid items-center gap-12 md:mt-16 md:grid-cols-[1.1fr_0.9fr] md:gap-16 lg:mt-20">
            <div>
              <p className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-accent">
                Enterprise P2P settlement
              </p>
              <h1 className="font-display mt-5 text-[3rem] font-semibold leading-[0.98] tracking-tight sm:text-[3.75rem] md:text-[4.25rem]">
                {BRAND.name}
              </h1>
              <p className="mt-2 font-display text-[1.35rem] font-medium text-white/55 sm:text-[1.6rem]">
                {BRAND.tagline}
              </p>
              <p className="mt-5 max-w-lg text-[15px] leading-relaxed text-white/60 md:text-[16px]">
                Deposit USDT, settle to INR, invite your team, and run wallets
                from one official desk — desktop, mobile web, and Android APK.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Button
                  variant="secondary"
                  className="h-12 px-7 text-[14px] shadow-[0_0_40px_-10px_rgba(0,180,160,0.65)]"
                  onClick={() => {
                    window.location.assign("/auth?tab=register");
                  }}
                >
                  Create account <ArrowRight size={16} />
                </Button>
                <a
                  href="/auth"
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-white/15 px-6 text-[14px] font-semibold text-white transition hover:bg-white/5"
                >
                  Sign in
                </a>
              </div>
              <p className="mt-6 flex items-center gap-2 text-[12px] text-white/40">
                <ShieldCheck size={14} className="text-accent" />
                Email OTP · secure sessions · desk approval
              </p>
            </div>

            <div className="rise rise-d2 rounded-[18px] border border-white/10 bg-white/[0.04] p-5 shadow-[0_40px_80px_-40px_rgba(0,0,0,0.6)] backdrop-blur-md md:p-6">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/40">
                  Desk preview
                </p>
                <span className="rounded-full bg-accent/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-accent">
                  Live
                </span>
              </div>
              <p className="font-display mt-4 text-[2.75rem] font-semibold tabular-nums leading-none tracking-tight">
                0.00
                <span className="ml-2 align-middle rounded-full bg-accent/15 px-2.5 py-1 text-[12px] font-semibold text-accent">
                  USDT
                </span>
              </p>
              <div className="mt-5 grid grid-cols-3 gap-2">
                {["Deposit", "Sell", "Team"].map((label) => (
                  <div
                    key={label}
                    className="rounded-2xl border border-white/8 bg-white/[0.04] px-2 py-3 text-center text-[11px] font-semibold text-white/70"
                  >
                    {label}
                  </div>
                ))}
              </div>
              <ul className="mt-4 space-y-2">
                {[
                  ["USDT balance", "0.00"],
                  ["INR wallet", "₹0"],
                  ["Invite code", "ZP····"],
                ].map(([label, value]) => (
                  <li
                    key={label}
                    className="flex items-center justify-between rounded-xl border border-white/6 bg-navy-elevated/60 px-3 py-2.5 text-[13px]"
                  >
                    <span className="text-white/70">{label}</span>
                    <span className="font-semibold tabular-nums text-white/90">
                      {value}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="rise rise-d3 mt-14 grid grid-cols-3 gap-4 border-t border-white/10 pt-8 md:gap-8">
            {METRICS.map((m) => (
              <div key={m.label}>
                <p className="font-display text-[1.35rem] font-semibold tracking-tight text-white md:text-[1.5rem]">
                  {m.value}
                </p>
                <p className="mt-1 text-[12px] text-white/40">{m.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Light product canvas (Stripe-style) ── */}
      <div className="relative mx-auto w-full max-w-6xl px-5 py-16 md:px-8 md:py-24 lg:px-10">
        <section className="rise">
          <h2 className="font-display text-center text-[1.85rem] font-semibold tracking-tight md:text-[2.35rem]">
            Deposit. Sell. Invite.
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-center text-[15px] text-ink-soft">
            The same core desk as before — USDT in, INR out, team commission —
            with a clearer enterprise look.
          </p>
          <div className="mt-10 grid gap-4 sm:grid-cols-3">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="rounded-[18px] border border-line bg-bg-elevated p-5 transition hover:border-accent/25"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent-soft text-accent">
                    <Icon size={20} strokeWidth={2.2} />
                  </span>
                  <p className="font-display mt-4 text-[16px] font-semibold tracking-tight">
                    {f.title}
                  </p>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">
                    {f.body}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rise rise-d2 mt-20 grid gap-10 rounded-[18px] border border-line bg-bg-elevated p-7 md:mt-28 md:grid-cols-[0.9fr_1.1fr] md:p-10">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">
              How it works
            </p>
            <h2 className="font-display mt-2 text-[1.75rem] font-semibold tracking-tight md:text-[2rem]">
              From signup to settlement
            </h2>
            <p className="mt-3 text-[14px] leading-relaxed text-ink-soft">
              Three steps. No noise. Official rails for USDT and INR.
            </p>
          </div>
          <ol className="space-y-5">
            {STEPS.map((step, i) => (
              <li key={step} className="flex gap-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-navy text-[13px] font-semibold text-white">
                  {i + 1}
                </span>
                <span className="pt-1.5 text-[14px] leading-relaxed text-ink-soft">
                  {step}
                </span>
              </li>
            ))}
          </ol>
        </section>

        <section className="rise rise-d3 mt-20 overflow-hidden rounded-[18px] bg-navy px-7 py-12 text-center text-white md:mt-28 md:px-12 md:py-16">
          <h2 className="font-display text-[1.85rem] font-semibold tracking-tight md:text-[2.35rem]">
            Ready for the desk
          </h2>
          <p className="mx-auto mt-3 max-w-md text-[14px] text-white/55">
            Open {BRAND.name} after signup — home, deposit, sell, team, and
            profile.
          </p>
          <Button
            className="mt-8 h-12 bg-accent px-8 text-[14px] text-navy hover:bg-accent/90"
            onClick={() => {
              window.location.assign("/auth?tab=register");
            }}
          >
            Start with email OTP <ArrowRight size={16} />
          </Button>
        </section>

        <footer className="mt-16 flex flex-col gap-6 border-t border-line pt-8 text-[12px] text-ink-faint md:flex-row md:items-start md:justify-between">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/zingpay-z.svg"
              alt=""
              width={32}
              height={32}
              className="h-8 w-8"
            />
            <div>
              <p className="font-semibold text-ink">{BRAND.name}</p>
              <p className="mt-0.5">{BRAND.tagline}</p>
            </div>
          </div>
          {hosts.www ? (
            <div className="space-y-1 md:text-right">
              <p>WWW {hosts.www}</p>
              <p>App {hosts.app}</p>
              <p>Agent {hosts.agent}</p>
              <p>Admin {hosts.admin}</p>
            </div>
          ) : null}
        </footer>
      </div>
    </div>
  );
}
