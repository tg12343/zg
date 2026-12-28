"use client";

import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { formatUsdt } from "@/lib/format";
import { ArrowRight, Check, Pencil, Plus, Trash2, Trophy, X } from "lucide-react";
import {
  useEffect,
  useRef,
  type TextareaHTMLAttributes,
} from "react";

export type ContestDraft = {
  active: boolean;
  title: string;
  headline: string;
  body: string;
  popupTitle: string;
  popupBody: string;
  prizeUsdt: string;
  rules: string;
};

function weekLabel() {
  const now = new Date();
  const ist = new Date(now.getTime() + (5 * 60 + 30) * 60 * 1000);
  const weekday = ist.getUTCDay();
  const daysFromMonday = weekday === 0 ? 6 : weekday - 1;
  const start = new Date(
    Date.UTC(
      ist.getUTCFullYear(),
      ist.getUTCMonth(),
      ist.getUTCDate() - daysFromMonday,
    ),
  );
  const end = new Date(start.getTime() + 6 * 24 * 60 * 60 * 1000);
  const opts: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  };
  return `${start.toLocaleDateString("en-IN", opts)} – ${end.toLocaleDateString("en-IN", opts)}`;
}

function AutoArea({
  value,
  className,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  return (
    <textarea
      {...props}
      ref={ref}
      rows={1}
      value={value}
      className={cn(
        "block w-full resize-none overflow-hidden bg-transparent outline-none ring-0",
        "rounded-md px-0.5 placeholder:text-current/40 focus:bg-white/70",
        className,
      )}
    />
  );
}

function InlineCopy({
  editing,
  as = "span",
  className,
  value,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & {
  editing: boolean;
  as?: "span" | "p";
}) {
  const text = String(value ?? "");
  if (!editing) {
    const Tag = as;
    return <Tag className={className}>{text}</Tag>;
  }
  return <AutoArea value={text} className={className} {...props} />;
}

function EditFab({
  editing,
  onClick,
  light = false,
}: {
  editing: boolean;
  onClick: () => void;
  light?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={editing ? "Done editing" : "Edit"}
      className={cn(
        "ios-press absolute right-2 top-2 z-10 flex h-11 w-11 items-center justify-center rounded-full border shadow-sm",
        light
          ? "border-white/15 bg-white/10 text-white"
          : "border-line bg-bg-elevated text-ink",
      )}
    >
      {editing ? <Check size={16} /> : <Pencil size={16} />}
    </button>
  );
}

export function ContestVisualEditor({
  draft,
  editing,
  busy,
  error,
  notice,
  onEditingChange,
  onChange,
  onSave,
  onDiscard,
}: {
  draft: ContestDraft;
  editing: boolean;
  busy: boolean;
  error: string;
  notice: string;
  onEditingChange: (next: boolean) => void;
  onChange: <K extends keyof ContestDraft>(key: K, value: ContestDraft[K]) => void;
  onSave: () => void;
  onDiscard: () => void;
}) {
  const range = weekLabel();
  const prize = Number(draft.prizeUsdt);
  const rules = draft.rules.split(/\r?\n/).map((line) => line.trimEnd());
  const ruleLines = rules.length > 0 ? rules : [""];

  useEffect(() => {
    if (!editing) return;
    const field = document.querySelector<HTMLTextAreaElement>(
      '[aria-label="Home headline"]',
    );
    field?.focus();
  }, [editing]);

  const setRule = (index: number, value: string) => {
    const next = [...ruleLines];
    next[index] = value;
    onChange("rules", next.join("\n"));
  };

  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-display text-[15px] font-semibold">Weekly contest</p>
          <p className="mt-0.5 text-[12px] leading-relaxed text-ink-faint">
            Tap the pencil on the banner to edit this week’s copy in place.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onChange("active", !draft.active)}
          className={cn(
            "ios-press inline-flex min-h-11 shrink-0 items-center rounded-full px-3.5 text-[11px] font-semibold",
            draft.active
              ? "bg-accent-soft text-accent"
              : "bg-black/[0.05] text-ink-soft",
          )}
        >
          {draft.active ? "Live" : "Paused"}
        </button>
      </div>

      <div
        className={cn(
          "relative overflow-hidden rounded-[16px] border px-3.5 py-3.5",
          draft.active
            ? "border-accent/25 bg-accent-soft"
            : "border-line bg-bg-muted",
        )}
      >
        <EditFab
          editing={editing}
          onClick={() => onEditingChange(!editing)}
        />
        <div className="flex items-start gap-3 pr-10">
          <span className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-navy text-accent">
            <Trophy size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-accent">
              <InlineCopy
                editing={editing}
                value={draft.title}
                maxLength={40}
                aria-label="Banner label"
                onChange={(e) => onChange("title", e.target.value)}
                className="min-w-[8rem] flex-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-accent"
              />
              <span>· {range}</span>
            </div>
            {editing ? (
              <AutoArea
                value={draft.headline}
                maxLength={140}
                aria-label="Home headline"
                onChange={(e) => onChange("headline", e.target.value)}
                className="mt-0.5 font-display text-[15px] font-semibold leading-snug tracking-tight text-ink"
              />
            ) : (
              <p className="mt-0.5 font-display text-[15px] font-semibold leading-snug tracking-tight text-ink">
                {draft.headline}
              </p>
            )}
            <InlineCopy
              editing={editing}
              as="p"
              value={draft.body}
              maxLength={180}
              aria-label="Home supporting line"
              onChange={(e) => onChange("body", e.target.value)}
              className="mt-1 text-[12px] leading-relaxed text-ink-soft"
            />
          </div>
          {!editing ? (
            <ArrowRight size={16} className="mt-2 shrink-0 text-accent" />
          ) : null}
        </div>
      </div>

      <div className="relative overflow-hidden rounded-[20px] border border-line bg-bg-elevated">
        <EditFab
          editing={editing}
          light
          onClick={() => onEditingChange(!editing)}
        />
        <div className="bg-navy px-5 pb-5 pt-6 text-white">
          <p className="pr-10 text-[10px] font-semibold uppercase tracking-[0.16em] text-accent">
            This week’s promo
          </p>
          <InlineCopy
            editing={editing}
            as="p"
            value={draft.popupTitle}
            maxLength={140}
            aria-label="Popup headline"
            onChange={(e) => onChange("popupTitle", e.target.value)}
            className="mt-2 pr-10 font-display text-[1.25rem] font-semibold leading-tight tracking-tight text-white focus:bg-white/10"
          />
          <InlineCopy
            editing={editing}
            as="p"
            value={draft.popupBody}
            maxLength={280}
            aria-label="Popup supporting line"
            onChange={(e) => onChange("popupBody", e.target.value)}
            className="mt-2 text-[13px] leading-relaxed text-white/65 focus:bg-white/10"
          />
        </div>
        <div className="px-5 py-4">
          <p className="text-[10px] font-medium text-ink-faint">Prize</p>
          {editing ? (
            <div className="mt-1 flex items-baseline gap-1">
              <input
                inputMode="decimal"
                value={draft.prizeUsdt}
                aria-label="Prize USDT"
                onChange={(e) => onChange("prizeUsdt", e.target.value)}
                className="w-28 rounded-md bg-accent-soft px-1 font-display text-[1.15rem] font-semibold tabular-nums text-ink outline-none"
              />
              <span className="font-display text-[1.15rem] font-semibold text-ink">
                USDT
              </span>
            </div>
          ) : (
            <p className="mt-1 font-display text-[1.15rem] font-semibold tabular-nums text-ink">
              {formatUsdt(Number.isFinite(prize) ? prize : 0)}
            </p>
          )}
        </div>
      </div>

      <div className="relative rounded-[14px] border border-line bg-bg-elevated px-4 py-3.5">
        <EditFab
          editing={editing}
          onClick={() => onEditingChange(!editing)}
        />
        <InlineCopy
          editing={editing}
          as="p"
          value={draft.title}
          maxLength={40}
          aria-label="Contest page label"
          onChange={(e) => onChange("title", e.target.value)}
          className="pr-10 text-[10px] font-semibold uppercase tracking-[0.16em] text-accent"
        />
        <InlineCopy
          editing={editing}
          as="p"
          value={draft.headline}
          maxLength={140}
          aria-label="Contest page headline"
          onChange={(e) => onChange("headline", e.target.value)}
          className="mt-2 pr-10 font-display text-[1.2rem] font-semibold leading-tight tracking-tight text-ink"
        />
        <p className="mt-3 text-[13px] font-semibold text-ink">How it works</p>
        <ol className="mt-2 space-y-2.5">
          {ruleLines.map((rule, index) => (
            <li
              key={`rule-${index}`}
              className="flex items-start gap-2.5 text-[13px] leading-relaxed text-ink-soft"
            >
              <span className="font-semibold tabular-nums text-ink">
                {index + 1}.
              </span>
              {editing ? (
                <AutoArea
                  value={rule}
                  aria-label={`Contest rule ${index + 1}`}
                  onChange={(e) => setRule(index, e.target.value)}
                  className="min-w-0 flex-1 bg-bg px-1 text-[13px] text-ink focus:bg-white"
                />
              ) : (
                <span>{rule}</span>
              )}
              {editing && ruleLines.length > 1 ? (
                <button
                  type="button"
                  aria-label={`Remove rule ${index + 1}`}
                  onClick={() =>
                    onChange(
                      "rules",
                      ruleLines.filter((_, i) => i !== index).join("\n"),
                    )
                  }
                  className="ios-press flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-faint"
                >
                  <Trash2 size={14} />
                </button>
              ) : null}
            </li>
          ))}
        </ol>
        {editing ? (
          <button
            type="button"
            onClick={() =>
              onChange("rules", `${draft.rules.replace(/\s+$/, "")}\n`)
            }
            className="mt-3 inline-flex min-h-11 items-center gap-1 text-[12px] font-semibold text-accent"
          >
            <Plus size={14} />
            Add rule
          </button>
        ) : null}
      </div>

      {error ? (
        <p className="text-[12px] font-medium text-danger">{error}</p>
      ) : null}
      {notice ? (
        <p className="text-[12px] font-medium text-success">{notice}</p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button type="button" disabled={busy} onClick={onSave}>
          {busy ? "Saving…" : "Save contest"}
        </Button>
        {editing ? (
          <Button
            type="button"
            variant="ghost"
            onClick={() => onEditingChange(false)}
          >
            <X size={14} />
            Done
          </Button>
        ) : (
          <Button
            type="button"
            variant="soft"
            onClick={() => onEditingChange(true)}
          >
            <Pencil size={14} />
            Edit banner
          </Button>
        )}
        <Button type="button" variant="ghost" onClick={onDiscard}>
          Discard
        </Button>
      </div>
    </div>
  );
}
