"use client";

import { AdminLoginPanel } from "@/components/superadmin/AdminLoginPanel";
import { SuperShell } from "@/components/superadmin/SuperShell";
import { useAppStore } from "@/lib/store";
import type { ReactNode } from "react";

export function AdminGate({ children }: { children: ReactNode }) {
  const session = useAppStore((s) => s.session);
  const authReady = useAppStore((s) => s.authReady);

  if (!authReady) {
    return (
      <div className="flex min-h-full items-center justify-center bg-bg px-4">
        <p className="text-[13px] text-ink-soft">Loading desk…</p>
      </div>
    );
  }

  if (!session || session.role !== "superadmin") {
    return <AdminLoginPanel />;
  }

  return <SuperShell>{children}</SuperShell>;
}
