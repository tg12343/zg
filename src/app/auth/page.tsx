"use client";

import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Input";
import { apiPost } from "@/lib/api/client";
import { BRAND } from "@/lib/brand";
import { roleHomeOrigin } from "@/lib/portals";
import { useAppStore } from "@/lib/store";
import type { Role, User } from "@/lib/types";
import { Eye, EyeOff, Lock, Mail, Phone, Shield } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

type AuthUser = {
  id: string;
  phone: string;
  name: string;
  email?: string;
  role: Role;
  inviteCode: string;
  balanceUsdt: number;
  balanceInr: number;
  needsSetup?: boolean;
};

function toStoreUser(u: AuthUser): User {
  return {
    id: u.id,
    phone: u.phone || "",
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
}

function AuthInner() {
  const params = useSearchParams();
  const initial = params.get("tab") === "register" ? "register" : "signin";
  const [tab, setTab] = useState<"signin" | "register" | "forgot">(initial);
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [invite] = useState(params.get("invite") ?? "");
  const [otp, setOtp] = useState("");
  const [otpTokenId, setOtpTokenId] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const hydrateSession = useAppStore((s) => s.hydrateSession);
  const upsertUser = useAppStore((s) => s.upsertUser);
  const localLogin = useAppStore((s) => s.login);

  useEffect(() => {
    if (params.get("tab") === "register") setTab("register");
  }, [params]);

  useEffect(() => {
    setOtp("");
    setOtpTokenId("");
    setOtpSent(false);
    setPassword("");
    setError("");
    setSuccess("");
  }, [tab]);

  const goAfterAuth = (
    role: string,
    session: { userId: string; phone: string; role: Role },
    needsSetup?: boolean,
  ) => {
    const origin = roleHomeOrigin(role);
    const payload = encodeURIComponent(
      JSON.stringify({
        userId: session.userId,
        phone: session.phone,
        role: session.role,
      }),
    );
    // On app.* host, public paths omit /app prefix (middleware rewrites)
    const path = needsSetup ? "/profile/setup" : "/";
    window.location.href = `${origin}${path}?x_session=${payload}`;
  };

  const applyAuthUser = (u: AuthUser) => {
    upsertUser(toStoreUser(u));
    const session = { userId: u.id, phone: u.phone || "", role: u.role };
    hydrateSession(session);
    return session;
  };

  const sendRegisterOtp = async () => {
    const em = email.trim().toLowerCase();
    if (!name.trim()) {
      setError("Enter your name.");
      return false;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
      setError("Enter a valid email.");
      return false;
    }
    setError("");
    setSuccess("");
    setLoading(true);
    try {
      const res = await apiPost<{
        sent: true;
        debugCode?: string;
        emailHint?: string;
        expiresInSec: number;
        tokenId?: string;
      }>("/api/auth/otp/send", { purpose: "register", email: em });
      if (!res.ok) {
        setError(res.error);
        return false;
      }
      setOtpSent(true);
      setOtpTokenId(res.data.tokenId || "");
      if (res.data.debugCode) {
        setOtp(res.data.debugCode);
        setSuccess(`Code: ${res.data.debugCode}`);
      } else {
        setSuccess(
          `Code sent to ${res.data.emailHint || "your email"}. Check inbox / spam.`,
        );
      }
      return true;
    } finally {
      setLoading(false);
    }
  };

  const sendForgotOtp = async () => {
    const p = phone.replace(/\D/g, "").slice(-10);
    const em = email.trim().toLowerCase();
    if (p.length !== 10) {
      setError("Enter your registered mobile.");
      return false;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
      setError("Enter your registered email.");
      return false;
    }
    setError("");
    setSuccess("");
    setLoading(true);
    try {
      const res = await apiPost<{
        sent: true;
        debugCode?: string;
        emailHint?: string;
        tokenId?: string;
      }>("/api/auth/otp/send", { purpose: "forgot", phone: p, email: em });
      if (!res.ok) {
        setError(res.error);
        return false;
      }
      setOtpSent(true);
      setOtpTokenId(res.data.tokenId || "");
      if (res.data.debugCode) {
        setOtp(res.data.debugCode);
        setSuccess(`Code: ${res.data.debugCode}`);
      } else {
        setSuccess(`Code sent to ${res.data.emailHint || "your email"}.`);
      }
      return true;
    } finally {
      setLoading(false);
    }
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);
    try {
      if (tab === "signin") {
        const api = await apiPost<AuthUser>("/api/auth/login", { phone, password });
        if (api.ok) {
          goAfterAuth(api.data.role, applyAuthUser(api.data), api.data.needsSetup);
          return;
        }
        if (api.code === "SUPABASE_NOT_CONFIGURED") {
          const res = localLogin(phone, password);
          if (!res.ok) {
            setError(res.message);
            return;
          }
          const session = useAppStore.getState().session;
          if (session) goAfterAuth(session.role, session);
          return;
        }
        setError(api.error);
        return;
      }

      if (tab === "register") {
        if (!otpSent) {
          await sendRegisterOtp();
          return;
        }
        if (otp.trim().length < 4) {
          setError("Enter the email code.");
          return;
        }
        if (!otpTokenId) {
          setError("Code session lost. Tap Resend code, then verify again.");
          return;
        }
        const api = await apiPost<AuthUser>("/api/auth/register", {
          name,
          email,
          otp,
          tokenId: otpTokenId,
          invite: invite || undefined,
        });
        if (!api.ok) {
          setError(api.error);
          return;
        }
        goAfterAuth("user", applyAuthUser(api.data), true);
        return;
      }

      // forgot
      if (!otpSent) {
        await sendForgotOtp();
        return;
      }
      if (otp.trim().length < 4) {
        setError("Enter the email code.");
        return;
      }
      if (password.length < 6) {
        setError("Password must be at least 6 characters.");
        return;
      }
      const api = await apiPost<{ reset: true }>("/api/auth/reset-password", {
        phone,
        password,
        otp,
        email,
        tokenId: otpTokenId || undefined,
      });
      if (!api.ok) {
        setError(api.error);
        return;
      }
      setSuccess("Password updated. Sign in.");
      setPassword("");
      setOtpSent(false);
      setTab("signin");
    } finally {
      setLoading(false);
    }
  };

  const subtitle =
    tab === "signin"
      ? "Mobile & password"
      : tab === "register"
        ? otpSent
          ? "Enter the code we emailed you"
          : "Just your name & email"
        : otpSent
          ? "Enter code & new password"
          : "Reset with email code";

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="atmosphere">
        <div className="orb orb-a" />
        <div className="orb orb-b" />
      </div>

      <div className="relative z-10 mx-auto flex min-h-screen max-w-md flex-col justify-center px-5 py-10">
        <Link href="/" className="mb-5 text-[13px] font-semibold text-ink-soft">
          ← Back
        </Link>

        <div className="glass-card rise mx-auto w-full rounded-[28px] p-6 sm:p-7">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-accent/20 to-accent/5 ring-1 ring-accent/20">
            <Shield className="text-accent" size={24} />
          </div>
          <h1 className="font-display mt-3 text-center text-2xl font-semibold tracking-tight">
            {BRAND.name}
          </h1>
          <p className="mt-1 text-center text-[13px] text-ink-faint">{subtitle}</p>

          {tab !== "forgot" ? (
            <div className="mt-5 grid grid-cols-2 gap-1 rounded-full bg-black/[0.04] p-1">
              <button
                type="button"
                onClick={() => setTab("signin")}
                className={`rounded-full py-2 text-[13px] font-semibold ${
                  tab === "signin" ? "bg-white text-ink shadow-sm" : "text-ink-soft"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => setTab("register")}
                className={`rounded-full py-2 text-[13px] font-semibold ${
                  tab === "register" ? "bg-white text-ink shadow-sm" : "text-ink-soft"
                }`}
              >
                Register
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setTab("signin")}
              className="mt-5 text-[13px] font-semibold text-accent"
            >
              ← Back to sign in
            </button>
          )}

          <form onSubmit={onSubmit} className="mt-5 space-y-3">
            {tab === "signin" ? (
              <>
                <Field label="Mobile">
                  <Input
                    left={<Phone size={16} className="text-accent" />}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="10-digit mobile"
                    inputMode="numeric"
                    required
                  />
                </Field>
                <Field label="Password">
                  <Input
                    left={<Lock size={16} className="text-accent" />}
                    type={showPass ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password"
                    required
                    right={
                      <button
                        type="button"
                        onClick={() => setShowPass((v) => !v)}
                        className="text-ink-faint"
                      >
                        {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    }
                  />
                </Field>
              </>
            ) : null}

            {tab === "register" && !otpSent ? (
              <>
                <Field label="Name">
                  <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    autoComplete="name"
                    required
                  />
                </Field>
                <Field label="Email">
                  <Input
                    left={<Mail size={16} className="text-accent" />}
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@email.com"
                    autoComplete="email"
                    required
                  />
                </Field>
              </>
            ) : null}

            {tab === "register" && otpSent ? (
              <>
                <p className="rounded-2xl bg-black/[0.03] px-3 py-2 text-[12px] text-ink-soft">
                  Sent to <span className="font-semibold text-ink">{email}</span>
                  {" · "}
                  <button
                    type="button"
                    className="font-semibold text-accent"
                    onClick={() => {
                      setOtpSent(false);
                      setOtp("");
                      setOtpTokenId("");
                      setSuccess("");
                    }}
                  >
                    Change
                  </button>
                </p>
                <Field label="Email code">
                  <Input
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="6-digit code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    required
                  />
                </Field>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void sendRegisterOtp()}
                  className="text-[12px] font-semibold text-accent"
                >
                  Resend code
                </button>
              </>
            ) : null}

            {tab === "forgot" && !otpSent ? (
              <>
                <Field label="Mobile">
                  <Input
                    left={<Phone size={16} className="text-accent" />}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Registered mobile"
                    inputMode="numeric"
                    required
                  />
                </Field>
                <Field label="Email">
                  <Input
                    left={<Mail size={16} className="text-accent" />}
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Registered email"
                    required
                  />
                </Field>
              </>
            ) : null}

            {tab === "forgot" && otpSent ? (
              <>
                <Field label="Email code">
                  <Input
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="6-digit code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    required
                  />
                </Field>
                <Field label="New password">
                  <Input
                    left={<Lock size={16} className="text-accent" />}
                    type={showPass ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 6 characters"
                    required
                    minLength={6}
                    right={
                      <button
                        type="button"
                        onClick={() => setShowPass((v) => !v)}
                        className="text-ink-faint"
                      >
                        {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    }
                  />
                </Field>
              </>
            ) : null}

            {error ? <p className="text-[13px] font-medium text-danger">{error}</p> : null}
            {success ? <p className="text-[13px] font-medium text-success">{success}</p> : null}

            <Button type="submit" className="h-12 w-full text-[14px]" disabled={loading}>
              {loading
                ? "Please wait…"
                : tab === "signin"
                  ? "Sign in →"
                  : tab === "register"
                    ? otpSent
                      ? "Verify & continue →"
                      : "Send code →"
                    : otpSent
                      ? "Update password →"
                      : "Send code →"}
            </Button>
          </form>

          {tab !== "forgot" ? (
            <div className="mt-4 flex items-center justify-between text-[12px] font-semibold text-accent">
              <button type="button" onClick={() => setTab("forgot")}>
                Forgot password?
              </button>
              <button
                type="button"
                onClick={() => setTab(tab === "register" ? "signin" : "register")}
              >
                {tab === "register" ? "Have an account? Sign in" : "Create account"}
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default function AuthPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center">Loading…</div>}>
      <AuthInner />
    </Suspense>
  );
}
