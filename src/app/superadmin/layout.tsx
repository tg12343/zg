import { RequireAuth } from "@/components/auth/RequireAuth";
import { SuperShell } from "@/components/superadmin/SuperShell";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "DoingPay Super Admin",
  description: "Local control plane for roles, audits, platform settings, and store health.",
};

export default function SuperAdminLayout({ children }: { children: ReactNode }) {
  return (
    <RequireAuth roles={["superadmin"]}>
      <SuperShell>{children}</SuperShell>
    </RequireAuth>
  );
}
