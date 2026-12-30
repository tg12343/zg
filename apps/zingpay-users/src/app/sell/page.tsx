"use client";

import { RequireAuth } from "@/components/auth/RequireAuth";
import { UserShell } from "@/components/user/UserShell";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { apiGet, apiPost } from "@/lib/api/client";
import { cn } from "@/lib/cn";
import { formatInr, formatUsdt, formatUsdtAmount } from "@/lib/format";
import {
  PAYMENT_MODES,
  parsePaymentModes,
  paymentModeShort,
  type PaymentModeId,
} from "@/lib/payment-modes";
import {
  matchingPayoutMethods,
  methodSummary,
  paymentLabel,
  withBankFallback,
} from "@/lib/payments";
import type { BankDetails, PaymentMethod } from "@/lib/types";
import { portalHref } from "@/lib/portals";
import { useAppStore } from "@/lib/store";
import {
  ArrowLeft,
  ChevronRight,
  RefreshCw,
  ShieldCheck,
  ThumbsUp,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";

type Ad = {
  id: string;
  title: string;
  body: string;
  agentName?: string;
  agentUsername?: string;
  effectiveRate: number;
  minUsdt: number;
  maxUsdt: number;
  availableUsdt?: number;
  paymentMethods: string;
  paymentMethodsLabel?: string;
  paymentModeIds?: string[];
  merchantOrders?: number;
  merchantCompleted?: number;
  completionRate?: number;
};

type Order = {
  id: string;
  amountUsdt: number;
  amountInr: number;
  status: string;
  agentName?: string;
  createdAt: string;
};

const PAY_COLORS: Record<PaymentModeId, string> = {
  upi: "bg-[#F0B90B]",
  gpay: "bg-[#4285F4]",
  phonepe: "bg-[#5F259F]",
  imps: "bg-[#E87B35]",
  neft: "bg-[#0A1628]",
  rtgs: "bg-[#1B4F8A]",
  cash_bank: "bg-[#2E7D32]",
  erupee: "bg-[#00897B]",
};

function adModeIds(ad: Ad): PaymentModeId[] {
  if (ad.paymentModeIds?.length) {
    return parsePaymentModes(ad.paymentModeIds);
  }
  return parsePaymentModes(ad.paymentMethods);
}

const orderTone: Record<string, string> = {
  open: "text-warning",
  paid: "text-accent",
  completed: "text-success",
  cancelled: "text-ink-faint",
  disputed: "text-danger",
};

export default function SellPage() {
  return (
    <RequireAuth roles={["user"]}>
      <Suspense
        fallback={
          <UserShell title="Sell USDT">
            <p className="text-[13px] text-ink-soft">Loading…</p>
          </UserShell>
        }
      >
        <SellInner />
      </Suspense>
    </RequireAuth>
  );
}

function SellInner() {
  const search = useSearchParams();
  const adId = search.get("ad") || "";
  const router = useRouter();
  const user = useAppStore(
    (s) => s.users.find((u) => u.id === s.session?.userId) ?? null,
  );
  const upsertUser = useAppStore((s) => s.upsertUser);
  const [ads, setAds] = useState<Ad[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [walletLive, setWalletLive] = useState<number | null>(null);
  const [payoutMethods, setPayoutMethods] = useState<PaymentMethod[] | null>(
    null,
  );
  const [bankLive, setBankLive] = useState<BankDetails | null>(null);
  const [amount, setAmount] = useState("");
  const [amountMode, setAmountMode] = useState<"usdt" | "inr">("usdt");
  const [filterAmount, setFilterAmount] = useState("");
  const [payFilter, setPayFilter] = useState<PaymentModeId | "all">("all");
  const [selectedMethodId, setSelectedMethodId] = useState("");
  const [error, setError] = useState("");
  const [booting, setBooting] = useState(true);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const lock = useRef(false);
  const cacheReady = useRef(false);

  const load = useCallback(async (silent = false) => {
    if (!silent && !cacheReady.current) setBooting(true);
    if (silent) setRefreshing(true);
    setError("");
    const [adsRes, ordersRes, meRes] = await Promise.all([
      apiGet<{ ads: Ad[] }>("/api/ads"),
      apiGet<{ orders: Order[] }>("/api/sell-orders"),
      apiGet<{
        id: string;
        balanceUsdt: number;
        balanceInr: number;
        name: string;
        phone: string;
        inviteCode: string;
        paymentMethods?: PaymentMethod[];
        bank?: BankDetails | null;
      }>("/api/auth/me"),
    ]);
    if (ordersRes.ok) setOrders(ordersRes.data.orders);
    if (adsRes.ok) setAds(adsRes.data.ads);
    else setError(adsRes.error);
    if (!ordersRes.ok && !adsRes.ok) setError(ordersRes.error);
    if (meRes.ok) {
      const bal = Number(meRes.data.balanceUsdt) || 0;
      setWalletLive(bal);
      const nextMethods = meRes.data.paymentMethods || [];
      const nextBank = meRes.data.bank || null;
      setPayoutMethods(nextMethods);
      setBankLive(nextBank);
      const prev =
        useAppStore
          .getState()
          .users.find((u) => u.id === meRes.data.id) || null;
      if (prev) {
        upsertUser({
          ...prev,
          balanceUsdt: bal,
          balanceInr: Number(meRes.data.balanceInr) || 0,
          name: meRes.data.name || prev.name,
          phone: meRes.data.phone || prev.phone,
          inviteCode: meRes.data.inviteCode || prev.inviteCode,
          paymentMethods: nextMethods,
          bank: nextBank || prev.bank,
        });
      }
    }
    cacheReady.current = true;
    setBooting(false);
    setRefreshing(false);
  }, [upsertUser]);

  useEffect(() => {
    void load();
  }, [load]);

  const ad = useMemo(
    () => (adId ? ads.find((a) => a.id === adId) || null : null),
    [ads, adId],
  );

  const adModes = useMemo(() => (ad ? adModeIds(ad) : []), [ad]);
  const matchedMethods = useMemo(
    () =>
      matchingPayoutMethods(
        withBankFallback(
          payoutMethods ?? user?.paymentMethods,
          bankLive ?? user?.bank,
        ),
        adModes,
      ),
    [payoutMethods, user?.paymentMethods, bankLive, user?.bank, adModes],
  );

  useEffect(() => {
    if (!ad) {
      setSelectedMethodId("");
      setAmount("");
      setAmountMode("usdt");
      return;
    }
    if (matchedMethods.length === 0) {
      setSelectedMethodId("");
      return;
    }
    setSelectedMethodId((prev) =>
      matchedMethods.some((m) => m.id === prev)
        ? prev
        : matchedMethods[0]!.id,
    );
  }, [ad, matchedMethods]);

  const filteredAds = useMemo(() => {
    const amt = Number(filterAmount);
    return ads.filter((row) => {
      const modes = adModeIds(row);
      if (payFilter !== "all" && !modes.includes(payFilter)) return false;
      if (Number.isFinite(amt) && amt > 0) {
        if (amt < row.minUsdt || amt > row.maxUsdt) return false;
      }
      return true;
    });
  }, [ads, filterAmount, payFilter]);

  if (!user) {
    return (
      <UserShell title="Sell USDT">
        <p className="text-[13px] text-ink-soft">Account not found.</p>
      </UserShell>
    );
  }

  // Prefer live /api/auth/me — persisted store often has stale 0 after deposit credit.
  const walletUsdt =
    walletLive != null ? walletLive : (user?.balanceUsdt ?? 0);
  const adAvailable = ad
    ? ad.availableUsdt != null
      ? ad.availableUsdt
      : ad.maxUsdt
    : 0;
  const tradeMax = ad
    ? Math.min(ad.maxUsdt, adAvailable, Math.max(0, walletUsdt))
    : 0;

  const usdtAmount = (() => {
    const n = Number(amount);
    if (!ad || !Number.isFinite(n) || n <= 0) return 0;
    if (amountMode === "usdt") return n;
    return +(n / ad.effectiveRate).toFixed(6);
  })();

  const previewInr =
    ad && usdtAmount > 0 ? +(usdtAmount * ad.effectiveRate).toFixed(2) : 0;

  const amountError =
    ad && usdtAmount > 0
      ? usdtAmount < ad.minUsdt || usdtAmount > Math.min(ad.maxUsdt, adAvailable)
        ? `Amount must be between ${formatUsdtAmount(ad.minUsdt)} and ${formatUsdtAmount(Math.min(ad.maxUsdt, adAvailable))} USDT`
        : usdtAmount > walletUsdt
          ? `Wallet balance is ${formatUsdt(walletUsdt)}`
          : ""
      : "";

  const selectedMethod = matchedMethods.find((m) => m.id === selectedMethodId);

  const onCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!ad || lock.current) return;
    if (!selectedMethodId) {
      setError("Choose how you want to receive INR.");
      return;
    }
    if (amountError) {
      setError(amountError);
      return;
    }
    lock.current = true;
    setBusy(true);
    setError("");
    const res = await apiPost<{ order: { id: string } }>("/api/sell-orders", {
      adId: ad.id,
      amountUsdt: usdtAmount,
      paymentMethodId: selectedMethodId,
    });
    setBusy(false);
    lock.current = false;
    if (!res.ok) {
      setError(res.error);
      return;
    }
    router.push(portalHref("app", `/sell/${res.data.order.id}`));
  };

  const openOrders = orders.filter(
    (o) => o.status === "open" || o.status === "paid" || o.status === "disputed",
  );

  const setQuickUsdt = (n: number) => {
    setAmountMode("usdt");
    setAmount(String(n));
  };

  const onOrderSheet = Boolean(ad);

  return (
    <UserShell title="Sell USDT" hideTabbar={onOrderSheet}>
      {booting ? (
        <p className="text-[13px] text-ink-soft">Loading…</p>
      ) : adId && !ad ? (
        <div className="space-y-3">
          <Link
            href={portalHref("app", "/sell")}
            className="inline-flex min-h-11 items-center gap-1.5 text-[12px] font-semibold text-accent"
          >
            <ArrowLeft size={14} /> Market
          </Link>
          <p className="text-[13px] font-medium text-danger">
            {error || "This offer is no longer available."}
          </p>
        </div>
      ) : ad ? (
        <form onSubmit={onCreate} className="space-y-3 pb-24">
          <Link
            href={portalHref("app", "/sell")}
            className="inline-flex min-h-11 items-center gap-1.5 text-[12px] font-semibold text-accent"
          >
            <ArrowLeft size={14} /> Market
          </Link>

          {/* Trade ticket */}
          <section className="rounded-[14px] border border-line bg-bg-elevated px-3.5 py-3.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[12px] font-semibold text-ink">With crypto</p>
              <div className="flex rounded-lg bg-black/[0.04] p-0.5">
                {(
                  [
                    { id: "usdt" as const, label: "USDT" },
                    { id: "inr" as const, label: "INR" },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setAmountMode(t.id);
                      setAmount("");
                    }}
                    className={cn(
                      "min-h-11 rounded-md px-3 text-[12px] font-semibold",
                      amountMode === t.id
                        ? "bg-bg-elevated text-ink shadow-sm"
                        : "text-ink-faint",
                    )}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-3 flex items-end gap-2 border-b border-line pb-2">
              <input
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                inputMode="decimal"
                placeholder="0"
                className="min-w-0 flex-1 bg-transparent font-display text-[28px] font-semibold tabular-nums text-ink outline-none placeholder:text-ink-faint"
              />
              <span className="pb-1 text-[13px] font-semibold text-ink-soft">
                {amountMode === "usdt" ? "USDT" : "INR"}
              </span>
              <button
                type="button"
                onClick={() =>
                  setQuickUsdt(tradeMax > 0 ? tradeMax : ad.minUsdt)
                }
                className="ios-press mb-0.5 inline-flex min-h-11 items-center rounded-lg bg-accent-soft px-3 text-[12px] font-semibold text-accent"
              >
                Max
              </button>
            </div>

            <div className="mt-2 space-y-1 text-[11px] text-ink-faint">
              <p>
                Limits:{" "}
                <span className="tabular-nums text-ink-soft">
                  {formatUsdtAmount(ad.minUsdt)} –{" "}
                  {formatUsdtAmount(Math.min(ad.maxUsdt, adAvailable))} USDT
                </span>
              </p>
              <p>
                Available:{" "}
                <span className="tabular-nums text-ink-soft">
                  {formatUsdt(adAvailable)}
                </span>
              </p>
              <p>
                Wallet:{" "}
                <span className="tabular-nums text-ink-soft">
                  {formatUsdt(walletUsdt)}
                </span>
              </p>
            </div>

            {amountError ? (
              <p className="mt-2 text-[12px] font-medium text-danger">
                {amountError}
              </p>
            ) : null}

            <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-[13px]">
              <span className="text-ink-faint">I will receive</span>
              <span className="font-semibold tabular-nums text-ink">
                {previewInr > 0 ? formatInr(previewInr) : "—"}
              </span>
            </div>
          </section>

          {matchedMethods.length === 0 ? (
            <div className="rounded-[14px] border border-warning/30 bg-warning-soft px-3.5 py-3">
              <p className="text-[13px] font-semibold text-warning">
                Add a matching payment method
              </p>
              <p className="mt-1 text-[12px] text-ink-soft">
                This desk accepts{" "}
                {adModes.map((id) => paymentModeShort(id)).join(", ") ||
                  "payout options"}
                .
              </p>
              <Link
                href={portalHref("app", "/profile/payment-method")}
                className="mt-2 inline-flex text-[12px] font-semibold text-accent"
              >
                Open payment methods
              </Link>
            </div>
          ) : (
            <section className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-faint">
                Receive via
              </p>
              <div className="flex flex-wrap gap-1.5">
                {matchedMethods.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedMethodId(m.id)}
                    className={cn(
                      "ios-press inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold",
                      selectedMethodId === m.id
                        ? "border-accent/40 bg-accent-soft text-accent"
                        : "border-line bg-bg-elevated text-ink-soft",
                    )}
                  >
                    <span
                      className={cn(
                        "h-2 w-0.5 rounded-full",
                        PAY_COLORS[m.kind as PaymentModeId] || "bg-ink-faint",
                      )}
                    />
                    {paymentLabel(m.kind)}
                  </button>
                ))}
              </div>

              {selectedMethod ? (
                <div className="rounded-[14px] border border-line bg-bg-elevated px-3.5 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-black/[0.04] px-1.5 py-0.5 text-[10px] font-semibold text-ink-soft">
                        {paymentLabel(selectedMethod.kind)}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium text-success">
                        <span className="h-1.5 w-1.5 rounded-full bg-success" />
                        Ready
                      </span>
                    </div>
                    <Link
                      href={portalHref("app", "/profile/payment-method")}
                      className="text-[11px] font-semibold text-accent"
                    >
                      Change
                    </Link>
                  </div>
                  <p className="mt-2 text-[13px] font-semibold text-ink">
                    {selectedMethod.holderName ||
                      user.name ||
                      paymentLabel(selectedMethod.kind)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-ink-faint">
                    {methodSummary(selectedMethod)}
                  </p>
                </div>
              ) : null}
            </section>
          )}

          {/* Advertiser card */}
          <section className="rounded-[14px] border border-line bg-bg-elevated px-3.5 py-3.5">
            <div className="flex items-start gap-3">
              <MerchantAvatar
                name={ad.agentName || ad.agentUsername || "A"}
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="truncate text-[14px] font-semibold text-ink">
                    {ad.agentName || ad.agentUsername || "Agent"}
                  </p>
                  <ShieldCheck size={13} className="shrink-0 text-accent" />
                </div>
                <p className="mt-0.5 text-[11px] text-ink-faint">
                  {ad.merchantOrders ?? 0}{" "}
                  {(ad.merchantOrders ?? 0) === 1 ? "order" : "orders"} (
                  {(ad.completionRate ?? 100).toFixed(0)}%)
                </p>
              </div>
            </div>
            {ad.body ? (
              <p className="mt-3 text-[12px] leading-relaxed text-ink-soft">
                {ad.body}
              </p>
            ) : null}
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-line pt-3 text-[11px]">
              <p>
                <span className="text-ink-faint">Rate </span>
                <span className="font-semibold tabular-nums text-ink">
                  {formatInr(ad.effectiveRate)}
                </span>
              </p>
              <p>
                <span className="text-ink-faint">Limit </span>
                <span className="font-semibold tabular-nums text-ink">
                  {formatUsdtAmount(ad.minUsdt)}–{formatUsdtAmount(ad.maxUsdt)} USDT
                </span>
              </p>
              <p>
                <span className="text-ink-faint">Available </span>
                <span className="font-semibold tabular-nums text-ink">
                  {formatUsdt(adAvailable)}
                </span>
              </p>
            </div>
            <div className="mt-2 flex flex-wrap gap-x-2.5 gap-y-1">
              {adModeIds(ad).map((id) => (
                <span
                  key={id}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-soft"
                >
                  <span
                    className={cn(
                      "h-2.5 w-0.5 rounded-full",
                      PAY_COLORS[id] || "bg-ink-faint",
                    )}
                  />
                  {paymentModeShort(id)}
                </span>
              ))}
            </div>
          </section>

          {error ? (
            <p className="text-[12px] font-medium text-danger">{error}</p>
          ) : null}

          <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg-elevated/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-xl">
            <div className="mx-auto flex w-full max-w-lg items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-[10px] text-ink-faint">Estimated receive</p>
                <p className="truncate font-display text-[16px] font-semibold tabular-nums text-ink">
                  {previewInr > 0 ? formatInr(previewInr) : "—"}
                </p>
              </div>
              <Button
                type="submit"
                className="h-11 min-w-[7.5rem] rounded-xl px-5 text-[13px]"
                disabled={
                  busy ||
                  matchedMethods.length === 0 ||
                  usdtAmount <= 0 ||
                  Boolean(amountError)
                }
              >
                {busy ? "…" : "Sell USDT"}
              </Button>
            </div>
          </div>
        </form>
      ) : (
        <div className="space-y-3">
          {error ? (
            <p className="rounded-xl bg-danger-soft px-3 py-2 text-[12px] font-medium text-danger">
              {error}
            </p>
          ) : null}

          {/* Market toolbar */}
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-display text-[15px] font-semibold tracking-tight text-ink">
                Sell USDT
              </p>
              <p className="text-[11px] text-ink-faint">
                INR · zero platform fee on P2P
              </p>
            </div>
            <button
              type="button"
              aria-label="Refresh"
              disabled={refreshing}
              onClick={() => void load(true)}
              className="ios-press inline-flex h-11 w-11 items-center justify-center rounded-lg border border-line text-ink-soft"
            >
              <RefreshCw
                size={14}
                className={refreshing ? "animate-spin" : undefined}
              />
            </button>
          </div>

          <div className="flex gap-2">
            <div className="min-w-0 flex-1">
              <Input
                value={filterAmount}
                onChange={(e) => setFilterAmount(e.target.value)}
                inputMode="decimal"
                placeholder="Amount (USDT)"
                aria-label="Filter by amount"
              />
            </div>
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-0.5">
            <FilterChip
              active={payFilter === "all"}
              onClick={() => setPayFilter("all")}
            >
              All
            </FilterChip>
            {PAYMENT_MODES.map((m) => (
              <FilterChip
                key={m.id}
                active={payFilter === m.id}
                onClick={() => setPayFilter(m.id)}
              >
                <span
                  className={cn(
                    "mr-1 inline-block h-2 w-0.5 rounded-full",
                    PAY_COLORS[m.id],
                  )}
                />
                {m.short}
              </FilterChip>
            ))}
          </div>

          {filteredAds.length === 0 ? (
            <div className="rounded-[14px] border border-dashed border-line bg-bg-elevated px-4 py-10 text-center">
              <p className="text-[13px] font-semibold text-ink">
                No matching offers
              </p>
              <p className="mt-1 text-[12px] text-ink-faint">
                Try another amount or payment filter.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-line overflow-hidden rounded-[14px] border border-line bg-bg-elevated">
              {/* Column hints — desktop-ish density on mobile */}
              <li className="hidden grid-cols-[1fr_auto] gap-2 px-3.5 py-2 text-[10px] font-medium uppercase tracking-[0.08em] text-ink-faint sm:grid">
                <span>Advertiser</span>
                <span className="text-right">Price / Trade</span>
              </li>
              {filteredAds.map((row) => {
                const modes = adModeIds(row);
                const name = row.agentName || row.agentUsername || "Agent";
                const ordersCount = row.merchantOrders ?? 0;
                const rate = row.completionRate ?? 100;
                return (
                  <li key={row.id}>
                    <div className="px-3.5 py-3.5">
                      <div className="flex gap-3">
                        <MerchantAvatar name={name} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1">
                                <p className="truncate text-[13px] font-semibold text-ink">
                                  {name}
                                </p>
                                <ShieldCheck
                                  size={12}
                                  className="shrink-0 text-accent"
                                />
                              </div>
                              <p className="mt-0.5 inline-flex items-center gap-1 text-[10px] tabular-nums text-ink-faint">
                                {ordersCount}{" "}
                                {ordersCount === 1 ? "order" : "orders"} ·{" "}
                                {rate.toFixed(0)}%
                                <ThumbsUp size={9} className="text-accent" />
                              </p>
                            </div>
                            <p className="shrink-0 font-display text-[16px] font-semibold tabular-nums leading-none text-ink">
                              {formatInr(row.effectiveRate)}
                            </p>
                          </div>

                          <div className="mt-2.5 flex items-end justify-between gap-3">
                            <div className="min-w-0 space-y-1">
                              <p className="text-[11px] tabular-nums text-ink-soft">
                                <span className="text-ink-faint">Limit </span>
                                {formatUsdtAmount(row.minUsdt)}–
                                {formatUsdtAmount(row.maxUsdt)} USDT
                              </p>
                              <p className="text-[11px] tabular-nums text-ink-soft">
                                <span className="text-ink-faint">
                                  Available{" "}
                                </span>
                                {formatUsdt(
                                  row.availableUsdt != null
                                    ? row.availableUsdt
                                    : row.maxUsdt,
                                )}
                              </p>
                              <p className="text-[10px] tabular-nums text-ink-faint">
                                {formatInr(row.minUsdt * row.effectiveRate)} –{" "}
                                {formatInr(row.maxUsdt * row.effectiveRate)}
                              </p>
                              <div className="flex flex-wrap gap-x-2.5 gap-y-1 pt-0.5">
                                {modes.map((id) => (
                                  <span
                                    key={id}
                                    className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-soft"
                                  >
                                    <span
                                      className={cn(
                                        "h-2.5 w-0.5 rounded-full",
                                        PAY_COLORS[id] || "bg-ink-faint",
                                      )}
                                    />
                                    {paymentModeShort(id)}
                                  </span>
                                ))}
                              </div>
                            </div>
                            <Link
                              href={portalHref("app", `/sell?ad=${row.id}`)}
                              className="ios-press inline-flex min-h-11 shrink-0 items-center rounded-lg bg-accent px-3.5 text-[12px] font-semibold text-navy"
                            >
                              Sell
                            </Link>
                          </div>
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {openOrders.length > 0 ? (
            <section>
              <p className="mb-2 text-[12px] font-semibold text-ink">
                Open orders
              </p>
              <ul className="space-y-1.5">
                {openOrders.map((o) => (
                  <li key={o.id}>
                    <Link
                      href={portalHref("app", `/sell/${o.id}`)}
                      className="ios-press flex items-center justify-between rounded-[12px] border border-line bg-bg-elevated px-3 py-2.5"
                    >
                      <div>
                        <p className="text-[13px] font-semibold text-ink">
                          {o.agentName || "Agent"}
                        </p>
                        <p className="text-[11px] text-ink-faint">
                          {formatUsdt(o.amountUsdt)} ·{" "}
                          <span
                            className={
                              orderTone[o.status] || "text-ink-faint"
                            }
                          >
                            {o.status}
                          </span>
                        </p>
                      </div>
                      <ChevronRight size={15} className="text-ink-faint" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      )}
    </UserShell>
  );
}

function MerchantAvatar({ name }: { name: string }) {
  const initial = (name.trim()[0] || "A").toUpperCase();
  return (
    <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-navy font-display text-[12px] font-semibold text-white">
      {initial}
      <span className="absolute right-0 bottom-0 h-2 w-2 rounded-full border-2 border-bg-elevated bg-success" />
    </span>
  );
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "ios-press inline-flex min-h-11 shrink-0 items-center rounded-lg border px-3 text-[12px] font-semibold transition",
        active
          ? "border-navy bg-navy text-white"
          : "border-line bg-bg-elevated text-ink-soft",
      )}
    >
      {children}
    </button>
  );
}
