"use client";

import { apiGet, apiPost, apiPut } from "@/lib/api/client";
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
import { roleAllowedOnHost } from "@/lib/auth/portal-roles";
import { useAppStore } from "@/lib/store";
import type { Role, User } from "@/lib/types";
import { useEffect } from "react";

type MeResponse = {
  id: string;
  phone: string;
  name: string;
  role: Role;
  inviteCode: string;
  balanceUsdt: number;
  balanceInr: number;
  username?: string;
  email?: string;
  bank?: User["bank"];
  paymentMethods?: User["paymentMethods"];
  withdrawalLimitUsdt?: number | null;
  needsSetup?: boolean;
  avatarUrl?: string;
  hasMpin?: boolean;
};

const AGENT_AVATAR = "/brand/agent-mark.svg";

function waitForPersist(timeoutMs = 800): Promise<void> {
  const api = useAppStore.persist;
  if (!api?.onFinishHydration) return Promise.resolve();
  if (api.hasHydrated()) return Promise.resolve();
  return new Promise((resolve) => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      unsub?.();
      resolve();
    };
    const unsub = api.onFinishHydration(done);
    const timer = window.setTimeout(done, timeoutMs);
    if (api.hasHydrated()) done();
  });
}

function toUser(me: MeResponse): User {
  return {
    id: me.id,
    phone: me.phone || "",
    password: "",
    name: me.name,
    email: me.email,
    username: me.username,
    role: me.role,
    inviteCode: me.inviteCode,
    balanceUsdt: me.balanceUsdt,
    balanceInr: me.balanceInr,
    status: "active",
    createdAt: new Date().toISOString(),
    bank: me.bank,
    paymentMethods: me.paymentMethods || [],
    withdrawalLimitUsdt: me.withdrawalLimitUsdt ?? undefined,
    // Flag only — never store raw MPIN from server
    mpin: me.hasMpin ? "****" : undefined,
    avatarUrl:
      me.avatarUrl || (me.role === "agent" ? AGENT_AVATAR : undefined),
  };
}

function parseHopSession(raw: string): {
  userId: string;
  phone: string;
  role: Role;
  token?: string;
} | null {
  const candidates = [raw];
  try {
    candidates.push(decodeURIComponent(raw));
  } catch {
    /* already decoded */
  }
  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate) as {
        userId?: string;
        phone?: string;
        role?: Role;
        token?: string;
      };
      if (parsed?.userId && parsed?.role) {
        return {
          userId: parsed.userId,
          phone: parsed.phone || "",
          role: parsed.role,
          token: parsed.token,
        };
      }
    } catch {
      /* try the next encoding */
    }
  }
  return null;
}

function clearWrongPortalSession() {
  clearDurableSession();
  clearClientSessionToken();
  useAppStore.getState().hydrateSession(null);
  void apiPost("/api/auth/logout").catch(() => {});
}

/**
 * Restores auth before gated UIs.
 * Drops JWTs that belong on another portal (fixes agent Forbidden / user hop).
 */
export function AuthBootstrap() {
  useEffect(() => {
    let alive = true;
    const setReady = () => {
      useAppStore.getState().setAuthReady(true);
    };

    const safety = window.setTimeout(setReady, 9000);

    (async () => {
      try {
        await waitForPersist();
        if (!alive) return;

        const host = window.location.host;
        const hydrateSession = useAppStore.getState().hydrateSession;
        const upsertUser = useAppStore.getState().upsertUser;

        const url = new URL(window.location.href);
        const raw = url.searchParams.get("x_session");
        if (raw) {
          try {
            const parsed = parseHopSession(raw);
            if (parsed?.userId && parsed?.role) {
              if (!roleAllowedOnHost(host, parsed.role)) {
                clearWrongPortalSession();
              } else {
                const session = {
                  userId: parsed.userId,
                  phone: parsed.phone || "",
                  role: parsed.role,
                };
                hydrateSession(session);
                saveDurableSession(session, parsed.token);
                if (parsed.token) {
                  stashClientSessionToken(parsed.token);
                  await apiPost("/api/auth/session/sync", {
                    token: parsed.token,
                  });
                }
                window.dispatchEvent(new Event("zingpay:session-ready"));
              }
            }
          } catch {
            /* bad payload */
          } finally {
            url.searchParams.delete("x_session");
            window.history.replaceState(
              {},
              "",
              url.pathname + url.search + url.hash,
            );
          }
        }

        let session = useAppStore.getState().session;
        if (!session) {
          const durable = readDurableSession();
          if (durable) {
            if (!roleAllowedOnHost(host, durable.role)) {
              clearWrongPortalSession();
              session = null;
            } else {
              hydrateSession(durable);
              session = durable;
            }
          }
        } else if (!roleAllowedOnHost(host, session.role)) {
          clearWrongPortalSession();
          session = null;
        } else {
          saveDurableSession(session, readStoredSessionToken());
        }

        const token = readStoredSessionToken();
        if (token) {
          // Decode role from JWT payload (no verify) to reject wrong-portal stash
          try {
            const mid = token.split(".")[1];
            if (mid) {
              const payload = JSON.parse(
                atob(mid.replace(/-/g, "+").replace(/_/g, "/")),
              ) as { role?: Role };
              if (
                payload.role &&
                !roleAllowedOnHost(host, payload.role)
              ) {
                clearClientSessionToken();
              } else {
                stashClientSessionToken(token);
                await apiPost("/api/auth/session/sync", { token });
              }
            }
          } catch {
            stashClientSessionToken(token);
            try {
              await apiPost("/api/auth/session/sync", { token });
            } catch {
              /* ignore */
            }
          }
        }

        try {
          // Keep timeout high enough for hosted /api proxy; short races left store balance at 0.
          const me = await Promise.race([
            apiGet<MeResponse>("/api/auth/me"),
            new Promise<null>((resolve) => {
              window.setTimeout(() => resolve(null), 8000);
            }),
          ]);
          if (!alive) return;
          if (me && me.ok) {
            if (!roleAllowedOnHost(host, me.data.role)) {
              clearWrongPortalSession();
            } else {
              const next = {
                userId: me.data.id,
                phone: me.data.phone || "",
                role: me.data.role,
              };
              hydrateSession(next);
              saveDurableSession(next, readStoredSessionToken());

              // One-time: push browser-only payment methods into Supabase
              const local = useAppStore
                .getState()
                .users.find((u) => u.id === me.data.id);
              const serverMethods = me.data.paymentMethods || [];
              const localMethods = local?.paymentMethods || [];
              if (
                me.data.role === "user" &&
                serverMethods.length === 0 &&
                localMethods.length > 0
              ) {
                const sync = await apiPut<{
                  paymentMethods: User["paymentMethods"];
                  bank?: User["bank"] | null;
                }>("/api/user/payment-methods", {
                  paymentMethods: localMethods,
                });
                if (sync.ok) {
                  upsertUser({
                    ...toUser(me.data),
                    paymentMethods: sync.data.paymentMethods || localMethods,
                    ...(sync.data.bank ? { bank: sync.data.bank } : {}),
                  });
                } else {
                  upsertUser(toUser(me.data));
                }
              } else {
                upsertUser(toUser(me.data));
              }
            }
          } else if (me && !me.ok) {
            // Cookie/JWT invalid for this host — clear local ghost session
            if (useAppStore.getState().session) {
              clearWrongPortalSession();
            }
          }
        } catch {
          /* keep local session */
        }
      } finally {
        window.clearTimeout(safety);
        setReady();
      }
    })();

    return () => {
      alive = false;
      window.clearTimeout(safety);
    };
  }, []);

  return null;
}

export function clearAuthEverywhere() {
  clearDurableSession();
}
