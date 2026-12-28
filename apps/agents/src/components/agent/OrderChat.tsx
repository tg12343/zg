"use client";

import { Button } from "@/components/ui/Button";
import { apiGet, apiPatch, apiPost } from "@/lib/api/client";
import { cn } from "@/lib/cn";
import { fileToCompressedDataUrl } from "@/lib/image";
import { useOrderLive } from "@/lib/use-order-live";
import { ImagePlus, Send } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

type Order = {
  id: string;
  amountUsdt: number;
  amountInr: number;
  rate: number;
  status: string;
  userName?: string;
  userPhone?: string;
  paymentKind?: string;
  paymentLabel?: string;
  bank: {
    holderName: string;
    accountNumber: string;
    ifsc: string;
    bankName: string;
    upiId?: string;
  };
};

type Message = {
  id: string;
  senderRole: "user" | "agent";
  body: string;
  attachmentUrl?: string;
  createdAt: string;
};

export function OrderChat({
  orderId,
  selfRole,
}: {
  orderId: string;
  selfRole: "user" | "agent";
}) {
  const [order, setOrder] = useState<Order | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const loadOrder = useCallback(async () => {
    const res = await apiGet<{ order: Order }>(`/api/sell-orders/${orderId}`);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setOrder(res.data.order);
  }, [orderId]);

  const loadMessages = useCallback(async () => {
    const res = await apiGet<{ messages: Message[] }>(
      `/api/sell-orders/${orderId}/messages`,
    );
    if (!res.ok) return;
    setMessages(res.data.messages);
  }, [orderId]);

  useEffect(() => {
    void loadOrder();
    void loadMessages();
  }, [loadOrder, loadMessages]);

  useOrderLive(
    orderId,
    {
      onMessage: (m) => {
        setMessages((prev) =>
          prev.some((x) => x.id === m.id) ? prev : [...prev, m as Message],
        );
      },
      onOrder: (o) => {
        setOrder((prev) =>
          prev ? { ...prev, ...(o as Order) } : (o as Order),
        );
      },
    },
    messages[messages.length - 1]?.createdAt || "",
  );

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const send = async (payload: { body?: string; attachmentUrl?: string }) => {
    setBusy(true);
    setError("");
    const res = await apiPost<{ message: Message }>(
      `/api/sell-orders/${orderId}/messages`,
      payload,
    );
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setText("");
    setMessages((prev) => [...prev, res.data.message]);
  };

  const onSend = async () => {
    const body = text.trim();
    if (!body) return;
    await send({ body });
  };

  const onAttach = async (file: File | null) => {
    if (!file) return;
    try {
      const attachmentUrl = await fileToCompressedDataUrl(file, {
        maxEdge: 900,
        maxBytes: 220_000,
      });
      await send({ body: text.trim() || "Screenshot", attachmentUrl });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not attach image.");
    }
  };

  const setStatus = async (status: string) => {
    setBusy(true);
    setError("");
    const res = await apiPatch<{ order: Order }>(`/api/sell-orders/${orderId}`, {
      status,
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setOrder(res.data.order);
    await loadMessages();
  };

  if (!order) {
    return (
      <p className="text-[13px] text-ink-soft">{error || "Loading chat…"}</p>
    );
  }

  const closed =
    order.status === "completed" ||
    order.status === "cancelled" ||
    order.status === "disputed";

  return (
    <div className="flex h-full min-h-0 flex-col">
      <section className="mb-2 shrink-0 rounded-[12px] border border-line bg-bg-elevated px-3 py-2.5">
        <p className="text-[13px] font-semibold text-ink">
          {order.userName || "Member"}
        </p>
        <p className="mt-0.5 text-[11px] tabular-nums text-ink-faint">
          {order.userPhone || "—"} · {order.amountUsdt} USDT · ₹
          {order.amountInr.toLocaleString("en-IN")} · {order.status}
        </p>

        <div className="mt-2 rounded-xl border border-accent/20 bg-accent-soft/40 px-3 py-2.5 text-[11px] text-ink-soft">
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-accent">
            Member chose · {order.paymentLabel || "Payout"}
          </p>
          {order.bank.holderName ? (
            <p className="mt-1.5 text-[12px] font-semibold text-ink">
              {order.bank.holderName}
            </p>
          ) : null}
          {order.bank.upiId ? (
            <p className="mt-1 break-all font-mono text-[12px] font-semibold text-ink">
              UPI · {order.bank.upiId}
            </p>
          ) : null}
          {order.bank.accountNumber ? (
            <>
              <p className="mt-1 break-all font-mono text-[12px] font-semibold text-ink">
                A/C · {order.bank.accountNumber}
              </p>
              <p className="mt-0.5 break-all font-mono text-[11px]">
                IFSC · {order.bank.ifsc || "—"}
                {order.bank.bankName ? ` · ${order.bank.bankName}` : ""}
              </p>
            </>
          ) : null}
          {!order.bank.upiId && !order.bank.accountNumber ? (
            <p className="mt-1 text-[11px] text-danger">
              No payout details on this order — ask the member in chat.
            </p>
          ) : null}
        </div>

        <p className="mt-2 text-[11px] leading-snug text-ink-soft">
          {order.status === "open"
            ? "Send INR off-platform, then tap I paid INR."
            : order.status === "paid"
              ? "Waiting for member to confirm they received INR."
              : null}
        </p>

        <div className="mt-2 flex flex-wrap gap-1.5">
          {selfRole === "agent" && order.status === "open" ? (
            <Button
              type="button"
              variant="secondary"
              className="min-h-11 px-3 text-[12px]"
              disabled={busy}
              onClick={() => void setStatus("paid")}
            >
              I paid INR
            </Button>
          ) : null}

          {selfRole === "agent" &&
          (order.status === "open" || order.status === "paid") ? (
            <>
              <Button
                type="button"
                variant="soft"
                className="min-h-11 px-3 text-[12px]"
                disabled={busy}
                onClick={() => void setStatus("disputed")}
              >
                Dispute
              </Button>
              <Button
                type="button"
                variant="danger"
                className="min-h-11 px-3 text-[12px]"
                disabled={busy}
                onClick={() => void setStatus("cancelled")}
              >
                Cancel
              </Button>
            </>
          ) : null}
        </div>
      </section>

      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto rounded-[12px] border border-line bg-bg px-2.5 py-2.5">
        {messages.map((m) => {
          const mine = m.senderRole === selfRole;
          return (
            <div
              key={m.id}
              className={cn("flex", mine ? "justify-end" : "justify-start")}
            >
              <div
                className={cn(
                  "max-w-[88%] rounded-2xl px-3 py-2 text-[13px] leading-snug",
                  mine
                    ? "bg-navy text-white"
                    : "border border-line bg-bg-elevated text-ink",
                )}
              >
                {m.body ? <p className="whitespace-pre-wrap">{m.body}</p> : null}
                {m.attachmentUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={m.attachmentUrl}
                    alt="Attachment"
                    className="mt-1 max-h-40 rounded-xl object-contain"
                  />
                ) : null}
                <p
                  className={cn(
                    "mt-1 text-[10px]",
                    mine ? "text-white/50" : "text-ink-faint",
                  )}
                >
                  {new Date(m.createdAt).toLocaleTimeString("en-IN", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </p>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {error ? (
        <p className="mt-2 shrink-0 text-[12px] font-medium text-danger">
          {error}
        </p>
      ) : null}

      {!closed ? (
        <div className="mt-2 flex shrink-0 items-end gap-2 border-t border-line bg-bg pt-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0] || null;
              e.target.value = "";
              void onAttach(f);
            }}
          />
          <button
            type="button"
            aria-label="Attach screenshot"
            className="ios-press inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line text-ink-soft"
            disabled={busy}
            onClick={() => fileRef.current?.click()}
          >
            <ImagePlus size={18} />
          </button>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={1}
            placeholder="Message…"
            className="min-h-11 flex-1 resize-none rounded-xl border border-line bg-bg-elevated px-3 py-2.5 text-[14px] outline-none focus:border-accent/50"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void onSend();
              }
            }}
          />
          <Button
            type="button"
            className="h-11 w-11 shrink-0 px-0"
            disabled={busy || !text.trim()}
            onClick={() => void onSend()}
          >
            <Send size={16} />
          </Button>
        </div>
      ) : (
        <p className="mt-2 shrink-0 text-center text-[12px] text-ink-faint">
          This order is {order.status}.
        </p>
      )}
    </div>
  );
}
