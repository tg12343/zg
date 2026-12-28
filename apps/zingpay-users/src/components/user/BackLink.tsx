"use client";

import { ChevronLeft } from "lucide-react";
import Link from "next/link";

export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="ios-press mb-2.5 inline-flex min-h-11 items-center gap-0.5 rounded-full px-1 text-[12px] font-semibold text-ink-soft hover:text-ink"
    >
      <ChevronLeft size={16} />
      {label}
    </Link>
  );
}
