"use client";

import { RequireAuth } from "@/components/auth/RequireAuth";
import { BackLink } from "@/components/user/BackLink";
import { UserShell } from "@/components/user/UserShell";
import { cn } from "@/lib/cn";
import { Check } from "lucide-react";
import { useEffect, useState } from "react";
import { portalHref } from "@/lib/portals";

type Lang = "en" | "hi";
const KEY = "zingpay-lang";

const copy = {
  en: {
    title: "Language",
    lead: "Choose the language saved on this device.",
    saved: "English is saved on this device.",
    enName: "English",
    enHint: "Default interface",
    hiName: "हिन्दी",
    hiHint: "Hindi",
  },
  hi: {
    title: "भाषा",
    lead: "इस डिवाइस पर सहेजी जाने वाली भाषा चुनें।",
    saved: "हिन्दी इस डिवाइस पर सहेजी गई।",
    enName: "English",
    enHint: "अंग्रेज़ी",
    hiName: "हिन्दी",
    hiHint: "हिंदी इंटरफ़ेस",
  },
} as const;

export default function LanguagesPage() {
  return (
    <RequireAuth roles={["user", "agent", "superadmin"]}>
      <LanguagesInner />
    </RequireAuth>
  );
}

function LanguagesInner() {
  const [lang, setLang] = useState<Lang>("en");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(KEY);
    const next: Lang = saved === "hi" ? "hi" : "en";
    const t = window.setTimeout(() => {
      setLang(next);
      setReady(true);
      document.documentElement.setAttribute("lang", next === "hi" ? "hi" : "en");
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  const choose = (next: Lang) => {
    localStorage.setItem(KEY, next);
    document.documentElement.setAttribute("lang", next === "hi" ? "hi" : "en");
    setLang(next);
  };

  const text = copy[lang];

  return (
    <UserShell title={text.title}>
      <BackLink href={portalHref("app", "/profile")} label="Profile" />
      <p className="text-[13px] leading-relaxed text-ink-soft">{text.lead}</p>
      <div className="mt-4 space-y-3">
        {(
          [
            { id: "en" as const, name: text.enName, hint: text.enHint },
            { id: "hi" as const, name: text.hiName, hint: text.hiHint },
          ]
        ).map((option) => {
          const active = lang === option.id;
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => choose(option.id)}
              className={cn(
                "ios-press flex w-full items-center gap-3 rounded-[18px] border px-4 py-4 text-left",
                active
                  ? "border-accent bg-accent-soft"
                  : "glass-card border-transparent",
              )}
            >
              <span className="min-w-0 flex-1">
                <span className="block font-display text-[18px] font-semibold tracking-tight text-ink">
                  {option.name}
                </span>
                <span className="mt-0.5 block text-[12px] text-ink-soft">{option.hint}</span>
              </span>
              {active ? (
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent text-white">
                  <Check size={14} />
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
      {ready ? (
        <p className="mt-4 text-[12px] font-medium text-success" role="status">
          {text.saved}
        </p>
      ) : null}
    </UserShell>
  );
}
