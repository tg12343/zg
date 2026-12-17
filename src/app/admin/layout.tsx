import { AdminShell } from "@/components/admin/AdminShell";
import { RequireAuth } from "@/components/auth/RequireAuth";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "DoingPay Admin",
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <RequireAuth roles={["admin", "superadmin"]}>
      <AdminShell>{children}</AdminShell>
    </RequireAuth>
  );
}
