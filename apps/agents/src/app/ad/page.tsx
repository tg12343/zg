"use client";

import { AgentPage, formatInr } from "@/components/agent/AgentShell";
import { Button } from "@/components/ui/Button";
import { Field, Input, fieldControlClass } from "@/components/ui/Input";
import { apiDelete, apiGet, apiPatch, apiPut } from "@/lib/api/client";
import { cn } from "@/lib/cn";
import {
  PAYMENT_MODES,
  parsePaymentModes,
  paymentModeShort,
  type PaymentModeId,
} from "@/lib/payment-modes";
import { Pause, Pencil, Play, Plus, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";

type Ad = {
  id: string;
  title: string;
  body: string;
  priceInrPerUsdt: number | null;
  minUsdt: number;
  maxUsdt: number;
  availableUsdt?: number;
  paymentMethods: string;
  paymentModeIds?: PaymentModeId[];
  status: "active" | "paused";
};

const DEFAULT_MODES: PaymentModeId[] = ["imps", "upi"];

type FormState = {
  id?: string;
  title: string;
  body: string;
  price: string;
  minUsdt: string;
  maxUsdt: string;
  availableUsdt: string;
  modes: PaymentModeId[];
};

function emptyForm(): FormState {
  return {
    title: "",
    body: "",
    price: "",
    minUsdt: "10",
    maxUsdt: "5000",
    availableUsdt: "5000",
    modes: [...DEFAULT_MODES],
  };
}

function formFromAd(ad: Ad): FormState {
  const parsed = ad.paymentModeIds?.length
    ? ad.paymentModeIds
    : parsePaymentModes(ad.paymentMethods);
  const available =
    ad.availableUsdt != null ? ad.availableUsdt : ad.maxUsdt;
  return {
    id: ad.id,
    title: ad.title,
    body: ad.body,
    price: ad.priceInrPerUsdt != null ? String(ad.priceInrPerUsdt) : "",
    minUsdt: String(ad.minUsdt),
    maxUsdt: String(ad.maxUsdt),
    availableUsdt: String(available),
    modes: parsed.length ? parsed : [...DEFAULT_MODES],
  };
}

function modeIdsFor(ad: Ad): PaymentModeId[] {
  if (ad.paymentModeIds?.length) return ad.paymentModeIds;
  return parsePaymentModes(ad.paymentMethods);
}

export default function AgentAdPage() {
  const [ads, setAds] = useState<Ad[]>([]);
  const [compose, setCompose] = useState<FormState | null>(null);
  const [booting, setBooting] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async (silent = false) => {
    if (!silent) setBooting(true);
    const res = await apiGet<{ ads: Ad[]; ad: Ad | null }>("/api/agent/ad");
    if (!res.ok) {
      setError(res.error);
      if (!silent) setBooting(false);
      return;
    }
    setAds(res.data.ads?.length ? res.data.ads : res.data.ad ? [res.data.ad] : []);
    setError("");
    if (!silent) setBooting(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openNew = () => {
    setError("");
    setNotice("");
    setCompose(emptyForm());
  };

  const openEdit = (ad: Ad) => {
    setError("");
    setNotice("");
    setCompose(formFromAd(ad));
  };

  const closeCompose = () => {
    setCompose(null);
    setError("");
  };

  const onSave = async (e: FormEvent, nextStatus: "active" | "paused") => {
    e.preventDefault();
    if (!compose) return;
    if (compose.modes.length === 0) {
      setError("Select at least one payment mode.");
      return;
    }
    const rate = Number(compose.price);
    if (!compose.price.trim() || !Number.isFinite(rate) || rate <= 0) {
      setError("Enter your rate (₹ per USDT).");
      return;
    }
    setSaving(true);
    setError("");
    const available = Number(compose.availableUsdt);
    if (!Number.isFinite(available) || available <= 0) {
      setError("Enter available USDT.");
      return;
    }
    const res = await apiPut<{ ad: Ad }>("/api/agent/ad", {
      id: compose.id,
      title: compose.title,
      body: compose.body,
      priceInrPerUsdt: rate,
      minUsdt: Number(compose.minUsdt),
      maxUsdt: Number(compose.maxUsdt),
      availableUsdt: available,
      paymentModeIds: compose.modes,
      status: nextStatus,
    });
    setSaving(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    const saved = res.data.ad;
    setAds((prev) => {
      const rest = prev.filter((a) => a.id !== saved.id);
      return [saved, ...rest];
    });
    setCompose(null);
    setNotice(
      saved.status === "active"
        ? "Ad is running"
        : "Ad saved · paused",
    );
  };

  const setStatus = async (ad: Ad, status: "active" | "paused") => {
    setBusyId(ad.id);
    setError("");
    setNotice("");
    // Optimistic
    setAds((prev) =>
      prev.map((a) => (a.id === ad.id ? { ...a, status } : a)),
    );
    const res = await apiPatch<{ ad: Ad }>("/api/agent/ad", {
      id: ad.id,
      status,
    });
    setBusyId(null);
    if (!res.ok) {
      setError(res.error);
      void load(true);
      return;
    }
    setAds((prev) =>
      prev.map((a) => (a.id === res.data.ad.id ? res.data.ad : a)),
    );
    setNotice(status === "active" ? "Ad is running" : "Ad paused");
  };

  const onDelete = async (ad: Ad) => {
    if (!window.confirm("Delete this offer?")) return;
    setBusyId(ad.id);
    setError("");
    setNotice("");
    setAds((prev) => prev.filter((a) => a.id !== ad.id));
    const res = await apiDelete<{ ok: boolean }>(
      `/api/agent/ad?id=${encodeURIComponent(ad.id)}`,
    );
    setBusyId(null);
    if (!res.ok) {
      setError(res.error);
      void load(true);
      return;
    }
    setNotice("Ad deleted");
    if (compose?.id === ad.id) setCompose(null);
  };

  const liveCount = ads.filter((a) => a.status === "active").length;

  return (
    <AgentPage
      title="My ads"
      subtitle="Post and manage P2P offers on the member Sell tab."
      action={
        !compose ? (
          <Button type="button" size="sm" onClick={openNew}>
            <Plus size={13} />
            Post ad
          </Button>
        ) : null
      }
    >
      {booting ? (
        <p className="text-[13px] text-ink-soft">Loading…</p>
      ) : (
        <div className="space-y-3">
          {error ? (
            <p className="rounded-xl bg-danger-soft px-3 py-2 text-[12px] font-medium text-danger">
              {error}
            </p>
          ) : null}
          {notice ? (
            <p className="text-[12px] font-semibold text-ink">{notice}</p>
          ) : null}

          {!compose && liveCount > 0 ? (
            <p className="text-[11px] tabular-nums text-ink-faint">
              {liveCount} running
            </p>
          ) : null}

          {compose ? (
            <form className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="font-display text-[14px] font-semibold text-ink">
                  {compose.id ? "Edit offer" : "New offer"}
                </p>
                <button
                  type="button"
                  className="ios-press inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line text-ink-soft"
                  onClick={closeCompose}
                  aria-label="Close"
                >
                  <X size={14} />
                </button>
              </div>

              <section className="space-y-3 rounded-[14px] border border-line bg-bg-elevated px-3.5 py-3.5">
                <Field label="Title">
                  <Input
                    value={compose.title}
                    onChange={(e) =>
                      setCompose({ ...compose, title: e.target.value })
                    }
                    placeholder="Fast IMPS · ₹90"
                    required
                    maxLength={80}
                  />
                </Field>
                <Field label="Details">
                  <textarea
                    value={compose.body}
                    onChange={(e) =>
                      setCompose({ ...compose, body: e.target.value })
                    }
                    rows={3}
                    maxLength={500}
                    className={fieldControlClass}
                    placeholder="Payment within 15 min. UPI / IMPS."
                  />
                </Field>

                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-faint">
                    Payment modes
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {PAYMENT_MODES.map((pm) => {
                      const on = compose.modes.includes(pm.id);
                      return (
                        <button
                          key={pm.id}
                          type="button"
                          aria-pressed={on}
                          onClick={() =>
                            setCompose({
                              ...compose,
                              modes: on
                                ? compose.modes.filter((m) => m !== pm.id)
                                : [...compose.modes, pm.id],
                            })
                          }
                          className={cn(
                            "ios-press min-h-8 rounded-lg border px-2.5 text-[11px] font-semibold transition-colors",
                            on
                              ? "border-accent/40 bg-accent-soft text-accent"
                              : "border-line bg-bg text-ink-soft hover:text-ink",
                          )}
                        >
                          {pm.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Rate">
                    <Input
                      value={compose.price}
                      onChange={(e) =>
                        setCompose({ ...compose, price: e.target.value })
                      }
                      inputMode="decimal"
                      placeholder="90"
                      required
                      right={
                        <span className="text-[11px] font-semibold text-ink-faint">
                          ₹
                        </span>
                      }
                    />
                  </Field>
                  <Field label="Available USDT" hint="Inventory shown on Sell market">
                    <Input
                      value={compose.availableUsdt}
                      onChange={(e) =>
                        setCompose({
                          ...compose,
                          availableUsdt: e.target.value,
                        })
                      }
                      inputMode="decimal"
                      required
                    />
                  </Field>
                  <Field label="Min USDT">
                    <Input
                      value={compose.minUsdt}
                      onChange={(e) =>
                        setCompose({ ...compose, minUsdt: e.target.value })
                      }
                      inputMode="decimal"
                      required
                    />
                  </Field>
                  <Field label="Max order USDT">
                    <Input
                      value={compose.maxUsdt}
                      onChange={(e) =>
                        setCompose({ ...compose, maxUsdt: e.target.value })
                      }
                      inputMode="decimal"
                      required
                    />
                  </Field>
                </div>
              </section>

              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="soft"
                  size="sm"
                  disabled={saving || compose.modes.length === 0}
                  className="flex-1"
                  onClick={(e) => void onSave(e, "paused")}
                >
                  Save paused
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={saving || compose.modes.length === 0}
                  className="flex-1"
                  onClick={(e) => void onSave(e, "active")}
                >
                  {saving ? "Saving…" : "Publish"}
                </Button>
              </div>
            </form>
          ) : null}

          {!compose && ads.length === 0 ? (
            <div className="rounded-[14px] border border-dashed border-line bg-bg-elevated px-4 py-10 text-center">
              <p className="text-[13px] font-semibold text-ink">No ads yet</p>
              <p className="mt-1 text-[12px] text-ink-faint">
                Post an offer for members on Sell.
              </p>
              <Button type="button" size="sm" className="mt-3" onClick={openNew}>
                <Plus size={13} />
                Post ad
              </Button>
            </div>
          ) : null}

          {!compose && ads.length > 0 ? (
            <ul className="space-y-2">
              {ads.map((ad) => {
                const live = ad.status === "active";
                const modes = modeIdsFor(ad);
                const busy = busyId === ad.id;
                return (
                  <li
                    key={ad.id}
                    className="rounded-[14px] border border-line bg-bg-elevated px-3.5 py-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={cn(
                              "rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase",
                              live
                                ? "bg-accent-soft text-accent"
                                : "bg-black/[0.05] text-ink-soft",
                            )}
                          >
                            {live ? "Running" : "Paused"}
                          </span>
                        </div>
                        <p className="mt-1.5 truncate text-[13px] font-semibold text-ink">
                          {ad.title}
                        </p>
                        <p className="mt-0.5 text-[11px] tabular-nums text-ink-faint">
                          Limit {ad.minUsdt}–{ad.maxUsdt} · Avail{" "}
                          {ad.availableUsdt ?? ad.maxUsdt} USDT
                        </p>
                        {modes.length > 0 ? (
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {modes.map((id) => (
                              <span
                                key={id}
                                className="rounded-md bg-black/[0.04] px-1.5 py-0.5 text-[10px] font-semibold text-ink-soft"
                              >
                                {paymentModeShort(id)}
                              </span>
                            ))}
                          </div>
                        ) : null}
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="font-display text-[15px] font-semibold tabular-nums text-accent">
                          {ad.priceInrPerUsdt != null
                            ? formatInr(ad.priceInrPerUsdt)
                            : "—"}
                        </p>
                        <p className="text-[10px] text-ink-faint">₹ / USDT</p>
                      </div>
                    </div>

                    <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-line pt-2.5">
                      {live ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="soft"
                          disabled={busy}
                          onClick={() => void setStatus(ad, "paused")}
                        >
                          <Pause size={12} />
                          Pause
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          variant="soft"
                          disabled={busy}
                          onClick={() => void setStatus(ad, "active")}
                        >
                          <Play size={12} />
                          Go live
                        </Button>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        onClick={() => openEdit(ad)}
                      >
                        <Pencil size={12} />
                        Edit
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="danger"
                        disabled={busy}
                        onClick={() => void onDelete(ad)}
                      >
                        <Trash2 size={12} />
                        Delete
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : null}

          {!compose && ads.length > 0 ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="w-full border border-dashed border-line"
              onClick={openNew}
            >
              <Plus size={13} />
              Post another ad
            </Button>
          ) : null}
        </div>
      )}
    </AgentPage>
  );
}
