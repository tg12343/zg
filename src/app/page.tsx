"use client";

import { Button } from "@/components/ui/Button";
import { BRAND, DEMO_ACCOUNTS } from "@/lib/brand";
import { portalOrigin, roleHomeOrigin, wwwHref } from "@/lib/portals";
import { useAppStore } from "@/lib/store";
import { ArrowRight, ShieldCheck, Smartphone, Sparkles } from "lucide-react";

export default function LandingPage() {
  const session = useAppStore((s) => s.session);

  const openHref = session
    ? `${roleHomeOrigin(session.role)}/`
    : wwwHref("/auth");

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="atmosphere">
        <div className="orb orb-a" />
        <div className="orb orb-b" />
      </div>

      <div className="relative z-10 mx-auto flex min-h-screen max-w-lg flex-col px-5 pb-10 pt-[max(20px,env(safe-area-inset-top))]">
        <header className="glass-nav rise flex items-center justify-between rounded-full px-4 py-2.5">
          <div>
            <p className="font-display text-[15px] font-semibold">{BRAND.name}</p>
            <p className="text-[10px] uppercase tracking-[0.16em] text-ink-faint">
              {BRAND.protocol}
            </p>
          </div>
          <a
            href={openHref}
            className="rounded-full bg-ink px-3.5 py-2 text-[12px] font-semibold text-white"
          >
            {session ? "Open app" : "Login"}
          </a>
        </header>

        <section className="rise rise-d1 mt-10 flex flex-1 flex-col justify-center">
          <p className="inline-flex w-fit items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-[11px] font-semibold text-accent">
            <Sparkles size={12} /> Enterprise P2P settlement
          </p>
          <h1 className="font-display mt-4 text-[2.35rem] font-semibold leading-[1.05] tracking-tight text-ink">
            {BRAND.name}
          </h1>
          <p className="mt-3 max-w-sm text-[15px] leading-relaxed text-ink-soft">
            Deposit USDT, sell to INR, grow your team, and manage wallets —
            same experience on web and Android APK. Each portal runs on its own
            subdomain.
          </p>

          <div className="mt-8 flex flex-col gap-3">
            <Button
              className="h-12 w-full text-[14px]"
              onClick={() => {
                window.location.href = wwwHref("/auth");
              }}
            >
              Get started <ArrowRight size={16} />
            </Button>
            <Button
              variant="soft"
              className="h-12 w-full text-[14px]"
              onClick={() => {
                window.location.href = wwwHref("/auth?tab=register");
              }}
            >
              Create account
            </Button>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-3">
            <div className="glass-card rounded-2xl p-4">
              <ShieldCheck className="text-accent" size={20} />
              <p className="mt-2 text-[13px] font-semibold">Secure OTP auth</p>
              <p className="mt-1 text-[12px] text-ink-faint">WhatsApp verification ready</p>
            </div>
            <div className="glass-card rounded-2xl p-4">
              <Smartphone className="text-accent" size={20} />
              <p className="mt-2 text-[13px] font-semibold">APK same UI</p>
              <p className="mt-1 text-[12px] text-ink-faint">iOS-touch mobile web</p>
            </div>
          </div>
        </section>

        <footer className="rise rise-d3 mt-8 space-y-3 rounded-2xl border border-line bg-white/60 p-4 text-[11px] text-ink-faint">
          <div>
            <p className="font-semibold text-ink-soft">Portal hosts</p>
            <p className="mt-1 break-all">WWW {portalOrigin("www")}</p>
            <p className="break-all">App {portalOrigin("app")}</p>
            <p className="break-all">Admin {portalOrigin("admin")}</p>
            <p className="break-all">Super {portalOrigin("super")}</p>
          </div>
          <div>
            <p className="font-semibold text-ink-soft">Demo logins</p>
            <p className="mt-1">
              User {DEMO_ACCOUNTS.user.phone} / {DEMO_ACCOUNTS.user.password}
            </p>
            <p>
              Admin {DEMO_ACCOUNTS.admin.phone} / {DEMO_ACCOUNTS.admin.password}
            </p>
            <p>
              Super {DEMO_ACCOUNTS.superadmin.phone} /{" "}
              {DEMO_ACCOUNTS.superadmin.password}
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}
