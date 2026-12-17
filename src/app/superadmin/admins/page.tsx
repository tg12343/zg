"use client";

import { PageIntro } from "@/components/superadmin/SuperShell";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field, Input } from "@/components/ui/Input";
import { cn } from "@/lib/cn";
import { useAppStore } from "@/lib/store";
import type { Role, User } from "@/lib/types";
import { useState, type FormEvent } from "react";

function digits(phone: string) {
  return phone.replace(/\D/g, "").slice(-10);
}

function RoleBadge({ role }: { role: Role }) {
  const styles: Record<Role, string> = {
    superadmin: "bg-accent text-white",
    admin: "bg-accent-soft text-accent",
    user: "bg-black/[0.04] text-ink-soft",
  };
  const label: Record<Role, string> = {
    superadmin: "Super admin",
    admin: "Admin",
    user: "User",
  };
  return (
    <span
      className={cn(
        "rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em]",
        styles[role],
      )}
    >
      {label[role]}
    </span>
  );
}

function RoleActions({
  user,
  onDone,
}: {
  user: User;
  onDone: (text: string) => void;
}) {
  const session = useAppStore((s) => s.session);
  const superCount = useAppStore(
    (s) => s.users.filter((u) => u.role === "superadmin").length,
  );
  const setUserRole = useAppStore((s) => s.setUserRole);
  const isSelf = session?.userId === user.id;

  if (isSelf) {
    return <span className="text-[12px] font-medium text-ink-faint">Signed in</span>;
  }

  if (user.role === "user") {
    return (
      <Button
        type="button"
        variant="secondary"
        onClick={() => {
          setUserRole(user.id, "admin");
          onDone(`${user.name} is now an admin.`);
        }}
      >
        Make admin
      </Button>
    );
  }

  if (user.role === "admin") {
    return (
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="secondary"
          onClick={() => {
            setUserRole(user.id, "superadmin");
            onDone(`${user.name} is now a super admin.`);
          }}
        >
          Promote to super
        </Button>
        <Button
          type="button"
          variant="danger"
          onClick={() => {
            if (!window.confirm(`Remove admin access for ${user.name}? They become a normal user.`)) {
              return;
            }
            setUserRole(user.id, "user");
            onDone(`${user.name} is now a user.`);
          }}
        >
          Revoke admin
        </Button>
      </div>
    );
  }

  if (superCount <= 1) {
    return <span className="text-[12px] font-medium text-ink-faint">Only super admin</span>;
  }

  return (
    <Button
      type="button"
      variant="danger"
      onClick={() => {
        if (!window.confirm(`Demote ${user.name} to admin?`)) return;
        setUserRole(user.id, "admin");
        onDone(`${user.name} is now an admin.`);
      }}
    >
      Demote to admin
    </Button>
  );
}

function PersonRow({ user, onDone }: { user: User; onDone: (text: string) => void }) {
  return (
    <div className="flex flex-col gap-3 border-t border-line py-4 first:border-t-0 first:pt-0">
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-display text-[15px] font-semibold text-ink">{user.name}</p>
        <RoleBadge role={user.role} />
        {user.status === "locked" ? (
          <span className="rounded-full bg-danger-soft px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-danger">
            Locked
          </span>
        ) : null}
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[13px] text-ink-soft">
          {user.phone}
          <span className="text-ink-faint"> · {user.inviteCode}</span>
        </p>
        <RoleActions user={user} onDone={onDone} />
      </div>
    </div>
  );
}

export default function SuperAdminsPage() {
  const users = useAppStore((s) => s.users);
  const register = useAppStore((s) => s.register);
  const setUserRole = useAppStore((s) => s.setUserRole);

  const [query, setQuery] = useState("");
  const [foundId, setFoundId] = useState<string | null>(null);
  const [searchError, setSearchError] = useState("");

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [createError, setCreateError] = useState("");

  const [notice, setNotice] = useState("");

  const found = users.find((u) => u.id === foundId) ?? null;
  const staff = users
    .filter((u) => u.role === "admin" || u.role === "superadmin")
    .slice()
    .sort((a, b) => {
      if (a.role !== b.role) return a.role === "superadmin" ? -1 : 1;
      return a.name.localeCompare(b.name);
    });

  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    setNotice("");
    const p = digits(query);
    if (p.length !== 10) {
      setFoundId(null);
      setSearchError("Enter a 10-digit mobile.");
      return;
    }
    const match = users.find((u) => u.phone === p);
    if (!match) {
      setFoundId(null);
      setSearchError("No account for that mobile. Create an admin with the form beside this one.");
      return;
    }
    setSearchError("");
    setFoundId(match.id);
  };

  const onCreate = (e: FormEvent) => {
    e.preventDefault();
    setNotice("");
    const p = digits(phone);
    if (!name.trim()) {
      setCreateError("Enter a name.");
      return;
    }
    if (p.length !== 10) {
      setCreateError("Enter a valid 10-digit mobile.");
      return;
    }
    if (password.length < 4) {
      setCreateError("Use at least 4 characters for the password.");
      return;
    }

    const existing = useAppStore.getState().users.find((u) => u.phone === p);
    if (existing) {
      setFoundId(existing.id);
      setQuery(p);
      if (existing.role === "user") {
        setUserRole(existing.id, "admin");
        setCreateError("");
        setNotice(`${existing.name} already had an account and is now an admin.`);
        return;
      }
      setCreateError(
        existing.role === "superadmin"
          ? `${existing.name} is already a super admin.`
          : `${existing.name} is already an admin.`,
      );
      return;
    }

    const session = useAppStore.getState().session;
    const res = register({ phone: p, password, name: name.trim() });
    // register() signs in the new user. Put the operator session back before the role change.
    if (session) useAppStore.setState({ session });
    if (!res.ok) {
      setCreateError(res.message);
      return;
    }
    const created = useAppStore.getState().users.find((u) => u.phone === p);
    if (!created) {
      setCreateError("The account was created, but admin access could not be applied.");
      return;
    }
    setUserRole(created.id, "admin");
    setCreateError("");
    setNotice(`${created.name} was created as an admin.`);
    setName("");
    setPhone("");
    setPassword("");
    setFoundId(created.id);
  };

  return (
    <div className="rise space-y-5">
      <PageIntro
        title="Admins"
        lede="People with admin or super admin access. Find a mobile to change their role, or create a new admin account."
      />

      {notice ? (
        <p className="rounded-2xl bg-success-soft px-4 py-3 text-[13px] font-medium text-success">
          {notice}
        </p>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <p className="font-display text-[15px] font-semibold">Find by mobile</p>
          <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">
            Search any account, then promote a user or change an operator&apos;s role.
          </p>
          <form onSubmit={onSearch} className="mt-4 space-y-3">
            <Field label="Mobile" error={searchError}>
              <Input
                inputMode="numeric"
                autoComplete="off"
                placeholder="10-digit mobile"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </Field>
            <Button type="submit" variant="secondary" className="w-full">
              Find mobile
            </Button>
          </form>
          {found ? (
            <div className="mt-4">
              <PersonRow user={found} onDone={setNotice} />
            </div>
          ) : null}
        </Card>

        <Card>
          <p className="font-display text-[15px] font-semibold">Create admin</p>
          <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">
            New mobiles are registered as users, then granted the admin role. An existing mobile is promoted instead.
          </p>
          <form onSubmit={onCreate} autoComplete="off" className="mt-4 space-y-3">
            <Field label="Name">
              <Input
                autoComplete="off"
                placeholder="Operator name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </Field>
            <Field label="Mobile">
              <Input
                inputMode="numeric"
                autoComplete="off"
                placeholder="10-digit mobile"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </Field>
            <Field label="Password">
              <Input
                type="password"
                autoComplete="new-password"
                placeholder="At least 4 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </Field>
            {createError ? (
              <p className="text-[12px] font-medium text-danger">{createError}</p>
            ) : null}
            <Button type="submit" className="w-full">
              Create admin
            </Button>
          </form>
        </Card>
      </div>

      <Card>
        <div className="flex items-center justify-between gap-3">
          <p className="font-display text-[15px] font-semibold">Operators</p>
          <p className="text-[12px] font-semibold text-ink-faint">{staff.length}</p>
        </div>
        {staff.length === 0 ? (
          <p className="mt-3 text-[13px] text-ink-soft">No admin or super admin accounts yet.</p>
        ) : (
          <div className="mt-2">
            {staff.map((user) => (
              <PersonRow key={user.id} user={user} onDone={setNotice} />
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
