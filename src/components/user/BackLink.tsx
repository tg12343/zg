"use client";

import { ChevronLeft } from "lucide-react";
import Link from "next/link";

export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="ios-press mb-3 inline-flex items-center gap-0.5 text-[13px] font-semibold text-ink-soft"
    >
      <ChevronLeft size={16} />
      {label}
    </Link>
  );
}
