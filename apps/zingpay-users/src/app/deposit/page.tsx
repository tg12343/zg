"use client";

import { RequireAuth } from "@/components/auth/RequireAuth";
import { UserShell } from "@/components/user/UserShell";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Input";
import { apiGet, apiPost } from "@/lib/api/client";
import { cn } from "@/lib/cn";
import { normalizeTxRef, resolveDepositWallet } from "@/lib/deposit";
import { copyText, formatUsdt, formatWhen } from "@/lib/format";
import { fileToCompressedDataUrl } from "@/lib/image";
import { portalHref } from "@/lib/portals";
import { useAppStore } from "@/lib/store";
import type { Deposit } from "@/lib/types";
import { Check, Copy, ImagePlus, MessageSquare, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

const networks = ["TRC20", "BEP20"] as const;

type LiveSettings = {
  usdtInrRate: number;
  minUsdtDeposit: number;
  trc20Address: string;
  bep20Address: string;
  trc20QrUrl: string;
  bep20QrUrl: string;
};

export default function DepositPage() {
  return (
    <RequireAuth roles={["user", "agent", "superadmin"]}>
      <DepositInner />
    </RequireAuth>
  );
}

function DepositInner() {
  const updateSettings = useAppStore((s) => s.updateSettings);
  const user = useAppStore(
    (s) => s.users.find((u) => u.id === s.session?.userId) ?? null,
  );
  const [live, setLive] = useState<LiveSettings | null>(null);
  const [settingsError, setSettingsError] = useState("");
  const [network, setNetwork] = useState<(typeof networks)[number]>("TRC20");
  const [amount, setAmount] = useState("");
  const [txHash, setTxHash] = useState("");
  const [screenshot, setScreenshot] = useState<string>("");
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [doneId, setDoneId] = useState("");
  const [copied, setCopied] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [recent, setRecent] = useState<Deposit[]>([]);
  const lock = useRef(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const loadRecent = async () => {
    const res = await apiGet<{ deposits: Deposit[] }>("/api/deposits");
    if (res.ok) setRecent(res.data.deposits.slice(0, 5));
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [settingsRes] = await Promise.all([
        apiGet<{ settings: LiveSettings }>("/api/settings"),
        loadRecent(),
      ]);
      if (cancelled) return;
      if (!settingsRes.ok) {
        setSettingsError(settingsRes.error);
        return;
      }
      setSettingsError("");
      setLive(settingsRes.data.settings);
      updateSettings({
        usdtInrRate: settingsRes.data.settings.usdtInrRate,
        minUsdtDeposit: settingsRes.data.settings.minUsdtDeposit,
        trc20Address: settingsRes.data.settings.trc20Address,
        bep20Address: settingsRes.data.settings.bep20Address,
        trc20QrUrl: settingsRes.data.settings.trc20QrUrl,
        bep20QrUrl: settingsRes.data.settings.bep20QrUrl,
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [updateSettings]);

  if (!user) {
    return (
      <UserShell title="Deposit">
        <p className="text-[13px] text-ink-soft">Account not found.</p>
      </UserShell>
    );
  }

  if (!live) {
    return (
      <UserShell title="Deposit">
        <div className="rounded-2xl border border-line bg-bg-elevated px-4 py-8">
          <p className="text-[13px] text-ink-soft">
            {settingsError || "Loading desk rate and wallet…"}
          </p>
          {settingsError ? (
            <Button
              type="button"
              className="mt-3"
              onClick={() => window.location.reload()}
            >
              Try again
            </Button>
          ) : null}
        </div>
      </UserShell>
    );
  }

  const minDeposit = live.minUsdtDeposit;
  const rate = live.usdtInrRate;
  const wallet = resolveDepositWallet(
    network,
    network === "TRC20" ? live.trc20Address : live.bep20Address,
    network === "TRC20" ? live.trc20QrUrl : live.bep20QrUrl,
  );

  const onCopy = async () => {
    try {
      await copyText(wallet.address);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setError("Could not copy the address. Select it and copy manually.");
    }
  };

  const onPickScreenshot = async (file: File | null) => {
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const dataUrl = await fileToCompressedDataUrl(file, {
        maxEdge: 1280,
        quality: 0.75,
        maxBytes: 350_000,
      });
      setScreenshot(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read image.");
    } finally {
      setUploading(false);
    }
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lock.current || submitting) return;
    setError("");
    setDone("");
    setDoneId("");
    if (wallet.isTemp) {
      setError("Desk wallet is not configured. Contact support before sending USDT.");
      return;
    }
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) {
      setError("Enter a valid USDT amount.");
      return;
    }
    if (value < minDeposit) {
      setError(`Minimum deposit is ${minDeposit} USDT.`);
      return;
    }
    const hashCheck = normalizeTxRef(txHash);
    if (!hashCheck.ok) {
      setError(hashCheck.error);
      return;
    }
    if (!screenshot) {
      setError("Upload a screenshot of the transaction.");
      return;
    }
    lock.current = true;
    setSubmitting(true);
    try {
      const res = await apiPost<{ deposit: Deposit }>("/api/deposits", {
        amountUsdt: value,
        network,
        txHash: hashCheck.hash,
        proofUrl: screenshot,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setAmount("");
      setTxHash("");
      setScreenshot("");
      setDone(`${value} USDT on ${network} submitted — pending desk approval.`);
      setDoneId(res.data.deposit.id);
      await loadRecent();
    } finally {
      lock.current = false;
      setSubmitting(false);
    }
  };

  return (
    <UserShell title="Deposit">
      <div className="space-y-4">
        <section className="rounded-[18px] border border-accent/25 bg-accent-soft/50 px-4 py-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-accent">
            Live desk rate
          </p>
          <p className="mt-1 font-display text-[1.35rem] font-semibold tabular-nums tracking-tight text-ink">
            1 USDT = ₹{rate.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
          </p>
          <p className="mt-1 text-[12px] text-ink-soft">
            Send USDT, then save amount + tx id + screenshot. Min{" "}
            <span className="font-semibold text-ink">{minDeposit} USDT</span>.
          </p>
        </section>

        <div className="grid grid-cols-2 gap-1 rounded-full bg-black/[0.04] p-1">
          {networks.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => {
                setNetwork(item);
                setCopied(false);
                setError("");
              }}
              className={cn(
                "ios-press rounded-full py-2.5 text-[13px] font-semibold",
                network === item
                  ? "bg-white text-ink shadow-sm"
                  : "text-ink-soft",
              )}
            >
              {item}
            </button>
          ))}
        </div>

        <section className="rounded-2xl border border-line bg-bg-elevated p-4">
          {wallet.isTemp ? (
            <div className="py-4 text-center">
              <p className="text-[14px] font-semibold text-ink">
                Desk wallet not ready
              </p>
              <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">
                The {network} address is not configured yet. Contact support
                before sending USDT.
              </p>
              <Link
                href={portalHref("app", "/profile/support")}
                className="ios-press mt-3 inline-flex min-h-11 items-center justify-center rounded-full bg-navy px-4 text-[13px] font-semibold text-white"
              >
                Open support
              </Link>
            </div>
          ) : (
            <>
              <p className="text-center text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-faint">
                {network} wallet
              </p>
              <div className="mx-auto mt-3 w-fit rounded-2xl border border-line bg-white p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={wallet.qr}
                  alt={`${network} deposit QR`}
                  width={220}
                  height={220}
                  className="h-44 w-44 rounded-xl object-contain"
                />
              </div>
              <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-faint">
                Wallet address
              </p>
              <p className="mt-1 break-all font-mono text-[12px] leading-relaxed text-ink select-all">
                {wallet.address}
              </p>
              <Button
                type="button"
                variant="soft"
                className="mt-3 w-full"
                onClick={onCopy}
              >
                {copied ? <Check size={15} /> : <Copy size={15} />}
                {copied ? "Copied" : "Copy address"}
              </Button>
            </>
          )}
        </section>

        <form
          onSubmit={onSubmit}
          className="space-y-3.5 rounded-2xl border border-line bg-bg-elevated p-4"
        >
          <Field label="Amount" hint={`Minimum ${minDeposit} USDT`}>
            <Input
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              inputMode="decimal"
              placeholder={`Min ${minDeposit}`}
              autoComplete="off"
              right={
                <span className="text-[12px] font-semibold text-ink-faint">
                  USDT
                </span>
              }
            />
          </Field>

          <Field
            label="Transaction hash"
            hint="Paste any tx id from your wallet or exchange"
          >
            <Input
              value={txHash}
              onChange={(e) => setTxHash(e.target.value)}
              placeholder="Paste transaction id"
              autoComplete="off"
              spellCheck={false}
            />
          </Field>

          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-faint">
              Upload screenshot
            </p>
            <p className="mt-1 text-[12px] text-ink-faint">
              Photo of the successful transfer from your wallet app.
            </p>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => onPickScreenshot(e.target.files?.[0] ?? null)}
            />
            {screenshot ? (
              <div className="relative mt-2 overflow-hidden rounded-xl border border-line">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={screenshot}
                  alt="Transaction screenshot"
                  className="max-h-48 w-full bg-black/[0.03] object-contain"
                />
                <button
                  type="button"
                  onClick={() => setScreenshot("")}
                  className="absolute right-2 top-2 rounded-full bg-navy/80 p-1.5 text-white"
                  aria-label="Remove screenshot"
                >
                  <X size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="flex w-full items-center justify-center gap-2 border-t border-line py-2.5 text-[13px] font-semibold text-accent"
                >
                  <ImagePlus size={15} /> Change photo
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
                className="ios-press mt-2 flex h-32 w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-accent/40 bg-accent-soft/40 text-[13px] font-semibold text-ink"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent text-navy">
                  <ImagePlus size={20} />
                </span>
                {uploading ? "Processing…" : "Upload screenshot / photo"}
                <span className="text-[11px] font-medium text-ink-faint">
                  JPG or PNG
                </span>
              </button>
            )}
          </div>

          {error ? (
            <p className="text-[13px] font-medium text-danger" role="alert">
              {error}
            </p>
          ) : null}
          {done ? (
            <p
              className="rounded-xl bg-success-soft px-3 py-2 text-[13px] font-medium text-success"
              role="status"
            >
              {done}{" "}
              {doneId ? (
                <Link
                  href={portalHref("app", `/deposit/${doneId}`)}
                  className="underline"
                >
                  Open desk chat
                </Link>
              ) : null}
            </p>
          ) : null}
          <Button
            type="submit"
            disabled={submitting || wallet.isTemp}
            className="h-12 w-full text-[14px]"
          >
            {submitting ? "Saving…" : "Save deposit"}
          </Button>
        </form>

        {recent.length > 0 ? (
          <section className="rounded-[14px] border border-line bg-bg-elevated px-3.5 py-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[12px] font-semibold text-ink">Your deposits</p>
              <Link
                href={portalHref("app", "/profile/order-history")}
                className="text-[11px] font-semibold text-accent"
              >
                All
              </Link>
            </div>
            <ul className="mt-1">
              {recent.map((row, index) => (
                <li
                  key={row.id}
                  className={index > 0 ? "border-t border-line" : undefined}
                >
                  <Link
                    href={portalHref("app", `/deposit/${row.id}`)}
                    className="ios-press flex items-center gap-2.5 py-2.5"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
                      <MessageSquare size={13} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-semibold tabular-nums text-ink">
                        {formatUsdt(row.amountUsdt)}
                      </p>
                      <p className="truncate text-[10px] text-ink-faint">
                        {row.network} · {row.status} ·{" "}
                        {formatWhen(row.createdAt)}
                      </p>
                    </div>
                    <span className="shrink-0 text-[11px] font-semibold text-accent">
                      Chat
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </UserShell>
  );
}
