"use client";

import { PageIntro } from "@/components/superadmin/SuperShell";
import { Button } from "@/components/ui/Button";
import { Card, StatPill } from "@/components/ui/Card";
import { Field, Input } from "@/components/ui/Input";
import { useAppStore } from "@/lib/store";
import type { PlatformSettings } from "@/lib/types";
import { AlertTriangle } from "lucide-react";
import { useState, type FormEvent } from "react";

type FormState = {
  usdtInrRate: string;
  inrOrderRatio: string;
  teamCommissionPercent: string;
  minInrDeposit: string;
  minUsdtDeposit: string;
  minSellUsdt: string;
  trc20Address: string;
  bep20Address: string;
  trc20QrUrl: string;
  bep20QrUrl: string;
  supportTelegram: string;
  supportWhatsapp: string;
  apkUrl: string;
  inrPresetAmounts: string;
};

function fromSettings(s: PlatformSettings): FormState {
  return {
    usdtInrRate: String(s.usdtInrRate),
    inrOrderRatio: String(s.inrOrderRatio),
    teamCommissionPercent: String(s.teamCommissionPercent),
    minInrDeposit: String(s.minInrDeposit),
    minUsdtDeposit: String(s.minUsdtDeposit),
    minSellUsdt: String(s.minSellUsdt),
    trc20Address: s.trc20Address,
    bep20Address: s.bep20Address,
    trc20QrUrl: s.trc20QrUrl,
    bep20QrUrl: s.bep20QrUrl,
    supportTelegram: s.supportTelegram,
    supportWhatsapp: s.supportWhatsapp,
    apkUrl: s.apkUrl,
    inrPresetAmounts: s.inrPresetAmounts.join(", "),
  };
}

type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

function readNumber(raw: string, label: string, min: number, exclusive: boolean): Parsed<number> {
  const n = Number(raw);
  if (!Number.isFinite(n)) return { ok: false, error: `${label} must be a number.` };
  if (exclusive ? n <= min : n < min) {
    return {
      ok: false,
      error: exclusive ? `${label} must be greater than ${min}.` : `${label} must be at least ${min}.`,
    };
  }
  return { ok: true, value: n };
}

function readText(raw: string, label: string): Parsed<string> {
  const value = raw.trim();
  if (!value) return { ok: false, error: `${label} is required.` };
  return { ok: true, value };
}

export default function SuperPlatformPage() {
  const settings = useAppStore((s) => s.settings);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const [form, setForm] = useState(() => fromSettings(useAppStore.getState().settings));
  const [armed, setArmed] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const set = (key: keyof FormState, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    setNotice("");
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setNotice("");
    if (!armed) {
      setError("Confirm the warning before saving.");
      return;
    }

    const rate = readNumber(form.usdtInrRate, "USDT / INR rate", 0, true);
    const ratio = readNumber(form.inrOrderRatio, "INR order ratio", 0, true);
    const commission = readNumber(form.teamCommissionPercent, "Team commission", 0, false);
    const minInr = readNumber(form.minInrDeposit, "Minimum INR deposit", 0, false);
    const minUsdt = readNumber(form.minUsdtDeposit, "Minimum USDT deposit", 0, false);
    const minSell = readNumber(form.minSellUsdt, "Minimum sell", 0, false);
    const trc20 = readText(form.trc20Address, "TRC20 address");
    const bep20 = readText(form.bep20Address, "BEP20 address");
    const trc20Qr = readText(form.trc20QrUrl, "TRC20 QR URL");
    const bep20Qr = readText(form.bep20QrUrl, "BEP20 QR URL");
    const telegram = readText(form.supportTelegram, "Telegram");
    const whatsapp = readText(form.supportWhatsapp, "WhatsApp");
    const apk = readText(form.apkUrl, "APK URL");
    const fields = [rate, ratio, commission, minInr, minUsdt, minSell, trc20, bep20, trc20Qr, bep20Qr, telegram, whatsapp, apk];
    const failed = fields.find((item) => !item.ok);
    if (failed && !failed.ok) {
      setError(failed.error);
      return;
    }
    if (!rate.ok || !ratio.ok || !commission.ok || !minInr.ok || !minUsdt.ok || !minSell.ok || !trc20.ok || !bep20.ok || !trc20Qr.ok || !bep20Qr.ok || !telegram.ok || !whatsapp.ok || !apk.ok) {
      return;
    }
    if (commission.value > 100) {
      setError("Team commission must be 100 or less.");
      return;
    }

    const presets = form.inrPresetAmounts
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean)
      .map(Number);
    if (presets.length === 0 || presets.some((n) => !Number.isFinite(n) || n <= 0)) {
      setError("INR presets must be positive numbers separated by commas.");
      return;
    }

    const patch: PlatformSettings = {
      usdtInrRate: rate.value,
      inrOrderRatio: ratio.value,
      teamCommissionPercent: commission.value,
      minInrDeposit: minInr.value,
      minUsdtDeposit: minUsdt.value,
      minSellUsdt: minSell.value,
      trc20Address: trc20.value,
      bep20Address: bep20.value,
      trc20QrUrl: trc20Qr.value,
      bep20QrUrl: bep20Qr.value,
      supportTelegram: telegram.value,
      supportWhatsapp: whatsapp.value,
      apkUrl: apk.value,
      inrPresetAmounts: presets,
    };
    updateSettings(patch);
    setError("");
    setArmed(false);
    setNotice("Platform settings saved on this browser.");
  };

  return (
    <div className="rise space-y-5">
      <PageIntro
        title="Platform"
        lede="Global settlement settings for this browser. Rates, commission, and the APK link below are the values currently in effect."
      />

      <section className="grid gap-3 sm:grid-cols-3">
        <StatPill label="USDT / INR rate" value={String(settings.usdtInrRate)} tone="accent" />
        <StatPill label="Team commission" value={`${settings.teamCommissionPercent}%`} tone="accent" />
        <StatPill label="INR order ratio" value={String(settings.inrOrderRatio)} />
      </section>

      <Card>
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-faint">APK URL</p>
        <p className="mt-1 break-all font-display text-lg font-semibold tracking-tight text-ink">
          {settings.apkUrl}
        </p>
      </Card>

      <Card className="ring-1 ring-danger/15">
        <div className="flex gap-3">
          <AlertTriangle className="mt-0.5 shrink-0 text-danger" size={18} />
          <div>
            <p className="text-[13px] font-semibold text-danger">Reset</p>
            <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
              Reset is local. These settings live in this browser under the key{" "}
              <code className="rounded-md bg-black/[0.04] px-1.5 py-0.5 font-mono text-[12px] text-ink">
                doingpay-store-v1
              </code>
              . Clear site data for this origin and reload to restore the seed defaults: USDT/INR 116,
              team commission 8%, INR order ratio 1.02, and APK path /doingpay.apk. Saving the form
              overwrites the live values immediately.
            </p>
          </div>
        </div>
      </Card>

      <Card>
        <form onSubmit={onSubmit} className="space-y-5">
          <div>
            <p className="font-display text-[15px] font-semibold">Rates and commission</p>
            <div className="mt-3 grid gap-4 sm:grid-cols-3">
              <Field label="USDT / INR rate" hint="Rupees per 1 USDT on new sell orders.">
                <Input
                  inputMode="decimal"
                  value={form.usdtInrRate}
                  onChange={(e) => set("usdtInrRate", e.target.value)}
                />
              </Field>
              <Field label="INR order ratio" hint="Multiplier applied to INR order pricing.">
                <Input
                  inputMode="decimal"
                  value={form.inrOrderRatio}
                  onChange={(e) => set("inrOrderRatio", e.target.value)}
                />
              </Field>
              <Field label="Team commission %" hint="Percent credited to the referrer.">
                <Input
                  inputMode="decimal"
                  value={form.teamCommissionPercent}
                  onChange={(e) => set("teamCommissionPercent", e.target.value)}
                />
              </Field>
            </div>
          </div>

          <div>
            <p className="font-display text-[15px] font-semibold">Limits</p>
            <div className="mt-3 grid gap-4 sm:grid-cols-3">
              <Field label="Minimum INR deposit">
                <Input
                  inputMode="decimal"
                  value={form.minInrDeposit}
                  onChange={(e) => set("minInrDeposit", e.target.value)}
                />
              </Field>
              <Field label="Minimum USDT deposit">
                <Input
                  inputMode="decimal"
                  value={form.minUsdtDeposit}
                  onChange={(e) => set("minUsdtDeposit", e.target.value)}
                />
              </Field>
              <Field label="Minimum sell USDT">
                <Input
                  inputMode="decimal"
                  value={form.minSellUsdt}
                  onChange={(e) => set("minSellUsdt", e.target.value)}
                />
              </Field>
            </div>
          </div>

          <div>
            <p className="font-display text-[15px] font-semibold">Wallets</p>
            <div className="mt-3 grid gap-4">
              <Field label="TRC20 address">
                <Input value={form.trc20Address} onChange={(e) => set("trc20Address", e.target.value)} />
              </Field>
              <Field label="TRC20 QR URL">
                <Input value={form.trc20QrUrl} onChange={(e) => set("trc20QrUrl", e.target.value)} />
              </Field>
              <Field label="BEP20 address">
                <Input value={form.bep20Address} onChange={(e) => set("bep20Address", e.target.value)} />
              </Field>
              <Field label="BEP20 QR URL">
                <Input value={form.bep20QrUrl} onChange={(e) => set("bep20QrUrl", e.target.value)} />
              </Field>
            </div>
          </div>

          <div>
            <p className="font-display text-[15px] font-semibold">Support and APK</p>
            <div className="mt-3 grid gap-4">
              <Field label="Support Telegram">
                <Input
                  value={form.supportTelegram}
                  onChange={(e) => set("supportTelegram", e.target.value)}
                />
              </Field>
              <Field label="Support WhatsApp">
                <Input
                  value={form.supportWhatsapp}
                  onChange={(e) => set("supportWhatsapp", e.target.value)}
                />
              </Field>
              <Field label="APK URL" hint="Path or absolute URL for the Android download.">
                <Input value={form.apkUrl} onChange={(e) => set("apkUrl", e.target.value)} />
              </Field>
              <Field label="INR preset amounts" hint="Comma-separated rupee amounts.">
                <Input
                  value={form.inrPresetAmounts}
                  onChange={(e) => set("inrPresetAmounts", e.target.value)}
                />
              </Field>
            </div>
          </div>

          <label className="flex items-start gap-3 rounded-2xl bg-warning-soft px-3.5 py-3 text-[13px] leading-relaxed text-warning">
            <input
              type="checkbox"
              checked={armed}
              onChange={(e) => setArmed(e.target.checked)}
              className="mt-0.5 accent-warning"
            />
            <span>
              I understand this updates the live rate, commission, wallet addresses, and APK link for
              everyone using this browser.
            </span>
          </label>

          {error ? <p className="text-[12px] font-medium text-danger">{error}</p> : null}
          {notice ? <p className="text-[12px] font-medium text-success">{notice}</p> : null}

          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="danger" disabled={!armed}>
              Save platform settings
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setForm(fromSettings(useAppStore.getState().settings));
                setError("");
                setNotice("");
                setArmed(false);
              }}
            >
              Discard edits
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
