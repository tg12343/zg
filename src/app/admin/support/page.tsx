"use client";

import { AdminPage, adminTextareaClass, formatWhen } from "@/components/admin/AdminShell";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Input";
import { cn } from "@/lib/cn";
import { useAppStore } from "@/lib/store";
import { useMemo, useState } from "react";

export default function SupportPage() {
  const support = useAppStore((s) => s.support);
  const users = useAppStore((s) => s.users);

  const threads = useMemo(() => {
    const grouped = new Map<string, typeof support>();
    for (const message of support) {
      const list = grouped.get(message.phone) ?? [];
      list.push(message);
      grouped.set(message.phone, list);
    }
    return [...grouped.entries()]
      .map(([phone, messages]) => ({
        phone,
        name: users.find((user) => user.phone === phone)?.name,
        messages: [...messages].sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
      }))
      .sort((a, b) => {
        const aLast = a.messages[a.messages.length - 1]?.createdAt ?? "";
        const bLast = b.messages[b.messages.length - 1]?.createdAt ?? "";
        return bLast.localeCompare(aLast);
      });
  }, [support, users]);

  return (
    <AdminPage
      eyebrow="Inbox"
      title="Support"
      subtitle="Conversations are grouped by the member’s phone. Replies are sent as admin."
    >
      {threads.length === 0 ? (
        <div className="glass-card rounded-[22px] px-5 py-12 text-center text-[13px] text-ink-soft">
          No support messages yet.
        </div>
      ) : (
        <div className="space-y-4">
          {threads.map((thread) => (
            <section key={thread.phone} className="glass-card rounded-[22px] p-4 sm:p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <p className="font-display text-[16px] font-semibold">
                    {thread.name ?? "Member"}
                  </p>
                  <p className="text-[13px] font-semibold tabular-nums text-ink-soft">{thread.phone}</p>
                </div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-faint">
                  {thread.messages.length} messages
                </p>
              </div>

              <div className="mt-4 space-y-2">
                {thread.messages.map((message) => {
                  const fromAdmin = message.senderType === "admin";
                  return (
                    <div
                      key={message.id}
                      className={cn(
                        "max-w-[min(100%,32rem)] rounded-2xl px-3.5 py-2.5",
                        fromAdmin ? "ml-auto bg-accent-soft" : "bg-white/80",
                      )}
                    >
                      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
                        {fromAdmin ? "Admin" : "Member"}
                      </p>
                      <p className="mt-1 whitespace-pre-wrap text-[14px] leading-relaxed text-ink">
                        {message.message}
                      </p>
                      <p className="mt-1 text-[10px] text-ink-faint">{formatWhen(message.createdAt)}</p>
                    </div>
                  );
                })}
              </div>

              <ReplyBox phone={thread.phone} />
            </section>
          ))}
        </div>
      )}
    </AdminPage>
  );
}

function ReplyBox({ phone }: { phone: string }) {
  const addSupportMessage = useAppStore((s) => s.addSupportMessage);
  const [text, setText] = useState("");

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const message = text.trim();
    if (!message) return;
    addSupportMessage({ phone, senderType: "admin", message });
    setText("");
  }

  return (
    <form onSubmit={onSubmit} className="mt-4 space-y-3">
      <Field label="Reply">
        <textarea
          className={adminTextareaClass}
          value={text}
          rows={3}
          placeholder="Write a reply…"
          onChange={(e) => setText(e.target.value)}
        />
      </Field>
      <Button type="submit" variant="secondary" disabled={!text.trim()}>
        Send reply
      </Button>
    </form>
  );
}
