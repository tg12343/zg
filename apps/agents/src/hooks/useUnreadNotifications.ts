"use client";

import { apiGet } from "@/lib/api/client";
import { useCallback, useEffect, useState } from "react";

export type NotifThread = {
  scope: "deposit" | "sell";
  id: string;
  title: string;
  subtitle: string;
  preview: string;
  at: string;
  href: string;
  adminHref: string;
};

export function useUnreadNotifications(enabled = true) {
  const [unread, setUnread] = useState(0);
  const [threads, setThreads] = useState<NotifThread[]>([]);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    if (!enabled) return;
    const res = await apiGet<{ unread: number; threads: NotifThread[] }>(
      "/api/notifications",
    );
    if (!res.ok) {
      setError(res.error);
      setReady(true);
      return;
    }
    setError("");
    setUnread(res.data.unread);
    setThreads(res.data.threads);
    setReady(true);
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    void refresh();
    const t = window.setInterval(() => void refresh(), 20_000);
    const onFocus = () => void refresh();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(t);
      window.removeEventListener("focus", onFocus);
    };
  }, [enabled, refresh]);

  return { unread, threads, refresh, error, ready };
}
