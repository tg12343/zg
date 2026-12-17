"use client";

import { AdminLoginPanel } from "@/components/superadmin/AdminLoginPanel";
import { SuperShell } from "@/components/superadmin/SuperShell";
import { useAppStore } from "@/lib/store";
import type { ReactNode } from "react";

export function AdminGate({ children }: { children: ReactNode }) {
  const session = useAppStore((s) => s.session);
  const authReady = useAppStore((s) => s.authReady);

  if (!authReady && !session) {
    return <AdminLoginPanel />;
  }

  if (!session || session.role !== "superadmin") {
    return <AdminLoginPanel />;
  }

  return <SuperShell>{children}</SuperShell>;
}
