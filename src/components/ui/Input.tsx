"use client";

import { cn } from "@/lib/cn";
import type { InputHTMLAttributes, ReactNode } from "react";

export function Field({
  label,
  children,
  hint,
  error,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
  error?: string;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="text-[12px] font-semibold tracking-wide text-ink-soft uppercase">
        {label}
      </span>
      {children}
      {hint ? <span className="block text-[12px] text-ink-faint">{hint}</span> : null}
      {error ? <span className="block text-[12px] font-medium text-danger">{error}</span> : null}
    </label>
  );
}

export function Input({
  className,
  left,
  right,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & {
  left?: ReactNode;
  right?: ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-2xl border border-line bg-white/90 px-3.5 py-3 shadow-[0_1px_0_rgba(255,255,255,0.9)_inset] focus-within:border-accent/40 focus-within:ring-4 focus-within:ring-accent/10",
        className,
      )}
    >
      {left}
      <input
        className="min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-ink-faint"
        {...props}
      />
      {right}
    </div>
  );
}
