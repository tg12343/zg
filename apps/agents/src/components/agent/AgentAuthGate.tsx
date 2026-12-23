"use client";

import { AgentLoginPanel } from "@/components/agent/AgentLoginPanel";
import { AgentShell } from "@/components/agent/AgentShell";
import { useAppStore } from "@/lib/store";
import type { ReactNode } from "react";

export function AgentAuthGate({ children }: { children: ReactNode }) {
  const session = useAppStore((s) => s.session);
  const authReady = useAppStore((s) => s.authReady);

  const ok =
    session &&
    (session.role === "agent" || session.role === "superadmin");

  if (!authReady) {
    return (
      <div className="flex min-h-full items-center justify-center bg-bg px-4">
        <p className="text-[13px] text-ink-soft">Loading desk…</p>
      </div>
    );
  }

  if (!ok) return <AgentLoginPanel />;
  return <AgentShell>{children}</AgentShell>;
}
