"use client";

import {
  AgentPage,
  StatusBadge,
  formatInr,
  formatUsdt,
  formatWhen,
} from "@/components/agent/AgentShell";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Input";
import { apiGet, apiPatch } from "@/lib/api/client";
import { portalHref } from "@/lib/portals";
import { useAppStore } from "@/lib/store";
import type { User } from "@/lib/types";
import { ArrowLeft, Lock, Unlock } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

type Activity = {
  id: string;
  action: string;
  meta: string;
  actorRole: string;
  createdAt: string;
};

export default function UserDetailPage() {
  const params = useParams();
  const id = String(params?.id || "");
  const upsertUser = useAppStore((s) => s.upsertUser);
  const [user, setUser] = useState<User | null>(null);
  const [activity, setActivity] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [deltaUsdt, setDeltaUsdt] = useState("");
  const [deltaInr, setDeltaInr] = useState("");
  const [limit, setLimit] = useState("");
  const [saving, setSaving] = useState(false);
  const [memberOrders, setMemberOrders] = useState<
    {
      id: string;
      amountUsdt: number;
      status: string;
      createdAt: string;
    }[]
  >([]);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError("");
    const [res, ordersRes] = await Promise.all([
      apiGet<{ user: User; activity: Activity[] }>(`/api/agent/users/${id}`),
      apiGet<{
        orders: {
          id: string;
          userId: string;
          amountUsdt: number;
          status: string;
          createdAt: string;
        }[];
      }>("/api/agent/sell-orders"),
    ]);
    setLoading(false);
    if (!res.ok) {
      setError(res.error);
      setUser(null);
      return;
    }
    setUser(res.data.user);
    setActivity(res.data.activity || []);
    setName(res.data.user.name);
    setLimit(
      res.data.user.withdrawalLimitUsdt != null
        ? String(res.data.user.withdrawalLimitUsdt)
        : "",
    );
    upsertUser(res.data.user);
    if (ordersRes.ok) {
      setMemberOrders(
        ordersRes.data.orders.filter((o) => o.userId === id).slice(0, 8),
      );
    }
  }, [id, upsertUser]);

  useEffect(() => {
    void load();
  }, [load]);

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    setError("");
    const body: Record<string, unknown> = { name: name.trim() };
    const dU = deltaUsdt.trim() === "" ? 0 : Number(deltaUsdt);
    const dI = deltaInr.trim() === "" ? 0 : Number(deltaInr);
    if (!Number.isFinite(dU) || !Number.isFinite(dI)) {
      setError("Enter valid balance changes.");
      setSaving(false);
      return;
    }
    if (dU !== 0) body.deltaUsdt = dU;
    if (dI !== 0) body.deltaInr = dI;
    if (limit.trim() === "") body.withdrawalLimitUsdt = null;
    else {
      const lim = Number(limit);
      if (!Number.isFinite(lim) || lim < 0) {
        setError("Limit must be 0 or more.");
        setSaving(false);
        return;
      }
      body.withdrawalLimitUsdt = lim;
    }

    const res = await apiPatch<{ user: User }>(
      `/api/agent/users/${user.id}`,
      body,
    );
    setSaving(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setUser(res.data.user);
    upsertUser(res.data.user);
    setDeltaUsdt("");
    setDeltaInr("");
    setEditing(false);
    void load();
  }

  async function toggleLock() {
    if (!user) return;
    const next = user.status === "locked" ? "active" : "locked";
    const res = await apiPatch<{ user: User }>(`/api/agent/users/${user.id}`, {
      status: next,
    });
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setUser(res.data.user);
    upsertUser(res.data.user);
  }

  if (loading) {
    return (
      <AgentPage title="Member">
        <div className="rounded-[18px] border border-line bg-bg-elevated px-5 py-14 text-center text-[13px] text-ink-soft">
          Loading…
        </div>
      </AgentPage>
    );
  }

  if (!user) {
    return (
      <AgentPage title="Member">
        <p className="text-[13px] text-danger">{error || "User not found."}</p>
        <Link
          href={portalHref("agent", "/users")}
          className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-semibold text-accent"
        >
          <ArrowLeft size={14} /> Users
        </Link>
      </AgentPage>
    );
  }

  const bank = user.bank;
  const methods = user.paymentMethods || [];

  return (
    <AgentPage
      title={user.name || "Member"}
      subtitle={user.phone}
      action={
        <Link
          href={portalHref("agent", "/users")}
          className="ios-press inline-flex h-10 items-center gap-1.5 rounded-full border border-line px-3 text-[12px] font-semibold text-ink-soft"
        >
          <ArrowLeft size={14} /> Back
        </Link>
      }
    >
      {error ? (
        <p className="rounded-2xl bg-danger-soft px-3 py-2 text-[13px] font-medium text-danger">
          {error}
        </p>
      ) : null}

      <section className="rounded-[18px] border border-line bg-bg-elevated p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <StatusBadge status={user.status} />
              <span className="text-[11px] uppercase tracking-[0.12em] text-ink-faint">
                {user.inviteCode}
              </span>
            </div>
            {user.email ? (
              <p className="mt-2 text-[13px] text-ink-soft">{user.email}</p>
            ) : null}
            <p className="mt-1 text-[11px] text-ink-faint">
              Joined {formatWhen(user.createdAt)}
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2">
          <Metric label="USDT" value={formatUsdt(user.balanceUsdt)} />
          <Metric label="INR" value={formatInr(user.balanceInr)} />
          <Metric
            label="Limit"
            value={
              user.withdrawalLimitUsdt != null
                ? formatUsdt(user.withdrawalLimitUsdt)
                : "—"
            }
          />
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <Button type="button" variant="soft" onClick={() => setEditing((v) => !v)}>
            {editing ? "Close edit" : "Edit"}
          </Button>
          <Button
            type="button"
            variant={user.status === "locked" ? "soft" : "danger"}
            onClick={() => void toggleLock()}
          >
            {user.status === "locked" ? <Unlock size={14} /> : <Lock size={14} />}
            {user.status === "locked" ? "Unlock" : "Lock"}
          </Button>
        </div>

        {editing ? (
          <form onSubmit={saveEdit} className="mt-4 space-y-3 border-t border-line pt-4">
            <Field label="Name">
              <Input value={name} onChange={(e) => setName(e.target.value)} required />
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="USDT ±">
                <Input
                  inputMode="decimal"
                  value={deltaUsdt}
                  onChange={(e) => setDeltaUsdt(e.target.value)}
                  placeholder="0"
                />
              </Field>
              <Field label="INR ±">
                <Input
                  inputMode="decimal"
                  value={deltaInr}
                  onChange={(e) => setDeltaInr(e.target.value)}
                  placeholder="0"
                />
              </Field>
            </div>
            <Field label="Withdrawal limit (USDT)">
              <Input
                inputMode="decimal"
                value={limit}
                onChange={(e) => setLimit(e.target.value)}
                placeholder="Empty = none"
              />
            </Field>
            <Button type="submit" disabled={saving} className="w-full">
              {saving ? "Saving…" : "Save changes"}
            </Button>
          </form>
        ) : null}
      </section>

      <section className="rounded-[18px] border border-line bg-bg-elevated p-4">
        <h2 className="font-display text-[15px] font-semibold tracking-tight text-ink">
          Profile
        </h2>
        <dl className="mt-3 space-y-2.5 text-[13px]">
          <Row label="Phone" value={user.phone || "—"} />
          <Row label="Email" value={user.email || "—"} />
          <Row label="Invite" value={user.inviteCode || "—"} />
          <Row label="Referred by" value={user.referredBy || "—"} />
        </dl>
      </section>

      <section className="rounded-[18px] border border-line bg-bg-elevated p-4">
        <h2 className="font-display text-[15px] font-semibold tracking-tight text-ink">
          Bank
        </h2>
        {bank && (bank.holderName || bank.accountNumber || bank.ifsc) ? (
          <dl className="mt-3 space-y-2.5 text-[13px]">
            <Row label="Name" value={bank.holderName || "—"} />
            <Row label="Account" value={bank.accountNumber || "—"} />
            <Row label="IFSC" value={bank.ifsc || "—"} />
            <Row label="Bank" value={bank.bankName || "—"} />
          </dl>
        ) : (
          <p className="mt-3 text-[13px] text-ink-soft">No bank details on file.</p>
        )}
      </section>

      <section className="rounded-[18px] border border-line bg-bg-elevated p-4">
        <h2 className="font-display text-[15px] font-semibold tracking-tight text-ink">
          Payment methods
        </h2>
        {methods.length === 0 ? (
          <p className="mt-3 text-[13px] text-ink-soft">None added.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {methods.map((m) => (
              <li
                key={m.id}
                className="rounded-2xl bg-black/[0.03] px-3 py-2.5 text-[13px]"
              >
                <p className="font-semibold capitalize text-ink">{m.kind}</p>
                <p className="mt-0.5 tabular-nums text-ink-soft">
                  {m.upiId || m.accountNumber || m.holderName || "—"}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-[18px] border border-line bg-bg-elevated p-4">
        <h2 className="font-display text-[15px] font-semibold tracking-tight text-ink">
          Sell chats
        </h2>
        {memberOrders.length === 0 ? (
          <p className="mt-3 text-[13px] text-ink-soft">No sell orders with you yet.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {memberOrders.map((o) => (
              <li key={o.id}>
                <Link
                  href={portalHref("agent", `/orders/${o.id}`)}
                  className="ios-press flex items-center justify-between rounded-2xl bg-black/[0.03] px-3 py-2.5"
                >
                  <div>
                    <p className="text-[13px] font-semibold tabular-nums text-ink">
                      {formatUsdt(o.amountUsdt)}
                    </p>
                    <p className="text-[11px] text-ink-faint">
                      {o.status} · {formatWhen(o.createdAt)}
                    </p>
                  </div>
                  <span className="text-[12px] font-semibold text-accent">Chat</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-[18px] border border-line bg-bg-elevated p-4">
        <h2 className="font-display text-[15px] font-semibold tracking-tight text-ink">
          Activity
        </h2>
        {activity.length === 0 ? (
          <p className="mt-3 text-[13px] text-ink-soft">No activity yet.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {activity.map((row) => (
              <li
                key={row.id}
                className="flex items-start justify-between gap-3 rounded-2xl bg-black/[0.03] px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-ink">{row.action}</p>
                  {row.meta ? (
                    <p className="mt-0.5 truncate text-[11px] text-ink-faint">
                      {row.meta}
                    </p>
                  ) : null}
                </div>
                <p className="shrink-0 text-[11px] tabular-nums text-ink-faint">
                  {formatWhen(row.createdAt)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </AgentPage>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-black/[0.03] px-3 py-2.5">
      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
        {label}
      </p>
      <p className="mt-0.5 text-[13px] font-semibold tabular-nums text-ink">
        {value}
      </p>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-ink-faint">{label}</dt>
      <dd className="text-right font-medium tabular-nums text-ink">{value}</dd>
    </div>
  );
}
