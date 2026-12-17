"use client";

import { AdminPage } from "@/components/admin/AdminShell";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field, Input } from "@/components/ui/Input";
import { useAppStore } from "@/lib/store";
import type { PlatformSettings } from "@/lib/types";
import { useEffect, useState } from "react";

type GatewayDraft = Pick<
  PlatformSettings,
  "trc20Address" | "bep20Address" | "trc20QrUrl" | "bep20QrUrl"
>;

export default function GatewaysPage() {
  const settings = useAppStore((s) => s.settings);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const [draft, setDraft] = useState<GatewayDraft>({
    trc20Address: settings.trc20Address,
    bep20Address: settings.bep20Address,
    trc20QrUrl: settings.trc20QrUrl,
    bep20QrUrl: settings.bep20QrUrl,
  });
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setDraft({
      trc20Address: settings.trc20Address,
      bep20Address: settings.bep20Address,
      trc20QrUrl: settings.trc20QrUrl,
      bep20QrUrl: settings.bep20QrUrl,
    });
  }, [settings]);

  function setField(key: keyof GatewayDraft, value: string) {
    setDraft((current) => ({ ...current, [key]: value }));
    setSaved(false);
    setError("");
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trc20Address.trim() || !draft.bep20Address.trim()) {
      setError("Both receive addresses are required.");
      setSaved(false);
      return;
    }
    updateSettings({
      trc20Address: draft.trc20Address.trim(),
      bep20Address: draft.bep20Address.trim(),
      trc20QrUrl: draft.trc20QrUrl.trim(),
      bep20QrUrl: draft.bep20QrUrl.trim(),
    });
    setError("");
    setSaved(true);
  }

  return (
    <AdminPage
      eyebrow="Wallets"
      title="Gateways"
      subtitle="Receive addresses and QR images shown when members deposit USDT."
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="grid gap-4 lg:grid-cols-2">
          <GatewayCard
            title="TRC20"
            address={draft.trc20Address}
            qrUrl={draft.trc20QrUrl}
            onAddress={(value) => setField("trc20Address", value)}
            onQr={(value) => setField("trc20QrUrl", value)}
          />
          <GatewayCard
            title="BEP20"
            address={draft.bep20Address}
            qrUrl={draft.bep20QrUrl}
            onAddress={(value) => setField("bep20Address", value)}
            onQr={(value) => setField("bep20QrUrl", value)}
          />
        </div>
        <div className="flex items-center gap-3">
          <Button type="submit" variant="secondary">
            Save gateways
          </Button>
          {error ? <span className="text-[12px] font-medium text-danger">{error}</span> : null}
          {!error && saved ? (
            <span className="text-[12px] font-semibold text-accent">Gateways saved.</span>
          ) : null}
        </div>
      </form>
    </AdminPage>
  );
}

function GatewayCard({
  title,
  address,
  qrUrl,
  onAddress,
  onQr,
}: {
  title: string;
  address: string;
  qrUrl: string;
  onAddress: (value: string) => void;
  onQr: (value: string) => void;
}) {
  return (
    <Card className="space-y-4">
      <p className="font-display text-[16px] font-semibold">{title}</p>
      <Field label="Receive address">
        <Input value={address} onChange={(e) => onAddress(e.target.value)} spellCheck={false} />
      </Field>
      <Field label="QR image URL" hint="Shown next to the address on the deposit screen.">
        <Input
          value={qrUrl}
          onChange={(e) => onQr(e.target.value)}
          spellCheck={false}
          placeholder="https://"
        />
      </Field>
      <QrPreview url={qrUrl} label={`${title} QR`} />
    </Card>
  );
}

function QrPreview({ url, label }: { url: string; label: string }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [url]);
  if (!url.startsWith("http") || failed) return null;
  return (
    <img
      src={url}
      alt={label}
      className="h-28 w-28 rounded-2xl border border-line bg-white object-contain p-1"
      onError={() => setFailed(true)}
    />
  );
}
