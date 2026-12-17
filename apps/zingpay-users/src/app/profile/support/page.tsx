"use client";

import { RequireAuth } from "@/components/auth/RequireAuth";
import { BackLink } from "@/components/user/BackLink";
import { UserShell } from "@/components/user/UserShell";
import { apiGet } from "@/lib/api/client";
import { portalHref } from "@/lib/portals";
import { useAppStore } from "@/lib/store";
import { MessageCircle, Send } from "lucide-react";
import { useEffect, useState } from "react";

export default function SupportPage() {
  return (
    <RequireAuth roles={["user", "agent", "superadmin"]}>
      <SupportInner />
    </RequireAuth>
  );
}

function SupportInner() {
  const settings = useAppStore((s) => s.settings);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const user = useAppStore(
    (s) => s.users.find((u) => u.id === s.session?.userId) ?? null,
  );
  const [telegram, setTelegram] = useState(settings.supportTelegram?.trim() || "");
  const [whatsapp, setWhatsapp] = useState(settings.supportWhatsapp?.trim() || "");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await apiGet<{
        settings: {
          supportTelegram?: string;
          supportWhatsapp?: string;
          apkUrl?: string;
        };
      }>("/api/settings");
      if (cancelled || !res.ok) return;
      const nextTelegram = String(res.data.settings.supportTelegram || "").trim();
      const nextWhatsapp = String(res.data.settings.supportWhatsapp || "").trim();
      setTelegram(nextTelegram);
      setWhatsapp(nextWhatsapp);
      updateSettings({
        supportTelegram: nextTelegram,
        supportWhatsapp: nextWhatsapp,
        ...(res.data.settings.apkUrl
          ? { apkUrl: String(res.data.settings.apkUrl) }
          : {}),
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [updateSettings]);

  if (!user) {
    return (
      <UserShell title="Support">
        <p className="text-[13px] text-ink-soft">Account not found.</p>
      </UserShell>
    );
  }

  return (
    <UserShell title="Support">
      <BackLink href={portalHref("app", "/profile")} label="Profile" />
      <div className="space-y-4">
        <p className="text-[13px] leading-relaxed text-ink-soft">
          Reach the desk on WhatsApp or Telegram. Contact links will be filled
          in once you provide the numbers / usernames.
        </p>

        <a
          href={whatsapp || undefined}
          target={whatsapp ? "_blank" : undefined}
          rel={whatsapp ? "noreferrer" : undefined}
          aria-disabled={!whatsapp}
          className={`ios-press flex items-center gap-3 rounded-2xl border border-line bg-bg-elevated px-4 py-4 ${
            whatsapp ? "" : "pointer-events-none opacity-60"
          }`}
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#25D366]/15 text-[#128C7E]">
            <MessageCircle size={22} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold text-ink">
              WhatsApp
            </span>
            <span className="block text-[12px] text-ink-faint">
              {whatsapp ? "Chat with support" : "Link coming soon"}
            </span>
          </span>
        </a>

        <a
          href={telegram || undefined}
          target={telegram ? "_blank" : undefined}
          rel={telegram ? "noreferrer" : undefined}
          aria-disabled={!telegram}
          className={`ios-press flex items-center gap-3 rounded-2xl border border-line bg-bg-elevated px-4 py-4 ${
            telegram ? "" : "pointer-events-none opacity-60"
          }`}
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#29A9EB]/15 text-[#229ED9]">
            <Send size={20} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold text-ink">
              Telegram
            </span>
            <span className="block text-[12px] text-ink-faint">
              {telegram ? "Message the desk" : "Link coming soon"}
            </span>
          </span>
        </a>
      </div>
    </UserShell>
  );
}
