"use client";

import { PageIntro } from "@/components/superadmin/SuperShell";
import { Button } from "@/components/ui/Button";
import { Card, StatPill } from "@/components/ui/Card";
import { Field, Input } from "@/components/ui/Input";
import { apiGet, apiPatch } from "@/lib/api/client";
import { cn } from "@/lib/cn";
import { formatInr, formatUsdt, formatWhen } from "@/lib/format";
import { portalHref } from "@/lib/portals";
import {
  ArrowLeft,
  ArrowUpRight,
  Copy,
  KeyRound,
  Lock,
  Unlock,
} from "lucide-react";
import Link from "next/link";
import { use, useCallback, useEffect, useState } from "react";

type AgentDetail = {
  agent: {
    id: string;
    username: string;
    name: string;
    status: string;
    createdAt: string;
    updatedAt: string;
  };
  ad: {
    title: string;
    body: string;
    status: string;
    minUsdt: number;
    maxUsdt: number;
    paymentMethodsLabel: string;
    priceInrPerUsdt: number | null;
    updatedAt: string;
  } | null;
  stats: {
    members: number;
    openOrders: number;
    disputedOrders: number;
    completedOrders: number;
    orderCount: number;
    displayOrderCount: number | null;
    completedUsdt: number;
    completedInr: number;
    bookUsdt: number;
    bookInr: number;
  };
  members: {
    id: string;
    name: string;
    phone: string;
    status: string;
    balanceUsdt: number;
    balanceInr: number;
    createdAt: string;
  }[];
  orders: {
    id: string;
    amountUsdt: number;
    amountInr: number;
    rate: number;
    status: string;
    userName?: string;
    userPhone?: string;
    createdAt: string;
  }[];
  audits: {
    id: string;
    title: string;
    by: string;
    action: string;
    createdAt: string;
  }[];
};

function genPassword() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789@#";
  let out = "";
  for (let i = 0; i < 12; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

const orderTone: Record<string, string> = {
  open: "bg-warning-soft text-warning",
  paid: "bg-accent-soft text-accent",
  completed: "bg-success-soft text-success",
  cancelled: "bg-black/[0.05] text-ink-soft",
  disputed: "bg-danger-soft text-danger",
};

export default function AgentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [data, setData] = useState<AgentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [editName, setEditName] = useState(false);
  const [name, setName] = useState("");
  const [tradeCount, setTradeCount] = useState("");
  const [newPass, setNewPass] = useState<string | null>(null);
  const [tab, setTab] = useState<"orders" | "members" | "activity">("orders");

  const load = useCallback(async () => {
    setLoading(true);
    const res = await apiGet<AgentDetail>(`/api/admin/agents/${id}`);
    if (!res.ok) {
      setError(res.error);
      setData(null);
    } else {
      setError("");
      setData(res.data);
      setName(res.data.agent.name);
      setTradeCount(
        res.data.stats.displayOrderCount == null
          ? ""
          : String(res.data.stats.displayOrderCount),
      );
    }
    setLoading(false);
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const patch = async (body: Record<string, unknown>) => {
    setBusy(true);
    setError("");
    setNotice("");
    const res = await apiPatch<{ agent: AgentDetail["agent"] }>(
      `/api/admin/agents/${id}`,
      body,
    );
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return false;
    }
    await load();
    return true;
  };

  const resetPassword = async () => {
    const pass = genPassword();
    const ok = await patch({ password: pass });
    if (ok) {
      setNewPass(pass);
      setNotice("Password reset. Copy it now — it won’t be shown again.");
    }
  };

  const toggleHold = async () => {
    if (!data) return;
    const next = data.agent.status === "locked" ? "active" : "locked";
    const ok = await patch({ status: next });
    if (ok) {
      setNotice(
        next === "locked"
          ? "Agent held (locked). They cannot sign in."
          : "Agent unlocked.",
      );
    }
  };

  const saveTradeCount = async () => {
    const raw = tradeCount.trim();
    const displayOrderCount = raw === "" ? null : Number(raw);
    if (
      displayOrderCount !== null &&
      (!Number.isInteger(displayOrderCount) ||
        displayOrderCount < 0 ||
        displayOrderCount > 999999)
    ) {
      setError("Enter a whole trade count, or leave it blank to use live orders.");
      return;
    }
    const ok = await patch({ displayOrderCount });
    if (ok) {
      setNotice(
        displayOrderCount == null
          ? "Sell desk now shows the live order count."
          : `Sell desk now shows ${displayOrderCount} trades.`,
      );
    }
  };

  const saveName = async () => {
    if (!name.trim()) return;
    const ok = await patch({ name: name.trim() });
    if (ok) {
      setEditName(false);
      setNotice("Display name updated.");
    }
  };

  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setNotice("Copied.");
    } catch {
      setNotice("Could not copy.");
    }
  };

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <Link
          href="/agents"
          className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-accent"
        >
          <ArrowLeft size={14} /> Agents
        </Link>
        <p className="text-[13px] text-ink-soft">Loading agent…</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="space-y-4">
        <Link
          href="/agents"
          className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-accent"
        >
          <ArrowLeft size={14} /> Agents
        </Link>
        <p className="text-[13px] font-medium text-danger">
          {error || "Agent not found."}
        </p>
      </div>
    );
  }

  const { agent, ad, stats, members, orders, audits } = data;
  const held = agent.status === "locked";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link
            href="/agents"
            className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-accent"
          >
            <ArrowLeft size={14} /> Agents
          </Link>
          <PageIntro
            title={agent.name}
            lede={`@${agent.username}`}
          />
        </div>
        <span
          className={cn(
            "rounded-md px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em]",
            held ? "bg-danger-soft text-danger" : "bg-success-soft text-success",
          )}
        >
          {held ? "Held" : "Active"}
        </span>
      </div>

      {error ? (
        <p className="rounded-2xl bg-danger-soft px-3 py-2 text-[13px] font-medium text-danger">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="rounded-2xl bg-success-soft px-3 py-2 text-[13px] font-medium text-success">
          {notice}
        </p>
      ) : null}

      {newPass ? (
        <Card className="border-accent/30 bg-accent-soft/40">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-accent">
            New password
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <code className="rounded-lg bg-bg px-3 py-2 font-mono text-[14px] text-ink">
              {newPass}
            </code>
            <Button
              type="button"
              size="sm"
              variant="soft"
              onClick={() => void copy(newPass)}
            >
              <Copy size={12} /> Copy
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setNewPass(null)}
            >
              Dismiss
            </Button>
          </div>
        </Card>
      ) : null}

      <section className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <StatPill label="Members" value={String(stats.members)} />
        <StatPill
          label="Open sells"
          value={String(stats.openOrders)}
          tone={stats.openOrders > 0 ? "warning" : "default"}
        />
        <StatPill
          label="Completed USDT"
          value={formatUsdt(stats.completedUsdt)}
          tone="accent"
        />
        <StatPill label="Book USDT" value={formatUsdt(stats.bookUsdt)} />
      </section>

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="space-y-3.5 lg:col-span-2">
          <p className="font-display text-[15px] font-semibold text-ink">
            Account
          </p>

          {editName ? (
            <div className="space-y-2">
              <Field label="Display name">
                <Input value={name} onChange={(e) => setName(e.target.value)} />
              </Field>
              <div className="flex gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  disabled={busy}
                  onClick={() => void saveName()}
                >
                  Save
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setEditName(false);
                    setName(agent.name);
                  }}
                >
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <dl className="space-y-2 text-[12px]">
              <Row label="Name" value={agent.name} />
              <Row label="Username" value={`@${agent.username}`} mono />
              <Row label="Joined" value={formatWhen(agent.createdAt)} />
              <Row
                label="Completed INR"
                value={formatInr(stats.completedInr)}
              />
              <Row label="Book INR" value={formatInr(stats.bookInr)} />
              <Row label="Live orders" value={String(stats.orderCount ?? 0)} />
              <Row
                label="Trades shown"
                value={
                  stats.displayOrderCount == null
                    ? "Live count"
                    : String(stats.displayOrderCount)
                }
              />
            </dl>
          )}

          <div className="space-y-2 border-t border-line pt-3">
            <Field
              label="Trades on sell desk"
              hint="Shown on member ads. Leave blank to use the live order count."
            >
              <Input
                inputMode="numeric"
                value={tradeCount}
                onChange={(e) => setTradeCount(e.target.value)}
                placeholder={String(stats.orderCount ?? 0)}
              />
            </Field>
            <Button
              type="button"
              size="sm"
              disabled={busy}
              onClick={() => void saveTradeCount()}
            >
              Save trade count
            </Button>
          </div>

          <div className="flex flex-wrap gap-1.5 border-t border-line pt-3">
            {!editName ? (
              <Button
                type="button"
                size="sm"
                variant="soft"
                onClick={() => setEditName(true)}
              >
                Edit name
              </Button>
            ) : null}
            <Button
              type="button"
              size="sm"
              variant="soft"
              disabled={busy}
              onClick={() => void resetPassword()}
            >
              <KeyRound size={12} />
              Reset password
            </Button>
            <Button
              type="button"
              size="sm"
              variant={held ? "secondary" : "danger"}
              disabled={busy}
              onClick={() => void toggleHold()}
            >
              {held ? <Unlock size={12} /> : <Lock size={12} />}
              {held ? "Release" : "Hold"}
            </Button>
            <a
              href={portalHref("agent", "/", { absolute: true })}
              className="ios-press inline-flex min-h-8 items-center gap-1 rounded-lg border border-line px-2.5 text-[11px] font-semibold text-ink-soft"
            >
              Open portal
              <ArrowUpRight size={11} />
            </a>
          </div>
        </Card>

        <Card className="lg:col-span-3">
          <p className="font-display text-[15px] font-semibold text-ink">
            Live ad
          </p>
          {!ad ? (
            <p className="mt-3 text-[13px] text-ink-soft">
              No ad published yet. Agent creates it in Ads.
            </p>
          ) : (
            <div className="mt-3 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-[15px] font-semibold text-ink">{ad.title}</p>
                  {ad.body ? (
                    <p className="mt-1 text-[13px] text-ink-soft">{ad.body}</p>
                  ) : null}
                </div>
                <span
                  className={cn(
                    "rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase",
                    ad.status === "active"
                      ? "bg-accent-soft text-accent"
                      : "bg-black/[0.05] text-ink-soft",
                  )}
                >
                  {ad.status}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Mini
                  label="Rate"
                  value={
                    ad.priceInrPerUsdt != null
                      ? formatInr(ad.priceInrPerUsdt)
                      : "Platform"
                  }
                />
                <Mini label="Min" value={`${ad.minUsdt} USDT`} />
                <Mini label="Max" value={`${ad.maxUsdt} USDT`} />
                <Mini label="Updated" value={formatWhen(ad.updatedAt)} />
              </div>
              <p className="text-[12px] text-ink-faint">
                Payments: {ad.paymentMethodsLabel || "—"}
              </p>
            </div>
          )}
        </Card>
      </div>

      <Card>
        <div className="flex gap-1 overflow-x-auto rounded-lg bg-black/[0.04] p-1">
          {(
            [
              { id: "orders" as const, label: "Orders", count: orders.length },
              {
                id: "members" as const,
                label: "Members",
                count: members.length,
              },
              {
                id: "activity" as const,
                label: "Activity",
                count: audits.length,
              },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                "ios-press inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-md px-3 text-[11px] font-semibold",
                tab === t.id ? "bg-white text-ink shadow-sm" : "text-ink-soft",
              )}
            >
              {t.label}
              <span
                className={cn(
                  "tabular-nums",
                  tab === t.id ? "text-ink-faint" : "text-ink-faint/80",
                )}
              >
                {t.count}
              </span>
            </button>
          ))}
        </div>

        <div className="mt-3">
          {tab === "orders" ? (
            orders.length === 0 ? (
              <p className="text-[13px] text-ink-soft">No sell orders yet.</p>
            ) : (
              <ul className="divide-y divide-line">
                {orders.map((o) => (
                  <li
                    key={o.id}
                    className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[13px] font-semibold text-ink">
                          {o.userName || o.userPhone || "Member"}
                        </p>
                        <span
                          className={cn(
                            "rounded-md px-1.5 py-0.5 text-[10px] font-semibold capitalize",
                            orderTone[o.status] ||
                              "bg-black/[0.05] text-ink-soft",
                          )}
                        >
                          {o.status}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-ink-faint">
                        {formatWhen(o.createdAt)} · {formatInr(o.rate)}/USDT
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-[13px] font-semibold tabular-nums">
                        {formatUsdt(o.amountUsdt)}
                      </p>
                      <p className="text-[11px] tabular-nums text-ink-soft">
                        {formatInr(o.amountInr)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )
          ) : null}

          {tab === "members" ? (
            members.length === 0 ? (
              <p className="text-[13px] text-ink-soft">No members on this desk.</p>
            ) : (
              <ul className="divide-y divide-line">
                {members.map((m) => (
                  <li
                    key={m.id}
                    className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div>
                      <p className="text-[13px] font-semibold text-ink">
                        {m.name || "Member"}
                      </p>
                      <p className="text-[11px] text-ink-faint">
                        {m.phone} · {m.status} · {formatWhen(m.createdAt)}
                      </p>
                    </div>
                    <div className="text-right text-[12px] tabular-nums text-ink-soft">
                      <p>{formatUsdt(m.balanceUsdt)}</p>
                      <p>{formatInr(m.balanceInr)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )
          ) : null}

          {tab === "activity" ? (
            audits.length === 0 ? (
              <p className="text-[13px] text-ink-soft">No activity yet.</p>
            ) : (
              <ul className="divide-y divide-line">
                {audits.map((a) => (
                  <li
                    key={a.id}
                    className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold text-ink">
                        {a.title}
                      </p>
                      <p className="text-[11px] text-ink-faint">{a.by}</p>
                    </div>
                    <time className="shrink-0 text-[11px] tabular-nums text-ink-faint">
                      {formatWhen(a.createdAt)}
                    </time>
                  </li>
                ))}
              </ul>
            )
          ) : null}
        </div>
      </Card>

      {stats.disputedOrders > 0 ? (
        <p className="text-[12px] font-medium text-danger">
          {stats.disputedOrders} disputed order
          {stats.disputedOrders === 1 ? "" : "s"} — review under Orders.
        </p>
      ) : null}
    </div>
  );
}

function Row({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-ink-faint">{label}</dt>
      <dd
        className={cn(
          "text-right font-medium text-ink",
          mono && "font-mono text-[11px]",
        )}
      >
        {value}
      </dd>
    </div>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[10px] bg-black/[0.03] px-2.5 py-2">
      <p className="text-[10px] font-medium text-ink-faint">{label}</p>
      <p className="mt-0.5 truncate text-[12px] font-semibold text-ink">
        {value}
      </p>
    </div>
  );
}
