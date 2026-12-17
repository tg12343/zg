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
      if (session.role === "admin" || session.role === "superadmin") {
        if (res.data.users.length) replaceUsers(res.data.users);
      } else if (res.data.me) {
        upsertUser(res.data.me);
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
