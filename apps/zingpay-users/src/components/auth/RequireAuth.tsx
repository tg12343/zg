"use client";

import { apiGet } from "@/lib/api/client";
import { portalHref, roleHomeOrigin } from "@/lib/portals";
import { useAppStore } from "@/lib/store";
import type { Role } from "@/lib/types";
import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";

/**
 * Client role guard for user app routes.
 * Staff portals use server layouts (cookie) instead — no spinner gate here.
 */
export function RequireAuth({
  children,
  roles,
  allowIncomplete = false,
}: {
  children: ReactNode;
  roles?: Role[];
  allowIncomplete?: boolean;
}) {
  const session = useAppStore((s) => s.session);
  const authReady = useAppStore((s) => s.authReady);
  const user = useAppStore(
    (s) => s.users.find((u) => u.id === s.session?.userId) ?? null,
  );
  const pathname = usePathname();

  useEffect(() => {
    // AuthBootstrap restores the cookie / hop token first. Redirecting earlier
    // sent a successful login back to an empty form on zingpay.pro/auth.
    if (!authReady) return;

    if (!session) {
      const wantsAgent = roles?.includes("agent") && !roles?.includes("user");
      window.location.href = wantsAgent
        ? portalHref("agent", "/", { absolute: true })
        : portalHref("app", "/auth", { absolute: true });
      return;
    }
    if (roles && !roles.includes(session.role)) {
      window.location.href = `${roleHomeOrigin(session.role)}/`;
      return;
    }
    if (allowIncomplete) return;
    if (session.role === "agent" || session.role === "superadmin") return;

    const phone = String(session.phone || "");
    const looksPending = !phone || phone.startsWith("0");
    if (!looksPending) return;

    let cancelled = false;
    (async () => {
      const me = await apiGet<{ needsSetup?: boolean }>("/api/auth/me");
      if (cancelled) return;
      if (me.ok && me.data.needsSetup && !pathname?.includes("/profile/setup")) {
        window.location.href = portalHref("app", "/profile/setup", {
          absolute: true,
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authReady, session, roles, allowIncomplete, pathname]);

  // Wait for /me so pages do not flash “Account not found” after reload.
  // Session is persisted; the user profile is not, so a session without a user
  // still means bootstrap has not finished hydrating the account.
  if (session && (!roles || roles.includes(session.role))) {
    if (!user) {
      return (
        <div className="flex min-h-screen items-center justify-center text-sm text-ink-soft">
          Loading…
        </div>
      );
    }
    return <>{children}</>;
  }

  // No session yet — show login redirect, never a permanent spinner
  if (authReady && !session) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-ink-soft">
        Redirecting…
      </div>
    );
  }

  // Brief wait for zustand persist only (user app). Cap visually.
  return (
    <div className="flex min-h-screen items-center justify-center text-sm text-ink-soft">
      Loading…
    </div>
  );
}
