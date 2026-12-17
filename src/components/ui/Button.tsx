"use client";

import { cn } from "@/lib/cn";
import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "soft";

const styles: Record<Variant, string> = {
  primary:
    "bg-ink text-white hover:bg-ink/90 shadow-[0_8px_24px_-12px_rgba(10,10,10,0.45)]",
  secondary:
    "bg-accent text-white hover:bg-accent/90 shadow-[0_8px_24px_-12px_rgba(13,122,95,0.45)]",
  soft: "bg-accent-soft text-accent hover:bg-accent/15",
  ghost: "bg-transparent text-ink-soft hover:bg-black/[0.04] hover:text-ink",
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
        "ios-press inline-flex items-center justify-center gap-2 rounded-full px-4 py-2.5 text-[13px] font-semibold transition disabled:opacity-50",
        styles[variant],
        className,
      )}
      {...props}
    />
  );
}
