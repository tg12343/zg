"use client";

import { apiGet } from "@/lib/api/client";
import { useAppStore } from "@/lib/store";
import type { User } from "@/lib/types";
import { useEffect } from "react";

/**
 * After session hydrate, pull users from Supabase into the local store
 * so admin/user portals show live data.
 */
export function ServerSync() {
  const session = useAppStore((s) => s.session);
  const upsertUser = useAppStore((s) => s.upsertUser);
  const replaceUsers = useAppStore((s) => s.replaceUsers);

  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    (async () => {
      const res = await apiGet<{ me: User | null; users: User[] }>("/api/bootstrap");
      if (cancelled || !res.ok) return;
      if (session.role === "agent" || session.role === "superadmin") {
        if (res.data.users.length) replaceUsers(res.data.users);
      } else if (res.data.me) {
        // Merge so a lean bootstrap payload never wipes payments/avatar/mpin.
        const prev = useAppStore
          .getState()
          .users.find((u) => u.id === res.data.me!.id);
        upsertUser({
          ...prev,
          ...res.data.me,
          paymentMethods:
            res.data.me.paymentMethods ?? prev?.paymentMethods ?? [],
          bank: res.data.me.bank ?? prev?.bank,
          avatarUrl: res.data.me.avatarUrl ?? prev?.avatarUrl,
          mpin: res.data.me.mpin ?? prev?.mpin,
        });
        for (const u of res.data.users) {
          if (u.id !== res.data.me.id) upsertUser(u);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [session, upsertUser, replaceUsers]);

  return null;
}
