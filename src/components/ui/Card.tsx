import { cn } from "@/lib/cn";
import type { HTMLAttributes } from "react";

export function Card({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("glass-card rounded-[22px] p-4 sm:p-5", className)}
      {...props}
    />
  );
}

export function StatPill({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: string;
  tone?: "default" | "accent" | "warning" | "success";
}) {
  const tones = {
    default: "text-ink",
    accent: "text-accent",
    warning: "text-warning",
    success: "text-success",
  };
  return (
    <div className="glass-card rounded-2xl p-3.5">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
        {label}
      </p>
      <p className={cn("mt-1 font-display text-xl font-semibold tracking-tight", tones[tone])}>
        {value}
      </p>
    </div>
  );
}
