"use client";

import { Button } from "@/components/ui/Button";
import { apiGet, apiPost } from "@/lib/api/client";
import { cn } from "@/lib/cn";
import { formatUsdt } from "@/lib/format";
import { fileToCompressedDataUrl } from "@/lib/image";
import { ImagePlus, Send } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

type Deposit = {
  id: string;
  amountUsdt: number;
  network: string;
  status: string;
  txHash: string;
  createdAt: string;
};

type Message = {
  id: string;
  senderRole: "user" | "admin";
  body: string;
  attachmentUrl?: string;
  createdAt: string;
};

function shortHash(hash: string) {
  const h = hash.trim();
  if (h.length <= 14) return h;
  return `${h.slice(0, 6)}…${h.slice(-4)}`;
}

export function DepositChat({
  depositId,
  selfRole,
}: {
  depositId: string;
  selfRole: "user" | "admin";
}) {
  const [deposit, setDeposit] = useState<Deposit | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const lastAtRef = useRef("");

  const loadDeposit = useCallback(async () => {
    const res = await apiGet<{ deposit: Deposit }>(`/api/deposits/${depositId}`);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setDeposit(res.data.deposit);
  }, [depositId]);

  const loadMessages = useCallback(
    async (after = "") => {
      const q = after
        ? `/api/deposits/${depositId}/messages?after=${encodeURIComponent(after)}`
        : `/api/deposits/${depositId}/messages`;
      const res = await apiGet<{ messages: Message[] }>(q);
      if (!res.ok) return;
      if (after) {
        setMessages((prev) => {
          const next = [...prev];
          for (const m of res.data.messages) {
            if (!next.some((x) => x.id === m.id)) next.push(m);
          }
          return next;
        });
      } else {
        setMessages(res.data.messages);
      }
      const last = res.data.messages[res.data.messages.length - 1];
      if (last?.createdAt) lastAtRef.current = last.createdAt;
    },
    [depositId],
  );

  useEffect(() => {
    void loadDeposit();
    void loadMessages();
  }, [loadDeposit, loadMessages]);

  useEffect(() => {
    const t = window.setInterval(() => {
      void loadMessages(lastAtRef.current);
    }, 8000);
    return () => window.clearInterval(t);
  }, [loadMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const send = async (payload: { body?: string; attachmentUrl?: string }) => {
    setBusy(true);
    setError("");
    const res = await apiPost<{ message: Message }>(
      `/api/deposits/${depositId}/messages`,
      payload,
    );
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setText("");
    setMessages((prev) =>
      prev.some((x) => x.id === res.data.message.id)
        ? prev
        : [...prev, res.data.message],
    );
    lastAtRef.current = res.data.message.createdAt;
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

  if (!deposit) {
    return (
      <p className="text-[13px] text-ink-soft">{error || "Loading chat…"}</p>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <section className="mb-2 shrink-0 rounded-[12px] border border-line bg-bg-elevated px-3 py-2.5">
        <p className="text-[12px] font-semibold text-ink">
          {selfRole === "user" ? "Desk support" : "Deposit chat"}
        </p>
        <p className="mt-0.5 text-[11px] tabular-nums text-ink-faint">
          {formatUsdt(deposit.amountUsdt)} · {deposit.network} · {deposit.status}
        </p>
        <p className="mt-0.5 font-mono text-[10px] text-ink-faint">
          {shortHash(deposit.txHash)}
        </p>
      </section>

      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto rounded-[12px] border border-line bg-bg px-2.5 py-2.5">
        {messages.length === 0 ? (
          <p className="py-8 text-center text-[12px] text-ink-faint">
            Ask about this deposit — hash, amount, or proof.
          </p>
        ) : null}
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
    </div>
  );
}
