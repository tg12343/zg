"use client";

import { apiPost } from "@/lib/api/client";
import {
  clearClientSessionToken,
  stashClientSessionToken,
} from "@/lib/auth/client-token";
import {
  clearDurableSession,
  saveDurableSession,
} from "@/lib/auth/durable-session";
import { BRAND } from "@/lib/brand";
import {
  portalOrigin,
  portalsUseSubdomains,
  roleHomeOrigin,
} from "@/lib/portals";
import { useAppStore } from "@/lib/store";
import type { Role } from "@/lib/types";
import { Eye, EyeOff } from "lucide-react";
import { useState, type FormEvent } from "react";

/** Official agent desk sign-in. */
export function AgentLoginPanel() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const hydrateSession = useAppStore((s) => s.hydrateSession);
  const upsertUser = useAppStore((s) => s.upsertUser);
  const agentLogin = useAppStore((s) => s.agentLogin);

  const enterDesk = (
    role: Role,
    session: { userId: string; phone: string; role: Role },
    token?: string,
  ) => {
    clearDurableSession();
    clearClientSessionToken();
    stashClientSessionToken(token);
    saveDurableSession(session, token);
    hydrateSession(session);
    useAppStore.getState().setAuthReady(true);
    if (portalsUseSubdomains()) {
      const origin = roleHomeOrigin(role);
      if (typeof window !== "undefined" && window.location.origin === origin) {
        window.location.href = "/";
        return;
      }
      const payload = encodeURIComponent(
        JSON.stringify({
          userId: session.userId,
          phone: session.phone,
          role: session.role,
          token: token || undefined,
        }),
      );
      window.location.href = `${origin}/?x_session=${payload}`;
      return;
    }
    window.location.href = "/";
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await apiPost<{
        id: string;
        username?: string;
        name: string;
        role: Role;
        inviteCode: string;
        balanceUsdt: number;
        balanceInr: number;
        sessionToken?: string;
      }>("/api/auth/agent/login", {
        username: username.trim(),
        password,
      });

      if (res.ok) {
        upsertUser({
          id: res.data.id,
          phone: "",
          username: res.data.username || username.trim().toLowerCase(),
          password: "",
          name: res.data.name,
          role: res.data.role,
          inviteCode: res.data.inviteCode,
          balanceUsdt: res.data.balanceUsdt,
          balanceInr: res.data.balanceInr,
          status: "active",
          createdAt: new Date().toISOString(),
          avatarUrl: "/brand/agent-mark.svg",
        });
        enterDesk(
          res.data.role,
          {
            userId: res.data.id,
            phone: res.data.username || username.trim().toLowerCase(),
            role: res.data.role,
          },
          res.data.sessionToken,
        );
        return;
      }

      if (res.code === "SUPABASE_NOT_CONFIGURED") {
        const local = agentLogin(username, password);
        if (!local.ok) {
          setError(local.message);
          return;
        }
        const session = useAppStore.getState().session;
        if (session) enterDesk(session.role, session);
        return;
      }

      setError(res.error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mesh-soft min-h-screen text-ink">
      <div className="mx-auto flex min-h-screen w-full max-w-[400px] flex-col justify-center px-4 py-10">
        <div className="rounded-[18px] border border-line bg-bg-elevated p-6 sm:p-8">
          <div className="mb-8 flex flex-col items-center text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/zingpay-z.svg"
              alt=""
              width={48}
              height={48}
              className="h-12 w-12"
            />
            <h1 className="font-display mt-4 text-[1.5rem] font-semibold tracking-tight text-ink">
              {BRAND.name}
            </h1>
            <p className="mt-0.5 text-[12px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
              Agent
            </p>
          </div>

          <form onSubmit={onSubmit} className="space-y-3">
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Username"
              autoComplete="username"
              required
              className="h-10 w-full rounded-xl border border-line bg-bg px-3 text-[13px] text-ink outline-none placeholder:text-ink-faint focus:border-accent/50"
            />
            <div className="relative">
              <input
                type={showPass ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                autoComplete="current-password"
                required
                className="h-10 w-full rounded-xl border border-line bg-bg px-3 pr-11 text-[13px] text-ink outline-none placeholder:text-ink-faint focus:border-accent/50"
              />
              <button
                type="button"
                aria-label={showPass ? "Hide password" : "Show password"}
                onClick={() => setShowPass((v) => !v)}
                className="absolute inset-y-0 right-2 flex items-center px-1 text-ink-soft"
              >
                {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>

            {error ? (
              <p className="text-center text-[13px] font-medium text-danger" role="alert">
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={loading}
              className="ios-press flex h-12 w-full items-center justify-center rounded-full bg-navy text-[14px] font-semibold text-white transition hover:bg-navy-elevated disabled:opacity-50"
            >
              {loading ? "Signing in…" : "Sign in"}
            </button>
          </form>
        </div>

        <p className="mt-6 text-center text-[12px]">
          <a
            href={`${portalOrigin("www")}/`}
            className="text-ink-faint hover:text-ink"
          >
            {BRAND.name}
          </a>
        </p>
      </div>
    </div>
  );
}
