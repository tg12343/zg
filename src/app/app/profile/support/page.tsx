"use client";

import { RequireAuth } from "@/components/auth/RequireAuth";
import { BackLink } from "@/components/user/BackLink";
import { UserShell } from "@/components/user/UserShell";
import { Button } from "@/components/ui/Button";
import { formatWhen } from "@/lib/format";
import { useAppStore } from "@/lib/store";
import { MessageCircle, Send } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export default function SupportPage() {
  return (
    <RequireAuth roles={["user", "admin", "superadmin"]}>
      <SupportInner />
    </RequireAuth>
  );
}

function SupportInner() {
  const settings = useAppStore((s) => s.settings);
  const addSupportMessage = useAppStore((s) => s.addSupportMessage);
  const user = useAppStore(
    (s) => s.users.find((u) => u.id === s.session?.userId) ?? null,
  );
  const phone = useAppStore((s) => s.session?.phone);
  const support = useAppStore((s) => s.support);
  const messages = support
    .filter((row) => row.phone === phone)
    .slice()
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages.length]);

  if (!user) {
    return (
      <UserShell title="Support">
        <p className="text-[13px] text-ink-soft">Account not found.</p>
      </UserShell>
    );
  }

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const message = draft.trim();
    if (!message) {
      setError("Write a message first.");
      return;
    }
    addSupportMessage({
      phone: user.phone,
      senderType: "user",
      message,
    });
    setDraft("");
    setError("");
  };

  return (
    <UserShell title="Support">
      <BackLink href="/app/profile" label="Profile" />
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2">
          <a
            href={settings.supportTelegram}
            target="_blank"
            rel="noreferrer"
            className="ios-press glass-card flex items-center justify-center gap-2 rounded-2xl px-3 py-3 text-[13px] font-semibold text-ink"
          >
            <Send size={15} className="text-accent" /> Telegram
          </a>
          <a
            href={settings.supportWhatsapp}
            target="_blank"
            rel="noreferrer"
            className="ios-press glass-card flex items-center justify-center gap-2 rounded-2xl px-3 py-3 text-[13px] font-semibold text-ink"
          >
            <MessageCircle size={15} className="text-accent" /> WhatsApp
          </a>
        </div>

        <section className="glass-card rounded-[22px] p-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
            Messages
          </p>
          <div ref={listRef} className="mt-3 max-h-[48vh] space-y-2 overflow-y-auto pr-1">
            {messages.length === 0 ? (
              <p className="py-8 text-center text-[13px] text-ink-soft">
                No messages yet. Write to the desk below.
              </p>
            ) : (
              messages.map((row) => {
                const mine = row.senderType === "user";
                return (
                  <div key={row.id} className={mine ? "flex justify-end" : "flex justify-start"}>
                    <div
                      className={
                        mine
                          ? "max-w-[85%] rounded-[20px] rounded-br-md bg-ink px-3.5 py-2.5 text-white"
                          : "max-w-[85%] rounded-[20px] rounded-bl-md bg-accent-soft px-3.5 py-2.5 text-ink"
                      }
                    >
                      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] opacity-70">
                        {mine ? "You" : "Desk"}
                      </p>
                      <p className="mt-0.5 text-[14px] leading-snug">{row.message}</p>
                      <p className={mine ? "mt-1 text-[10px] text-white/60" : "mt-1 text-[10px] text-ink-faint"}>
                        {formatWhen(row.createdAt)}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <form onSubmit={onSubmit} className="mt-3 space-y-2">
            <label className="block">
              <span className="sr-only">Message</span>
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                rows={3}
                placeholder="How can we help?"
                className="w-full resize-none rounded-2xl border border-line bg-white/90 px-3.5 py-3 text-[15px] text-ink outline-none placeholder:text-ink-faint focus:border-accent/40 focus:ring-4 focus:ring-accent/10"
              />
            </label>
            {error ? <p className="text-[12px] font-medium text-danger">{error}</p> : null}
            <Button type="submit" className="h-11 w-full text-[14px]">
              <Send size={15} /> Send
            </Button>
          </form>
        </section>
      </div>
    </UserShell>
  );
}
