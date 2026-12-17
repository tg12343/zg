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
      <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-faint">
        {label}
      </span>
      {children}
      {hint ? (
        <span className="block text-[11px] leading-snug text-ink-faint">
          {hint}
        </span>
      ) : null}
      {error ? (
        <span className="block text-[12px] font-medium text-danger" role="alert">
          {error}
        </span>
      ) : null}
    </label>
  );
}

/** Soft focus like Details textarea — border only, matching rounded cell. */
const inputShell =
  "flex min-h-10 items-center gap-2 rounded-xl border border-line bg-bg px-3 transition focus-within:border-accent/50";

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
    <div data-no-focus-ring className={cn(inputShell, className)}>
      {left}
      <input
        className="min-w-0 flex-1 bg-transparent py-2 text-[13px] text-ink outline-none placeholder:text-ink-faint"
        {...props}
      />
      {right}
    </div>
  );
}

export const fieldControlClass =
  "w-full rounded-xl border border-line bg-bg px-3 py-2.5 text-[13px] text-ink outline-none transition placeholder:text-ink-faint focus:border-accent/50";
