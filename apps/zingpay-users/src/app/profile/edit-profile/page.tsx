"use client";

import { RequireAuth } from "@/components/auth/RequireAuth";
import { BackLink } from "@/components/user/BackLink";
import { UserShell } from "@/components/user/UserShell";
import { Button } from "@/components/ui/Button";
import { apiPatch } from "@/lib/api/client";
import { prettyPhone } from "@/lib/format";
import { fileToCompressedDataUrl } from "@/lib/image";
import { portalHref } from "@/lib/portals";
import { useAppStore } from "@/lib/store";
import { Camera } from "lucide-react";
import { useRef, useState } from "react";

export default function EditProfilePage() {
  return (
    <RequireAuth roles={["user", "agent", "superadmin"]}>
      <EditProfileInner />
    </RequireAuth>
  );
}

function EditProfileInner() {
  const updateProfile = useAppStore((s) => s.updateProfile);
  const user = useAppStore(
    (s) => s.users.find((u) => u.id === s.session?.userId) ?? null,
  );
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  if (!user) {
    return (
      <UserShell title="Profile">
        <p className="text-[13px] text-ink-soft">Account not found.</p>
      </UserShell>
    );
  }

  const initial = (user.name.trim()[0] || "Z").toUpperCase();

  const onPickPhoto = async (file: File | null) => {
    if (!file) return;
    setBusy(true);
    setError("");
    setDone("");
    try {
      const avatarUrl = await fileToCompressedDataUrl(file, {
        maxEdge: 512,
        quality: 0.72,
        maxBytes: 160_000,
      });
      const res = await apiPatch<{ avatarUrl?: string }>(
        "/api/user/profile",
        { avatarUrl },
      );
      if (!res.ok) {
        setError(res.error);
        return;
      }
      updateProfile(user.id, {
        avatarUrl: res.data.avatarUrl || avatarUrl,
      });
      setDone("Photo saved to your account.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save photo.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <UserShell title="Profile">
      <BackLink href={portalHref("app", "/profile")} label="Profile" />
      <div className="space-y-4 rounded-2xl border border-line bg-bg-elevated p-4">
        <div className="flex flex-col items-center gap-3 py-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => fileRef.current?.click()}
            className="ios-press relative"
            aria-label="Upload profile photo"
          >
            {user.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={user.avatarUrl}
                alt=""
                className="h-24 w-24 rounded-full object-cover"
              />
            ) : (
              <span className="flex h-24 w-24 items-center justify-center rounded-full bg-accent-soft font-display text-3xl font-semibold text-accent">
                {initial}
              </span>
            )}
            <span className="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full bg-navy text-white">
              <Camera size={14} />
            </span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(e) => onPickPhoto(e.target.files?.[0] ?? null)}
          />
          <Button
            type="button"
            variant="soft"
            disabled={busy}
            onClick={() => fileRef.current?.click()}
          >
            {busy ? "Saving…" : user.avatarUrl ? "Change photo" : "Add photo"}
          </Button>
          <p className="max-w-[16rem] text-center text-[12px] text-ink-faint">
            Saved to Supabase on your profile (compressed under ~160 KB).
          </p>
        </div>

        <dl className="space-y-3 border-t border-line pt-4">
          <div>
            <dt className="text-[11px] font-medium text-ink-faint">Name</dt>
            <dd className="mt-0.5 text-[15px] font-semibold text-ink">
              {user.name}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] font-medium text-ink-faint">Mobile</dt>
            <dd className="mt-0.5 text-[15px] font-semibold text-ink">
              {prettyPhone(user.phone)}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] font-medium text-ink-faint">Email</dt>
            <dd className="mt-0.5 text-[15px] font-semibold text-ink">
              {user.email || "—"}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] font-medium text-ink-faint">
              Invite code
            </dt>
            <dd className="mt-0.5 font-display text-[15px] font-semibold tracking-wide text-ink">
              {user.inviteCode}
            </dd>
          </div>
        </dl>

        {error ? (
          <p className="text-[13px] font-medium text-danger" role="alert">
            {error}
          </p>
        ) : null}
        {done ? (
          <p className="text-[13px] font-medium text-success" role="status">
            {done}
          </p>
        ) : null}
      </div>
    </UserShell>
  );
}
