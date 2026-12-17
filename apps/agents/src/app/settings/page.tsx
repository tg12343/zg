"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { portalHref } from "@/lib/portals";

/** Platform settings moved to super admin; agent settings → My ad. */
export default function AgentSettingsRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace(portalHref("agent", "/ad"));
  }, [router]);
  return (
    <p className="px-4 py-8 text-[13px] text-ink-soft">
      Redirecting to My ad…
    </p>
  );
}
