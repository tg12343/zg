"use client";

import { useAppStore } from "@/lib/store";
import type { Role } from "@/lib/types";
import { useEffect } from "react";

/**
 * After login we redirect to another subdomain. localStorage is origin-scoped,
 * so we pass a one-time `x_session` query payload and hydrate the store here.
 * Production API auth will use Domain-scoped httpOnly cookies instead.
 */
export function SessionBridge() {
  const loginHydrate = useAppStore((s) => s.hydrateSession);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    const raw = url.searchParams.get("x_session");
    if (!raw) return;
    try {
      const parsed = JSON.parse(decodeURIComponent(raw)) as {
        userId: string;
        phone: string;
        role: Role;
      };
      if (parsed?.userId && parsed?.role) {
        loginHydrate({
          userId: parsed.userId,
          phone: parsed.phone || "",
          role: parsed.role,
        });
      }
    } catch {
      /* ignore bad token */
    }
    url.searchParams.delete("x_session");
    window.history.replaceState({}, "", url.pathname + url.search + url.hash);
  }, [loginHydrate]);

  return null;
}
