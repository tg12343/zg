"use client";

import { AdminPage } from "@/components/admin/AdminShell";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field, Input } from "@/components/ui/Input";
import { useAppStore } from "@/lib/store";
import type { PlatformSettings } from "@/lib/types";
import { useEffect, useState } from "react";

type Draft = {
  usdtInrRate: string;
  inrOrderRatio: string;
  teamCommissionPercent: string;
  minInrDeposit: string;
  minUsdtDeposit: string;
  minSellUsdt: string;
  supportTelegram: string;
  supportWhatsapp: string;
  apkUrl: string;
  inrPresetAmounts: string;
};

function toDraft(settings: PlatformSettings): Draft {
  return {
    usdtInrRate: String(settings.usdtInrRate),
    inrOrderRatio: String(settings.inrOrderRatio),
    teamCommissionPercent: String(settings.teamCommissionPercent),
    minInrDeposit: String(settings.minInrDeposit),
    minUsdtDeposit: String(settings.minUsdtDeposit),
    minSellUsdt: String(settings.minSellUsdt),
    supportTelegram: settings.supportTelegram,
    supportWhatsapp: settings.supportWhatsapp,
    apkUrl: settings.apkUrl,
    inrPresetAmounts: settings.inrPresetAmounts.join(", "),
  };
}

function readNumber(raw: string) {
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

export default function SettingsPage() {
  const settings = useAppStore((s) => s.settings);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const [draft, setDraft] = useState<Draft>(() => toDraft(settings));
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setDraft(toDraft(settings));
  }, [settings]);

  function setField(key: keyof Draft, value: string) {
    setDraft((current) => ({ ...current, [key]: value }));
    setSaved(false);
    setError("");
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const usdtInrRate = readNumber(draft.usdtInrRate);
    const inrOrderRatio = readNumber(draft.inrOrderRatio);
    const teamCommissionPercent = readNumber(draft.teamCommissionPercent);
    const minInrDeposit = readNumber(draft.minInrDeposit);
    const minUsdtDeposit = readNumber(draft.minUsdtDeposit);
    const minSellUsdt = readNumber(draft.minSellUsdt);
    const presets = draft.inrPresetAmounts
      .split(/[,\s]+/)
      .filter(Boolean)
      .map((part) => Number(part));

    if (
      usdtInrRate === null ||
      usdtInrRate <= 0 ||
      inrOrderRatio === null ||
      inrOrderRatio <= 0 ||
      teamCommissionPercent === null ||
      teamCommissionPercent < 0 ||
      minInrDeposit === null ||
      minInrDeposit < 0 ||
      minUsdtDeposit === null ||
      minUsdtDeposit < 0 ||
      minSellUsdt === null ||
      minSellUsdt < 0
    ) {
      setError("Check rates, the commission percent, and minimums.");
      setSaved(false);
      return;
    }
    if (presets.length === 0 || presets.some((n) => !Number.isFinite(n) || n <= 0)) {
      setError("INR presets need one or more amounts above 0.");
      setSaved(false);
      return;
    }

    updateSettings({
      usdtInrRate,
      inrOrderRatio,
      teamCommissionPercent,
      minInrDeposit,
      minUsdtDeposit,
      minSellUsdt,
      supportTelegram: draft.supportTelegram.trim(),
      supportWhatsapp: draft.supportWhatsapp.trim(),
      apkUrl: draft.apkUrl.trim(),
      inrPresetAmounts: presets,
    });
    setError("");
    setSaved(true);
  }

  return (
    <AdminPage
      eyebrow="Platform"
      title="Settings"
      subtitle="Rate, team commission, deposit minimums, support links, the APK, and INR amount chips."
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <Card>
          <p className="font-display text-[16px] font-semibold">Rates and limits</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="USDT / INR rate" hint="Rupees credited per 1 USDT.">
              <Input
                inputMode="decimal"
                value={draft.usdtInrRate}
                onChange={(e) => setField("usdtInrRate", e.target.value)}
              />
            </Field>
            <Field label="INR order ratio">
              <Input
                inputMode="decimal"
                value={draft.inrOrderRatio}
                onChange={(e) => setField("inrOrderRatio", e.target.value)}
              />
            </Field>
            <Field label="Team commission %" hint="Percent shared with the upline.">
              <Input
                inputMode="decimal"
                value={draft.teamCommissionPercent}
                onChange={(e) => setField("teamCommissionPercent", e.target.value)}
              />
            </Field>
            <Field label="Minimum INR deposit">
              <Input
                inputMode="decimal"
                value={draft.minInrDeposit}
                onChange={(e) => setField("minInrDeposit", e.target.value)}
              />
            </Field>
            <Field label="Minimum USDT deposit">
              <Input
                inputMode="decimal"
                value={draft.minUsdtDeposit}
                onChange={(e) => setField("minUsdtDeposit", e.target.value)}
              />
            </Field>
            <Field label="Minimum sell USDT">
              <Input
                inputMode="decimal"
                value={draft.minSellUsdt}
                onChange={(e) => setField("minSellUsdt", e.target.value)}
              />
            </Field>
          </div>
        </Card>

        <Card>
          <p className="font-display text-[16px] font-semibold">Support and app</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Telegram">
              <Input
                value={draft.supportTelegram}
                onChange={(e) => setField("supportTelegram", e.target.value)}
                spellCheck={false}
              />
            </Field>
            <Field label="WhatsApp">
              <Input
                value={draft.supportWhatsapp}
                onChange={(e) => setField("supportWhatsapp", e.target.value)}
                spellCheck={false}
              />
            </Field>
            <Field label="APK URL" hint="Download link used on the public site.">
              <Input
                value={draft.apkUrl}
                onChange={(e) => setField("apkUrl", e.target.value)}
                spellCheck={false}
              />
            </Field>
            <Field label="INR presets" hint="Comma-separated amounts, such as 1000, 2000, 5000.">
              <Input
                value={draft.inrPresetAmounts}
                onChange={(e) => setField("inrPresetAmounts", e.target.value)}
              />
            </Field>
          </div>
        </Card>

        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" variant="secondary">
            Save settings
          </Button>
          {error ? <span className="text-[12px] font-medium text-danger">{error}</span> : null}
          {!error && saved ? (
            <span className="text-[12px] font-semibold text-accent">Settings saved.</span>
          ) : null}
        </div>
      </form>
    </AdminPage>
  );
}
