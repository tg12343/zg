"use client";

import { apiGet, authHeaders, resolveApiUrl } from "@/lib/api/client";
import {
  connectOrderLiveSse,
  startSoftOrderLive,
  type LiveMessage,
  type LiveOrder,
} from "@zingpay/shared/order-live";
import { useEffect, useRef } from "react";

type Handlers = {
  onMessage: (message: LiveMessage) => void;
  onOrder: (order: LiveOrder) => void;
};

/** Prefer SSE + Supabase Realtime; soft visibility sync only if stream fails. */
export function useOrderLive(
  orderId: string,
  handlers: Handlers,
  latestCreatedAt = "",
) {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;
  const lastAtRef = useRef("");
  if (latestCreatedAt && latestCreatedAt > lastAtRef.current) {
    lastAtRef.current = latestCreatedAt;
  }

  useEffect(() => {
    if (!orderId) return;
    const ac = new AbortController();
    let softStarted = false;

    const wrap: Handlers = {
      onMessage: (m) => {
        if (m.createdAt > lastAtRef.current) lastAtRef.current = m.createdAt;
        handlersRef.current.onMessage(m);
      },
      onOrder: (o) => handlersRef.current.onOrder(o),
    };

    const startSoft = () => {
      if (softStarted || ac.signal.aborted) return;
      softStarted = true;
      startSoftOrderLive(
        async (after) => {
          const q = after
            ? `/api/sell-orders/${orderId}/messages?after=${encodeURIComponent(after)}`
            : `/api/sell-orders/${orderId}/messages`;
          const [msgRes, orderRes] = await Promise.all([
            apiGet<{ messages: LiveMessage[] }>(q),
            apiGet<{ order: LiveOrder }>(`/api/sell-orders/${orderId}`),
          ]);
          return {
            messages: msgRes.ok ? msgRes.data.messages : [],
            order: orderRes.ok ? orderRes.data.order : null,
          };
        },
        {
          signal: ac.signal,
          handlers: wrap,
          intervalMs: 12_000,
          getAfter: () => lastAtRef.current,
        },
      );
    };

    void (async () => {
      const result = await connectOrderLiveSse(
        resolveApiUrl(`/api/sell-orders/${orderId}/live`),
        {
          headers: authHeaders(),
          signal: ac.signal,
          handlers: {
            ...wrap,
            onMode: (mode) => {
              if (mode === "soft") startSoft();
            },
          },
        },
      );
      if (!ac.signal.aborted && result === "fail") startSoft();
    })();

    return () => ac.abort();
  }, [orderId]);
}
