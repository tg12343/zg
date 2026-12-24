"use client";

import { Button } from "@/components/ui/Button";
import { apiGet, apiPatch, apiPost } from "@/lib/api/client";
import { cn } from "@/lib/cn";
import { formatUsdt } from "@/lib/format";
import { fileToCompressedDataUrl } from "@/lib/image";
import { Check, ImagePlus, Send, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

type Deposit = {
  id: string;
  amountUsdt: number;
  network: string;
  status: string;
  txHash: string;
  userName?: string;
  userPhone?: string;
  proofUrl?: string;
  createdAt: string;
};

type Message = {
  id: string;
  senderRole: "user" | "admin";
  body: string;
  attachmentUrl?: string;
  createdAt: string;
};

export function DepositChat({ depositId }: { depositId: string }) {
  const [deposit, setDeposit] = useState<Deposit | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [proofOpen, setProofOpen] = useState(false);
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

  const review = async (status: "approved" | "rejected") => {
    setReviewing(true);
    setError("");
    const res = await apiPatch<{ deposit: Deposit }>(
      `/api/admin/deposits/${depositId}`,
      { status },
    );
    setReviewing(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setDeposit((current) =>
      current ? { ...current, ...res.data.deposit, status } : res.data.deposit,
    );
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

  const name = deposit.userName?.trim() || "Member";

  const hash =
    deposit.txHash.length > 14
      ? `${deposit.txHash.slice(0, 6)}…${deposit.txHash.slice(-4)}`
      : deposit.txHash;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <section className="mb-2 shrink-0 rounded-[12px] border border-line bg-bg-elevated px-3 py-2.5">
        <p className="text-[13px] font-semibold text-ink">{name}</p>
        <p className="mt-0.5 text-[11px] tabular-nums text-ink-faint">
          {deposit.userPhone || "—"} · {formatUsdt(deposit.amountUsdt)} ·{" "}
          {deposit.network} · {deposit.status}
        </p>
        <p className="mt-0.5 font-mono text-[10px] text-ink-faint">{hash}</p>
        <div className="mt-2 flex items-center gap-1.5">
          <button
            type="button"
            disabled={!deposit.proofUrl}
            onClick={() => setProofOpen(true)}
            className="ios-press inline-flex h-10 items-center rounded-full border border-line px-3 text-[12px] font-semibold text-ink disabled:opacity-45"
          >
            View proof
          </button>
          {deposit.status === "pending" ? (
            <>
              <button
                type="button"
                disabled={reviewing}
                aria-label="Reject"
                onClick={() => void review("rejected")}
                className="ios-press inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-danger-soft text-danger disabled:opacity-45"
              >
                <X size={15} />
              </button>
              <button
                type="button"
                disabled={reviewing}
                onClick={() => void review("approved")}
                className="ios-press ml-auto inline-flex h-10 items-center gap-1 rounded-full bg-accent px-3.5 text-[12px] font-semibold text-navy disabled:opacity-45"
              >
                <Check size={14} />
                {reviewing ? "…" : "Approve"}
              </button>
            </>
          ) : null}
        </div>
      </section>

      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto rounded-[12px] border border-line bg-bg px-2.5 py-2.5">
        {messages.length === 0 ? (
          <p className="py-6 text-center text-[12px] text-ink-faint">
            Ask the member about hash, amount, or proof.
          </p>
        ) : null}
        {messages.map((m) => {
          const mine = m.senderRole === "admin";
          return (
            <div
              key={m.id}
              className={cn("flex", mine ? "justify-end" : "justify-start")}
            >
              <div
                className={cn(
                  "max-w-[85%] rounded-2xl px-3 py-2 text-[13px]",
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
                    className="mt-1 max-h-48 rounded-xl object-contain"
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
        <p className="mt-2 text-[12px] font-medium text-danger">{error}</p>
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
          className="ios-press inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line text-ink-soft"
          disabled={busy}
          onClick={() => fileRef.current?.click()}
        >
          <ImagePlus size={16} />
        </button>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={1}
          placeholder="Message member…"
          className="min-h-10 flex-1 resize-none rounded-xl border border-line bg-bg-elevated px-3 py-2 text-[13px] outline-none focus:border-accent/50"
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void onSend();
            }
          }}
        />
        <Button
          type="button"
          size="sm"
          className="h-10 w-10 shrink-0 rounded-full px-0"
          disabled={busy || !text.trim()}
          onClick={() => void onSend()}
        >
          <Send size={14} />
        </Button>
      </div>

      {proofOpen && deposit.proofUrl ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-navy/70 px-3 pb-[max(12px,env(safe-area-inset-bottom))] pt-10"
          role="dialog"
          aria-modal="true"
          onClick={() => setProofOpen(false)}
        >
          <div
            className="max-h-full w-full max-w-lg overflow-auto rounded-2xl bg-bg p-3"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between">
              <p className="text-[13px] font-semibold text-ink">Deposit proof</p>
              <button
                type="button"
                aria-label="Close proof"
                className="ios-press inline-flex h-10 w-10 items-center justify-center rounded-full border border-line"
                onClick={() => setProofOpen(false)}
              >
                <X size={15} />
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={deposit.proofUrl}
              alt="Deposit proof"
              className="mx-auto max-h-[70vh] w-full rounded-xl object-contain"
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
