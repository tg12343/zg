import { cn } from "@/lib/cn";
import type { HTMLAttributes } from "react";

export function Card({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-[18px] border border-line bg-bg-elevated p-4 sm:p-5",
        className,
      )}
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
    <div className="rounded-[16px] border border-line bg-bg-elevated p-3.5">
      <p className="text-[11px] font-medium text-ink-faint">{label}</p>
      <p
        className={cn(
          "mt-1.5 font-display text-[1.15rem] font-semibold tracking-tight tabular-nums",
          tones[tone],
        )}
      >
        {value}
      </p>
    </div>
  );
}
