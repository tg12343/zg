"use client";

import { apiPost } from "@/lib/api/client";
import {
  clearClientSessionToken,
  stashClientSessionToken,
} from "@/lib/auth/client-token";
import {
  clearDurableSession,
  readDurableSession,
  readStoredSessionToken,
  saveDurableSession,
} from "@/lib/auth/durable-session";
import { BRAND } from "@/lib/brand";
import {
  portalsUseSubdomains,
  portalOrigin,
  roleHomeOrigin,
  roleHomePath,
} from "@/lib/portals";
import { useAppStore } from "@/lib/store";
import type { Role, User } from "@/lib/types";
import { Eye, EyeOff } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type FormEvent } from "react";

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
  sessionToken?: string;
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

function AuthInput({
  type = "text",
  value,
  onChange,
  placeholder,
  required,
  autoComplete,
  inputMode,
  minLength,
  right,
}: {
  type?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  required?: boolean;
  autoComplete?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  minLength?: number;
  right?: React.ReactNode;
}) {
  return (
    <div
      data-no-focus-ring
      className="relative flex min-h-11 items-center rounded-xl border border-line bg-bg transition focus-within:border-accent/50"
    >
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        required={required}
        autoComplete={autoComplete}
        inputMode={inputMode}
        minLength={minLength}
        className="min-h-11 w-full rounded-xl bg-transparent px-3 text-[13px] text-ink outline-none placeholder:text-ink-faint"
      />
      {right ? (
        <div className="absolute inset-y-0 right-2 flex items-center">
          {right}
        </div>
      ) : null}
    </div>
  );
}

function AuthInner() {
  const params = useSearchParams();
  const [tab, setTab] = useState<"signin" | "register" | "forgot">("signin");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [invite, setInvite] = useState("");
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
    const code = (params.get("invite") ?? "").trim().toUpperCase();
    if (code) setInvite(code);
  }, [params]);

  useEffect(() => {
    const durable = readDurableSession();
    if (!durable || durable.role !== "user") return;
    if (params.get("tab") === "register" || params.get("invite")) return;
    goAfterAuth(durable.role, durable, {
      sessionToken: readStoredSessionToken() || undefined,
    });
    // Hop an existing member session onto the app origin.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const switchTab = (next: "signin" | "register" | "forgot") => {
    setTab(next);
    setOtp("");
    setOtpTokenId("");
    setOtpSent(false);
    setPassword("");
    setError("");
    setSuccess("");
  };

  const goAfterAuth = (
    role: string,
    session: { userId: string; phone: string; role: Role },
    opts?: { needsSetup?: boolean; sessionToken?: string },
  ) => {
    clearDurableSession();
    clearClientSessionToken();
    stashClientSessionToken(opts?.sessionToken);
    saveDurableSession(session, opts?.sessionToken);
    hydrateSession(session);
    useAppStore.getState().setAuthReady(true);

    const path = opts?.needsSetup
      ? "/profile/setup"
      : roleHomePath(role);

    // Split ports/subdomains: hop to role origin with JWT in query.
    // Stay relative when already on the correct host (avoids localhost fallbacks).
    if (portalsUseSubdomains()) {
      const origin = roleHomeOrigin(role);
      const here =
        typeof window !== "undefined"
          ? window.location.origin.replace(/\/$/, "")
          : "";
      if (here && here === origin) {
        window.location.href = path;
        return;
      }
      const payload = encodeURIComponent(
        JSON.stringify({
          userId: session.userId,
          phone: session.phone,
          role: session.role,
          token: opts?.sessionToken || undefined,
        }),
      );
      window.location.href = `${origin}${path}?x_session=${payload}`;
      return;
    }

    window.location.href = path;
  };

  const applyAuthUser = (u: AuthUser) => {
    upsertUser(toStoreUser(u));
    const session = { userId: u.id, phone: u.phone || "", role: u.role };
    hydrateSession(session);
    saveDurableSession(session, u.sessionToken);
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
        tokenId?: string;
        emailHint?: string;
      }>("/api/auth/otp/send", {
        purpose: "register",
        email: em,
        channel: "email",
      });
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

  const sendForgotOtp = async () => {
    setError("");
    setSuccess("");
    setLoading(true);
    try {
      const res = await apiPost<{
        sent: true;
        debugCode?: string;
        tokenId?: string;
      }>("/api/auth/otp/send", {
        purpose: "reset",
        phone,
        email: email.trim().toLowerCase(),
        channel: "email",
      });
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
        setSuccess("Code sent to your email.");
      }
      return true;
    } finally {
      setLoading(false);
    }
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);
    try {
      if (tab === "signin") {
        const api = await apiPost<AuthUser>("/api/auth/login", {
          phone,
          password,
        });
        if (api.ok) {
          goAfterAuth(api.data.role, applyAuthUser(api.data), {
            needsSetup: api.data.needsSetup,
            sessionToken: api.data.sessionToken,
          });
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
        goAfterAuth("user", applyAuthUser(api.data), {
          needsSetup: true,
          sessionToken: api.data.sessionToken,
        });
        return;
      }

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
        tokenId: otpTokenId,
        email: email.trim().toLowerCase(),
      });
      if (!api.ok) {
        setError(api.error);
        return;
      }
      setSuccess("Password updated. Sign in.");
      setPassword("");
      setOtpSent(false);
      switchTab("signin");
    } finally {
      setLoading(false);
    }
  };

  const submitLabel =
    tab === "signin"
      ? "Log in"
      : tab === "register"
        ? otpSent
          ? "Verify & continue"
          : "Send code"
        : otpSent
          ? "Update password"
          : "Send code";

  return (
    <div className="mesh-soft min-h-screen text-ink">
      <div className="mx-auto flex min-h-screen w-full max-w-[420px] flex-col justify-center px-4 py-10">
        <div className="rise rounded-[18px] border border-line bg-bg-elevated p-6 shadow-[0_20px_50px_-32px_rgba(10,22,40,0.35)] sm:p-8">
          <div className="mb-7 flex flex-col items-center text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/zingpay-z.svg"
              alt={BRAND.name}
              width={56}
              height={56}
              className="h-14 w-14"
            />
            <p className="font-display mt-4 text-[1.75rem] font-semibold tracking-tight">
              {BRAND.name}
            </p>
            <p className="mt-1 text-[13px] text-ink-soft" data-auth-ui="zing-v2">
              {tab === "signin"
                ? "Sign in to your desk"
                : tab === "register"
                  ? "Create your account"
                  : "Reset your password"}
            </p>
          </div>

          {tab === "forgot" ? (
            <button
              type="button"
              onClick={() => switchTab("signin")}
              className="mb-4 text-[13px] font-semibold text-accent"
            >
              ← Back to login
            </button>
          ) : null}

          <form onSubmit={onSubmit} className="space-y-3">
            {tab === "signin" ? (
              <>
                <AuthInput
                  value={phone}
                  onChange={setPhone}
                  placeholder="Mobile number"
                  inputMode="numeric"
                  autoComplete="tel"
                  required
                />
                <AuthInput
                  type={showPass ? "text" : "password"}
                  value={password}
                  onChange={setPassword}
                  placeholder="Password"
                  autoComplete="current-password"
                  required
                  right={
                    <button
                      type="button"
                      onClick={() => setShowPass((v) => !v)}
                      className="px-1 text-[12px] font-semibold text-ink"
                    >
                      {showPass ? "Hide" : "Show"}
                    </button>
                  }
                />
              </>
            ) : null}

            {tab === "register" && !otpSent ? (
              <>
                <AuthInput
                  value={name}
                  onChange={setName}
                  placeholder="Full name"
                  autoComplete="name"
                  required
                />
                <AuthInput
                  type="email"
                  value={email}
                  onChange={setEmail}
                  placeholder="Email"
                  autoComplete="email"
                  required
                />
                <AuthInput
                  value={invite}
                  onChange={(v) => setInvite(v.trim().toUpperCase())}
                  placeholder="Member invite code (optional)"
                  autoComplete="off"
                />
                {invite ? (
                  <p className="px-1 text-[11px] text-ink-faint">
                    Joining with invite {invite}
                  </p>
                ) : null}
              </>
            ) : null}

            {tab === "register" && otpSent ? (
              <>
                <p className="mb-2 text-center text-[12px] leading-snug text-ink-soft">
                  Enter the code sent to{" "}
                  <span className="font-semibold text-ink">{email}</span>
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
                <AuthInput
                  value={otp}
                  onChange={(v) => setOtp(v.replace(/\D/g, "").slice(0, 6))}
                  placeholder="Confirmation code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  required
                />
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void sendRegisterOtp()}
                  className="w-full py-2 text-center text-[12px] font-semibold text-accent"
                >
                  Resend code
                </button>
              </>
            ) : null}

            {tab === "forgot" && !otpSent ? (
              <>
                <AuthInput
                  value={phone}
                  onChange={setPhone}
                  placeholder="Mobile number"
                  inputMode="numeric"
                  required
                />
                <AuthInput
                  type="email"
                  value={email}
                  onChange={setEmail}
                  placeholder="Email"
                  required
                />
              </>
            ) : null}

            {tab === "forgot" && otpSent ? (
              <>
                <AuthInput
                  value={otp}
                  onChange={(v) => setOtp(v.replace(/\D/g, "").slice(0, 6))}
                  placeholder="Confirmation code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  required
                />
                <AuthInput
                  type={showPass ? "text" : "password"}
                  value={password}
                  onChange={setPassword}
                  placeholder="New password"
                  minLength={6}
                  required
                  right={
                    <button
                      type="button"
                      onClick={() => setShowPass((v) => !v)}
                      className="px-1 text-[12px] font-semibold text-ink"
                    >
                      {showPass ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  }
                />
              </>
            ) : null}

            {error ? (
              <p className="text-center text-[13px] font-medium text-danger" role="alert">
                {error}
              </p>
            ) : null}
            {success ? (
              <p className="text-center text-[13px] font-medium text-success" role="status">
                {success}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={loading}
              className="ios-press mt-1 flex h-12 w-full items-center justify-center rounded-full bg-navy text-[14px] font-semibold text-white transition hover:bg-navy-elevated disabled:opacity-50"
            >
              {loading ? "Please wait…" : submitLabel}
            </button>
          </form>

          {tab !== "forgot" ? (
            <div className="mt-6 space-y-3 border-t border-line pt-5 text-center">
              <button
                type="button"
                onClick={() =>
                  switchTab(tab === "register" ? "signin" : "register")
                }
                className="text-[14px] font-semibold text-accent"
              >
                {tab === "register"
                  ? "Already have an account? Log in"
                  : "Create a new account"}
              </button>
              {tab === "signin" ? (
                <button
                  type="button"
                  onClick={() => switchTab("forgot")}
                  className="block w-full text-[13px] font-medium text-ink-soft"
                >
                  Forgot password?
                </button>
              ) : null}
            </div>
          ) : null}
        </div>

        <p className="mt-8 text-center text-[12px] text-ink-faint">
          <a
            href={`${portalOrigin("www")}/`}
            className="font-medium text-ink-soft hover:text-ink"
          >
            ← Back to {BRAND.name}
          </a>
        </p>
      </div>
    </div>
  );
}

export default function AuthPage() {
  return (
    <Suspense
      fallback={
        <div className="mesh-soft flex min-h-screen items-center justify-center text-[14px] text-ink-soft">
          Loading…
        </div>
      }
    >
      <AuthInner />
    </Suspense>
  );
}
