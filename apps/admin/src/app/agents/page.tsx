"use client";

import { PageIntro } from "@/components/superadmin/SuperShell";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Input";
import { apiGet, apiPost } from "@/lib/api/client";
import { cn } from "@/lib/cn";
import { formatWhen } from "@/lib/format";
import { portalHref } from "@/lib/portals";
import {
  ArrowUpRight,
  ChevronRight,
  Lock,
  Megaphone,
  Plus,
  Search,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";

type AgentRow = {
  id: string;
  username: string;
  name: string;
  invite_code: string;
  status: string;
  created_at: string;
  memberCount?: number;
  openOrders?: number;
  ad?: { title: string; status: string } | null;
};

function genPassword() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789@#";
  let out = "";
  for (let i = 0; i < 12; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function genUsername(name: string) {
  const base = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 10);
  const suffix = Math.floor(10 + Math.random() * 89);
  return `${base || "agent"}${suffix}`;
}

export default function AgentsPage() {
  const [agents, setAgents] = useState<AgentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState(() => genPassword());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [createdCreds, setCreatedCreds] = useState<{
    username: string;
    password: string;
    name: string;
  } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await apiGet<{ agents: AgentRow[] }>("/api/admin/agents");
    if (!res.ok) {
      setError(res.error);
      setAgents([]);
    } else {
      setAgents(res.data.agents);
      setError("");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return agents;
    return agents.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.username.toLowerCase().includes(q) ||
        a.invite_code.toLowerCase().includes(q),
    );
  }, [agents, query]);

  const openCreate = () => {
    setName("");
    setUsername("");
    setPassword(genPassword());
    setError("");
    setModalOpen(true);
  };

  const onCreate = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const user = username.trim() || genUsername(name);
    const pass = password.trim() || genPassword();
    const api = await apiPost<{ agent: AgentRow }>("/api/admin/agents", {
      name,
      username: user,
      password: pass,
    });
    setBusy(false);
    if (!api.ok) {
      setError(api.error);
      return;
    }
    setModalOpen(false);
    setCreatedCreds({
      username: api.data.agent.username,
      password: pass,
      name: api.data.agent.name,
    });
    await load();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <PageIntro
          title="Agents"
          lede="Desk accounts for ads, sell chat, and member books."
        />
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={portalHref("agent", "/", { absolute: true })}
            className="ios-press inline-flex min-h-8 items-center gap-1 rounded-lg border border-line px-2.5 text-[11px] font-semibold text-ink-soft"
          >
            Agent portal
            <ArrowUpRight size={11} />
          </a>
          <Button type="button" size="sm" onClick={openCreate}>
            <Plus size={13} />
            Create agent
          </Button>
        </div>
      </div>

      {error && !modalOpen ? (
        <p className="rounded-2xl bg-danger-soft px-3 py-2 text-[13px] font-medium text-danger">
          {error}
        </p>
      ) : null}

      {createdCreds ? (
        <div className="rounded-[16px] border border-accent/30 bg-accent-soft/50 px-4 py-3.5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-accent">
                Credentials — copy once
              </p>
              <p className="mt-1.5 text-[14px] font-semibold text-ink">
                {createdCreds.name}
              </p>
              <p className="mt-1 font-mono text-[13px] text-ink">
                {createdCreds.username} · {createdCreds.password}
              </p>
            </div>
            <button
              type="button"
              aria-label="Dismiss"
              className="ios-press inline-flex h-8 w-8 items-center justify-center rounded-full border border-line text-ink-soft"
              onClick={() => setCreatedCreds(null)}
            >
              <X size={14} />
            </button>
          </div>
        </div>
      ) : null}

      <div className="relative max-w-sm">
        <Search
          size={15}
          className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-faint"
        />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search agents"
          className="h-10 w-full rounded-xl border border-line bg-bg pr-3 pl-9 text-[13px] outline-none focus:border-accent/50"
        />
      </div>

      {loading ? (
        <p className="text-[13px] text-ink-soft">Loading…</p>
      ) : error ? null : filtered.length === 0 ? (
        <div className="rounded-[16px] border border-dashed border-line bg-bg-elevated px-4 py-12 text-center">
          <p className="text-[14px] font-semibold text-ink">
            {agents.length === 0 ? "No agents yet" : "No matching agents"}
          </p>
          <p className="mt-1 text-[12px] text-ink-soft">
            {agents.length === 0
              ? "Create a desk login to publish ads and take sell orders."
              : "Try a different name or username."}
          </p>
          {agents.length === 0 ? (
            <Button type="button" size="sm" className="mt-4" onClick={openCreate}>
              <Plus size={13} />
              Create agent
            </Button>
          ) : null}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((agent) => {
            const locked = agent.status === "locked";
            const adLive = agent.ad?.status === "active";
            return (
              <Link
                key={agent.id}
                href={`/agents/${agent.id}`}
                className="ios-press group flex min-h-[168px] flex-col rounded-[16px] border border-line bg-bg-elevated p-4 transition hover:border-accent/35 hover:ring-1 hover:ring-accent/15"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-navy font-display text-[15px] font-semibold text-white">
                      {(agent.name?.[0] || "A").toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-display text-[15px] font-semibold tracking-tight text-ink">
                        {agent.name}
                      </p>
                      <p className="truncate font-mono text-[11px] text-ink-faint">
                        @{agent.username}
                      </p>
                    </div>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em]",
                      locked
                        ? "bg-danger-soft text-danger"
                        : "bg-success-soft text-success",
                    )}
                  >
                    {locked ? "Held" : "Live"}
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2">
                  <Metric
                    icon={<Users size={12} />}
                    label="Members"
                    value={String(agent.memberCount ?? 0)}
                  />
                  <Metric
                    icon={<Megaphone size={12} />}
                    label="Ad"
                    value={adLive ? "On" : agent.ad ? "Off" : "—"}
                    tone={adLive ? "accent" : undefined}
                  />
                  <Metric
                    icon={<Lock size={12} />}
                    label="Open"
                    value={String(agent.openOrders ?? 0)}
                  />
                </div>

                <div className="mt-auto flex items-center justify-between pt-4">
                  <p className="text-[11px] text-ink-faint">
                    {agent.invite_code} · {formatWhen(agent.created_at)}
                  </p>
                  <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-accent opacity-80 group-hover:opacity-100">
                    Open <ChevronRight size={13} />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {modalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-navy/45 p-4 sm:items-center"
          role="dialog"
          aria-modal="true"
          onClick={() => !busy && setModalOpen(false)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-[20px] border border-line bg-bg-elevated shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-line px-4 py-3.5">
              <div>
                <p className="font-display text-[16px] font-semibold text-ink">
                  Create agent
                </p>
                <p className="text-[12px] text-ink-faint">
                  Username + password for the agent portal
                </p>
              </div>
              <button
                type="button"
                aria-label="Close"
                disabled={busy}
                className="ios-press inline-flex h-9 w-9 items-center justify-center rounded-full border border-line"
                onClick={() => setModalOpen(false)}
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={onCreate} className="space-y-3.5 px-4 py-4">
              <Field label="Display name">
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="North desk"
                  required
                  autoFocus
                />
              </Field>
              <Field label="Username" hint="Leave blank to auto-generate">
                <Input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="agent03"
                  autoComplete="off"
                />
              </Field>
              <Field label="Password">
                <div className="flex gap-2">
                  <Input
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="flex-1 font-mono text-[13px]"
                    autoComplete="new-password"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="soft"
                    className="shrink-0"
                    onClick={() => setPassword(genPassword())}
                  >
                    Generate
                  </Button>
                </div>
              </Field>
              {error ? (
                <p className="text-[13px] font-medium text-danger">{error}</p>
              ) : null}
              <div className="flex gap-2 pt-1">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="flex-1"
                  disabled={busy}
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  className="flex-1"
                  disabled={busy || !name.trim()}
                >
                  {busy ? "Saving…" : "Save agent"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Metric({
  icon,
  label,
  value,
  tone,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  tone?: "accent";
}) {
  return (
    <div className="rounded-[12px] bg-black/[0.03] px-2.5 py-2">
      <p className="flex items-center gap-1 text-[10px] font-medium text-ink-faint">
        {icon}
        {label}
      </p>
      <p
        className={cn(
          "mt-0.5 font-display text-[15px] font-semibold tabular-nums tracking-tight",
          tone === "accent" ? "text-accent" : "text-ink",
        )}
      >
        {value}
      </p>
    </div>
  );
}
