"use client";

import { cn } from "@/lib/cn";
import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "soft";

const styles: Record<Variant, string> = {
  primary:
    "bg-navy text-white hover:bg-navy-elevated active:bg-navy focus-visible:ring-2 focus-visible:ring-accent/40",
  secondary:
    "bg-accent text-navy hover:bg-accent/90 active:bg-accent/85 focus-visible:ring-2 focus-visible:ring-navy/20",
  soft: "bg-accent-soft text-accent hover:bg-accent/15 active:bg-accent/20",
  ghost: "bg-transparent text-ink-soft hover:bg-bg-muted hover:text-ink",
  danger: "bg-danger-soft text-danger hover:bg-danger/15",
};

export function Button({
  className,
  variant = "primary",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      className={cn(
        "ios-press inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 py-2.5 text-[14px] font-semibold tracking-tight transition disabled:pointer-events-none disabled:opacity-45",
        styles[variant],
        className,
      )}
      {...props}
    />
  );
}
