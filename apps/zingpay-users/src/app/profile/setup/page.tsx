"use client";

import { RequireAuth } from "@/components/auth/RequireAuth";
import { UserShell } from "@/components/user/UserShell";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Input";
import { apiGet, apiPost } from "@/lib/api/client";
import {
  readClientSessionToken,
  stashClientSessionToken,
} from "@/lib/auth/client-token";
import { BRAND } from "@/lib/brand";
import { useAppStore } from "@/lib/store";
import type { Role, User } from "@/lib/types";
import { Eye, EyeOff, Lock, Mail, Phone, Shield } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type SetupUser = {
  id: string;
  phone: string;
  name: string;
  email?: string;
  role: Role;
  inviteCode: string;
  balanceUsdt: number;
  balanceInr: number;
};

export default function ProfileSetupPage() {
  return (
    <RequireAuth roles={["user", "agent", "superadmin"]} allowIncomplete>
      <SetupInner />
    </RequireAuth>
  );
}

function SetupInner() {
  const router = useRouter();
  const upsertUser = useAppStore((s) => s.upsertUser);
  const hydrateSession = useAppStore((s) => s.hydrateSession);
  const storeUser = useAppStore(
    (s) => s.users.find((u) => u.id === s.session?.userId) ?? null,
  );

  const [email, setEmail] = useState(storeUser?.email || "");
  const [displayName, setDisplayName] = useState(storeUser?.name || "");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const ensureCookie = async () => {
      // Prefer stash; also pull JWT from x_session if bridge hasn't run yet
      let token = readClientSessionToken();
      if (!token) {
        try {
          const raw = new URL(window.location.href).searchParams.get("x_session");
          if (raw) {
            const parsed = JSON.parse(decodeURIComponent(raw)) as {
              token?: string;
            };
            if (parsed?.token) {
              stashClientSessionToken(parsed.token);
              token = parsed.token;
            }
          }
        } catch {
          /* ignore */
        }
      }
      if (!token) return;
      await apiPost("/api/auth/session/sync", { token });
    };

    const boot = async () => {
      // Wait briefly for SessionBridge to stash + sync JWT onto app.*
      await ensureCookie();
      for (let i = 0; i < 15; i++) {
        if (cancelled) return;
        const me = await apiGet<{
          email?: string;
          name?: string;
          needsSetup?: boolean;
        }>("/api/auth/me");
        if (me.ok) {
          if (me.data.email) setEmail(me.data.email);
          if (me.data.name) setDisplayName(me.data.name);
          if (me.data.needsSetup === false) {
            router.replace("/profile");
            return;
          }
          setReady(true);
          return;
        }
        await ensureCookie();
        await new Promise((r) => setTimeout(r, 180));
      }
      if (!cancelled) {
        setError("Session missing. Please register or sign in again.");
        setReady(true);
      }
    };

    const onReady = () => {
      void boot();
    };
    window.addEventListener("zingpay:session-ready", onReady);
    void boot();
    return () => {
      cancelled = true;
      window.removeEventListener("zingpay:session-ready", onReady);
    };
  }, [router]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const p = phone.replace(/\D/g, "").slice(-10);
    if (p.length !== 10 || !/^[6-9]/.test(p)) {
      setError("Enter a valid 10-digit Indian mobile.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    setLoading(true);
    try {
      // Re-sync cookie right before write (Bearer header also sent by api client)
      const token = readClientSessionToken();
      if (token) await apiPost("/api/auth/session/sync", { token });

      const api = await apiPost<SetupUser & { sessionToken?: string }>(
        "/api/auth/profile/setup",
        { phone: p, password },
      );
      if (!api.ok) {
        setError(api.error);
        return;
      }
      stashClientSessionToken(api.data.sessionToken);
      const u = api.data;
      const next: User = {
        id: u.id,
        phone: u.phone,
        password: "",
        name: u.name,
        email: u.email,
        role: u.role,
        inviteCode: u.inviteCode,
        balanceUsdt: u.balanceUsdt,
        balanceInr: u.balanceInr,
        status: "active",
        createdAt: new Date().toISOString(),
      };
      upsertUser(next);
      hydrateSession({ userId: u.id, phone: u.phone, role: u.role });
      router.replace("/home");
    } finally {
      setLoading(false);
    }
  };

  return (
    <UserShell title={BRAND.name} hideTabbar wide>
      <div className="mx-auto flex min-h-[70vh] w-full max-w-md flex-col justify-center py-4 md:max-w-lg md:py-10">
        <div className="mb-6 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-accent/25 to-accent/5 shadow-[0_12px_40px_-16px_rgba(13,122,95,0.55)] ring-1 ring-accent/20">
            <Shield className="text-accent" size={28} />
          </div>
          <h1 className="font-display mt-4 text-2xl font-semibold tracking-tight md:text-[1.75rem]">
            One last step
          </h1>
          <p className="mt-1.5 text-[14px] text-ink-soft">
            Set mobile & password to sign in next time
          </p>
        </div>

        <div className="glass-card rounded-[18px] p-5 shadow-[0_20px_50px_-28px_rgba(10,10,10,0.35)] sm:p-7">
          {!ready ? (
            <p className="py-6 text-center text-[13px] text-ink-soft">
              Signing you in…
            </p>
          ) : null}

          {ready && (email || displayName) ? (
            <div className="mb-4 rounded-2xl bg-black/[0.03] px-3.5 py-3 text-[13px] text-ink-soft">
              {displayName ? (
                <p className="font-semibold text-ink">{displayName}</p>
              ) : null}
              {email ? (
                <p className="mt-0.5 flex items-center gap-1.5">
                  <Mail size={14} className="text-accent" />
                  {email}
                </p>
              ) : null}
            </div>
          ) : null}

          <form
            onSubmit={onSubmit}
            className={`space-y-3.5 ${ready ? "" : "pointer-events-none opacity-40"}`}
          >
            <Field label="Mobile">
              <Input
                left={<Phone size={16} className="text-accent" />}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="10-digit mobile"
                inputMode="numeric"
                autoComplete="tel"
                required
              />
              <span className="mt-1 block text-[11px] text-ink-faint">+91 India</span>
            </Field>
            <Field label="Password">
              <Input
                left={<Lock size={16} className="text-accent" />}
                type={showPass ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 6 characters"
                autoComplete="new-password"
                required
                minLength={6}
                right={
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    className="text-ink-faint"
                    aria-label={showPass ? "Hide password" : "Show password"}
                  >
                    {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                }
              />
            </Field>
            {error ? (
              <p className="text-[13px] font-medium text-danger">{error}</p>
            ) : null}
            <Button type="submit" className="h-12 w-full text-[14px]" disabled={loading}>
              {loading ? "Saving…" : "Save & continue →"}
            </Button>
          </form>
        </div>
      </div>
    </UserShell>
  );
}
