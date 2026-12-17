"use client";

import { portalHref } from "@/lib/portals";
import { useEffect } from "react";

/** System page removed from admin nav — redirect home. */
export default function SuperHealthRedirect() {
  useEffect(() => {
    window.location.replace(portalHref("admin", "/"));
  }, []);
  return (
    <p className="text-[13px] text-ink-soft">Redirecting to overview…</p>
  );
}
