"use client";

import { RequireAuth } from "@/components/auth/RequireAuth";
import { BackLink } from "@/components/user/BackLink";
import { UserShell } from "@/components/user/UserShell";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Input";
import { prettyPhone } from "@/lib/format";
import { useAppStore } from "@/lib/store";
import { useState } from "react";

export default function EditProfilePage() {
  return (
    <RequireAuth roles={["user", "admin", "superadmin"]}>
      <EditProfileInner />
    </RequireAuth>
  );
}

function EditProfileInner() {
  const updateProfile = useAppStore((s) => s.updateProfile);
  const user = useAppStore(
    (s) => s.users.find((u) => u.id === s.session?.userId) ?? null,
  );
  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  if (!user) {
    return (
      <UserShell title="Edit profile">
        <p className="text-[13px] text-ink-soft">Account not found.</p>
      </UserShell>
    );
  }

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setDone("");
    const nextName = name.trim();
    const nextEmail = email.trim();
    if (nextName.length < 2) {
      setError("Enter your name.");
      return;
    }
    if (nextEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
      setError("Enter a valid email or leave it blank.");
      return;
    }
    updateProfile(user.id, { name: nextName, email: nextEmail || undefined });
    setError("");
    setDone("Profile saved.");
  };

  return (
    <UserShell title="Edit profile">
      <BackLink href="/app/profile" label="Profile" />
      <form onSubmit={onSubmit} className="glass-card space-y-3.5 rounded-[22px] p-4">
        <Field label="Mobile">
          <Input value={prettyPhone(user.phone)} readOnly />
        </Field>
        <Field label="Full name" error={error || undefined}>
          <Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
        </Field>
        <Field label="Email" hint="Optional. Used for desk notices.">
          <Input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            inputMode="email"
            autoComplete="email"
            placeholder="name@email.com"
          />
        </Field>
        {done ? (
          <p className="text-[13px] font-medium text-success" role="status">
            {done}
          </p>
        ) : null}
        <Button type="submit" className="h-12 w-full text-[14px]">
          Save profile
        </Button>
      </form>
    </UserShell>
  );
}
