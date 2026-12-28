"use client";

import {
  ContestVisualEditor,
  type ContestDraft,
} from "@/components/superadmin/ContestVisualEditor";
import { PageIntro } from "@/components/superadmin/SuperShell";
import { Button } from "@/components/ui/Button";
import { Card, StatPill } from "@/components/ui/Card";
import { Field, Input } from "@/components/ui/Input";
import { apiGet, apiPatch } from "@/lib/api/client";
import { AlertTriangle } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";

type ContestSettings = {
  active: boolean;
  title: string;
  headline: string;
  body: string;
  popupTitle: string;
  popupBody: string;
  prizeUsdt: number;
  rules: string[];
};

type ContestForm = ContestDraft;

function contestFormFrom(c: ContestSettings): ContestForm {
  return {
    active: c.active,
    title: c.title,
    headline: c.headline,
    body: c.body,
    popupTitle: c.popupTitle,
    popupBody: c.popupBody,
    prizeUsdt: String(c.prizeUsdt),
    rules: (c.rules || []).join("\n"),
  };
}

type Settings = {
  usdtInrRate: number;
  minUsdtDeposit: number;
  minSellUsdt: number;
  teamCommissionPercent: number;
  trc20Address: string;
  bep20Address: string;
  trc20QrUrl: string;
  bep20QrUrl: string;
  supportTelegram: string;
  supportWhatsapp: string;
  apkUrl: string;
};

type FormState = {
  usdtInrRate: string;
  minUsdtDeposit: string;
  minSellUsdt: string;
  teamCommissionPercent: string;
  trc20Address: string;
  bep20Address: string;
  trc20QrUrl: string;
  bep20QrUrl: string;
  supportTelegram: string;
  supportWhatsapp: string;
  apkUrl: string;
};

function fromSettings(s: Settings): FormState {
  return {
    usdtInrRate: String(s.usdtInrRate),
    minUsdtDeposit: String(s.minUsdtDeposit),
    minSellUsdt: String(s.minSellUsdt ?? 10),
    teamCommissionPercent: String(s.teamCommissionPercent ?? 3),
    trc20Address: s.trc20Address,
    bep20Address: s.bep20Address,
    trc20QrUrl: s.trc20QrUrl,
    bep20QrUrl: s.bep20QrUrl,
    supportTelegram: s.supportTelegram || "",
    supportWhatsapp: s.supportWhatsapp || "",
    apkUrl: s.apkUrl || "",
  };
}

const empty: FormState = {
  usdtInrRate: "90",
  minUsdtDeposit: "20",
  minSellUsdt: "10",
  teamCommissionPercent: "3",
  trc20Address: "",
  bep20Address: "",
  trc20QrUrl: "",
  bep20QrUrl: "",
  supportTelegram: "",
  supportWhatsapp: "",
  apkUrl: "",
};

export default function SuperPlatformPage() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [form, setForm] = useState<FormState>(empty);
  const [armed, setArmed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [contest, setContest] = useState<ContestSettings | null>(null);
  const [contestForm, setContestForm] = useState<ContestForm | null>(null);
  const [contestBusy, setContestBusy] = useState(false);
  const [contestError, setContestError] = useState("");
  const [contestNotice, setContestNotice] = useState("");
  const [contestEditing, setContestEditing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const [res, contestRes] = await Promise.all([
      apiGet<{ settings: Settings }>("/api/admin/settings"),
      apiGet<{ contest: ContestSettings }>("/api/admin/contest"),
    ]);
    if (!res.ok) {
      setError(res.error);
      setSettings(null);
    } else {
      setSettings(res.data.settings);
      setForm(fromSettings(res.data.settings));
      setError("");
    }
    if (!contestRes.ok) {
      setContestError(contestRes.error);
      setContest(null);
      setContestForm(null);
    } else {
      setContest(contestRes.data.contest);
      setContestForm(contestFormFrom(contestRes.data.contest));
      setContestError("");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const set = (key: keyof FormState, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    setNotice("");
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setNotice("");
    if (!armed) {
      setError("Confirm the warning before saving.");
      return;
    }

    const rate = Number(form.usdtInrRate);
    const min = Number(form.minUsdtDeposit);
    const minSell = Number(form.minSellUsdt);
    const commission = Number(form.teamCommissionPercent);
    if (!Number.isFinite(rate) || rate <= 0) {
      setError("USDT / INR rate must be greater than 0.");
      return;
    }
    if (!Number.isFinite(min) || min < 0) {
      setError("Minimum USDT deposit must be 0 or more.");
      return;
    }
    if (!Number.isFinite(minSell) || minSell < 0) {
      setError("Minimum sell USDT must be 0 or more.");
      return;
    }
    if (!Number.isFinite(commission) || commission < 0 || commission > 100) {
      setError("Team commission must be between 0 and 100%.");
      return;
    }

    setBusy(true);
    const res = await apiPatch<{ settings: Settings }>("/api/admin/settings", {
      usdtInrRate: rate,
      minUsdtDeposit: min,
      minSellUsdt: minSell,
      teamCommissionPercent: commission,
      trc20Address: form.trc20Address.trim(),
      bep20Address: form.bep20Address.trim(),
      trc20QrUrl: form.trc20QrUrl.trim(),
      bep20QrUrl: form.bep20QrUrl.trim(),
      supportTelegram: form.supportTelegram.trim(),
      supportWhatsapp: form.supportWhatsapp.trim(),
      apkUrl: form.apkUrl.trim(),
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }

    setSettings(res.data.settings);
    setForm(fromSettings(res.data.settings));
    setError("");
    setArmed(false);
    setNotice("Platform settings saved for all members.");
  };

  const setContestField = <K extends keyof ContestForm>(
    key: K,
    value: ContestForm[K],
  ) => {
    setContestForm((current) =>
      current ? { ...current, [key]: value } : current,
    );
    setContestNotice("");
  };

  const onSaveContest = async () => {
    if (!contestForm) return;
    const prize = Number(contestForm.prizeUsdt);
    if (!contestForm.title.trim()) {
      setContestError("Enter a contest label.");
      return;
    }
    if (!contestForm.headline.trim()) {
      setContestError("Enter the contest headline.");
      return;
    }
    if (!contestForm.popupTitle.trim()) {
      setContestError("Enter the popup headline.");
      return;
    }
    if (!Number.isFinite(prize) || prize < 0) {
      setContestError("Enter a valid contest prize.");
      return;
    }
    if (!contestForm.rules.trim()) {
      setContestError("Add at least one contest rule.");
      return;
    }

    setContestBusy(true);
    const res = await apiPatch<{ contest: ContestSettings }>(
      "/api/admin/contest",
      {
        active: contestForm.active,
        title: contestForm.title.trim(),
        headline: contestForm.headline.trim(),
        body: contestForm.body.trim(),
        popupTitle: contestForm.popupTitle.trim(),
        popupBody: contestForm.popupBody.trim(),
        prizeUsdt: prize,
        rules: contestForm.rules,
      },
    );
    setContestBusy(false);
    if (!res.ok) {
      setContestError(res.error);
      return;
    }
    setContest(res.data.contest);
    setContestForm(contestFormFrom(res.data.contest));
    setContestError("");
    setContestEditing(false);
    setContestNotice("Contest copy saved for all members.");
  };

  return (
    <div className="rise space-y-4">
      <PageIntro
        title="Platform"
        lede="Global USDT rate, weekly contest copy, deposit wallets, and support links."
      />

      {loading ? (
        <p className="text-[13px] text-ink-soft">Loading…</p>
      ) : error && !settings ? (
        <div className="rounded-[14px] border border-line bg-bg-elevated px-4 py-6">
          <p className="text-[13px] font-medium text-danger">{error}</p>
          <Button type="button" className="mt-3" onClick={() => void load()}>
            Retry
          </Button>
        </div>
      ) : (
        <>
          <section className="grid grid-cols-3 gap-2.5">
            <StatPill
              label="USDT / INR"
              value={settings ? String(settings.usdtInrRate) : "—"}
              tone="accent"
            />
            <StatPill
              label="Min deposit"
              value={settings ? String(settings.minUsdtDeposit) : "—"}
            />
            <StatPill
              label="Team %"
              value={
                settings
                  ? `${settings.teamCommissionPercent ?? 3}%`
                  : "—"
              }
              tone="accent"
            />
          </section>

          <Card>
            {contestForm ? (
              <ContestVisualEditor
                draft={contestForm}
                editing={contestEditing}
                busy={contestBusy}
                error={contestError}
                notice={contestNotice}
                onEditingChange={setContestEditing}
                onChange={setContestField}
                onSave={() => void onSaveContest()}
                onDiscard={() => {
                  if (contest) setContestForm(contestFormFrom(contest));
                  setContestError("");
                  setContestNotice("");
                  setContestEditing(false);
                }}
              />
            ) : (
              <p className="text-[13px] text-ink-soft">
                {contestError || "Contest copy is unavailable."}
              </p>
            )}
          </Card>

          <Card className="ring-1 ring-danger/15">
            <div className="flex gap-3">
              <AlertTriangle className="mt-0.5 shrink-0 text-danger" size={18} />
              <div>
                <p className="text-[13px] font-semibold text-danger">
                  Live settings
                </p>
                <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
                  Saving updates rate, commission, wallets, and support links for
                  every member immediately.
                </p>
              </div>
            </div>
          </Card>

          <Card>
            <form onSubmit={onSubmit} className="space-y-5">
              <div>
                <p className="font-display text-[15px] font-semibold">
                  Rate and limits
                </p>
                <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <Field label="USDT / INR rate" hint="Rupees per 1 USDT.">
                    <Input
                      inputMode="decimal"
                      value={form.usdtInrRate}
                      onChange={(e) => set("usdtInrRate", e.target.value)}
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
                  <Field
                    label="Team commission %"
                    hint="Credited to the inviter when a referred member deposit is approved."
                  >
                    <Input
                      inputMode="decimal"
                      value={form.teamCommissionPercent}
                      onChange={(e) =>
                        set("teamCommissionPercent", e.target.value)
                      }
                    />
                  </Field>
                </div>
              </div>

              <div>
                <p className="font-display text-[15px] font-semibold">
                  Deposit wallets
                </p>
                <div className="mt-3 grid gap-4">
                  <Field label="TRC20 address">
                    <Input
                      value={form.trc20Address}
                      onChange={(e) => set("trc20Address", e.target.value)}
                    />
                  </Field>
                  <Field label="TRC20 QR URL">
                    <Input
                      value={form.trc20QrUrl}
                      onChange={(e) => set("trc20QrUrl", e.target.value)}
                    />
                  </Field>
                  <Field label="BEP20 address">
                    <Input
                      value={form.bep20Address}
                      onChange={(e) => set("bep20Address", e.target.value)}
                    />
                  </Field>
                  <Field label="BEP20 QR URL">
                    <Input
                      value={form.bep20QrUrl}
                      onChange={(e) => set("bep20QrUrl", e.target.value)}
                    />
                  </Field>
                </div>
              </div>

              <div>
                <p className="font-display text-[15px] font-semibold">
                  Support and APK
                </p>
                <div className="mt-3 grid gap-4">
                  <Field
                    label="Support Telegram"
                    hint="Full URL or @username, e.g. https://t.me/zinggpay"
                  >
                    <Input
                      value={form.supportTelegram}
                      onChange={(e) => set("supportTelegram", e.target.value)}
                      placeholder="https://t.me/…"
                    />
                  </Field>
                  <Field
                    label="Support WhatsApp"
                    hint="Full URL or phone with country code, e.g. +62…"
                  >
                    <Input
                      value={form.supportWhatsapp}
                      onChange={(e) => set("supportWhatsapp", e.target.value)}
                      placeholder="https://wa.me/…"
                    />
                  </Field>
                  <Field label="APK download URL">
                    <Input
                      value={form.apkUrl}
                      onChange={(e) => set("apkUrl", e.target.value)}
                      placeholder="https://…/zingpay.apk"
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
                  I understand this updates live platform settings for all
                  members.
                </span>
              </label>

              {error ? (
                <p className="text-[12px] font-medium text-danger">{error}</p>
              ) : null}
              {notice ? (
                <p className="text-[12px] font-medium text-success">{notice}</p>
              ) : null}

              <div className="flex flex-wrap gap-2">
                <Button type="submit" variant="danger" disabled={!armed || busy}>
                  {busy ? "Saving…" : "Save platform settings"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    if (settings) setForm(fromSettings(settings));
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
        </>
      )}
    </div>
  );
}
