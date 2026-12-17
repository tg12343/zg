"use client";

import { apiGet } from "@/lib/api/client";
import { portalHref, roleHomeOrigin, wwwHref } from "@/lib/portals";
import { useAppStore } from "@/lib/store";
import type { Role } from "@/lib/types";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

export function RequireAuth({
  children,
  roles,
  allowIncomplete = false,
}: {
  children: ReactNode;
  roles?: Role[];
  /** Allow pages like /profile/setup before phone+password are set */
  allowIncomplete?: boolean;
}) {
  const session = useAppStore((s) => s.session);
  const pathname = usePathname();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const persistApi = useAppStore.persist;
    const unsub = persistApi.onFinishHydration(() => setReady(true));
    if (persistApi.hasHydrated()) setReady(true);
    return unsub;
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (!session) {
      window.location.href = wwwHref("/auth");
      return;
    }
    if (roles && !roles.includes(session.role)) {
      window.location.href = `${roleHomeOrigin(session.role)}/`;
      return;
    }
    if (allowIncomplete) return;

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
  }, [ready, session, roles, allowIncomplete, pathname]);

  if (!ready || !session) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-ink-soft">
        Checking session…
      </div>
    );
  }
  if (roles && !roles.includes(session.role)) return null;
  return <>{children}</>;
}
