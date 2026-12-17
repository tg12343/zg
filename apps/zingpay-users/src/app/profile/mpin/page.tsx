"use client";

import { RequireAuth } from "@/components/auth/RequireAuth";
import { BackLink } from "@/components/user/BackLink";
import { UserShell } from "@/components/user/UserShell";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Input";
import { apiPatch } from "@/lib/api/client";
import { portalHref } from "@/lib/portals";
import { useAppStore } from "@/lib/store";
import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";

export default function MpinPage() {
  return (
    <RequireAuth roles={["user", "agent", "superadmin"]}>
      <MpinInner />
    </RequireAuth>
  );
}

function MpinInner() {
  const updateProfile = useAppStore((s) => s.updateProfile);
  const user = useAppStore(
    (s) => s.users.find((u) => u.id === s.session?.userId) ?? null,
  );
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  if (!user) {
    return (
      <UserShell title="MPIN">
        <p className="text-[13px] text-ink-soft">Account not found.</p>
      </UserShell>
    );
  }

  const hasPin = Boolean(user.mpin);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setDone("");
    setError("");
    if (!/^\d{4}$/.test(next)) {
      setError("MPIN must be 4 digits.");
      return;
    }
    if (next !== confirm) {
      setError("MPIN confirmation does not match.");
      return;
    }
    setBusy(true);
    const res = await apiPatch<{ hasMpin: boolean }>("/api/user/profile", {
      mpin: next,
      ...(hasPin ? { currentMpin: current } : {}),
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    updateProfile(user.id, { mpin: res.data.hasMpin ? "****" : undefined });
    setCurrent("");
    setNext("");
    setConfirm("");
    setDone("MPIN saved to your account.");
  };

  return (
    <UserShell title="MPIN">
      <BackLink href={portalHref("app", "/profile")} label="Profile" />
      <form
        onSubmit={onSubmit}
        className="glass-card space-y-3.5 rounded-[18px] p-4"
      >
        <p className="text-[13px] leading-relaxed text-ink-soft">
          {hasPin
            ? "A 4-digit MPIN is set. Enter it to replace the pin."
            : "Set a 4-digit MPIN stored securely on your account."}
        </p>
        {hasPin ? (
          <Field label="Current MPIN">
            <Input
              value={current}
              onChange={(e) =>
                setCurrent(e.target.value.replace(/\D/g, "").slice(0, 4))
              }
              inputMode="numeric"
              autoComplete="off"
              type={show ? "text" : "password"}
              placeholder="••••"
            />
          </Field>
        ) : null}
        <Field label="New MPIN" error={error || undefined}>
          <Input
            value={next}
            onChange={(e) =>
              setNext(e.target.value.replace(/\D/g, "").slice(0, 4))
            }
            inputMode="numeric"
            autoComplete="off"
            type={show ? "text" : "password"}
            placeholder="4 digits"
            right={
              <button
                type="button"
                className="text-ink-faint"
                onClick={() => setShow((value) => !value)}
                aria-label={show ? "Hide MPIN" : "Show MPIN"}
              >
                {show ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            }
          />
        </Field>
        <Field label="Confirm MPIN">
          <Input
            value={confirm}
            onChange={(e) =>
              setConfirm(e.target.value.replace(/\D/g, "").slice(0, 4))
            }
            inputMode="numeric"
            autoComplete="off"
            type={show ? "text" : "password"}
            placeholder="Repeat 4 digits"
          />
        </Field>
        {done ? (
          <p className="text-[13px] font-medium text-success" role="status">
            {done}
          </p>
        ) : null}
        <Button type="submit" disabled={busy} className="h-12 w-full text-[14px]">
          {busy ? "Saving…" : hasPin ? "Update MPIN" : "Save MPIN"}
        </Button>
      </form>
    </UserShell>
  );
}
