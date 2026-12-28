import { jsonErr, jsonOk } from "@/lib/api/http";
import { hitRateLimit } from "@/lib/api/rate-limit";
import { AD_COLS, type AdRow } from "@/lib/ads";
import { writeAudit } from "@/lib/audit";
import { getSessionFromRequest } from "@/lib/auth/session";
import { parsePaymentModes } from "@/lib/payment-modes";
import {
  isBankPayoutKind,
  normalizePayoutKind,
  payoutKindForAd,
} from "@zingpay/shared/payout-match";
import { getPlatformSettings } from "@/lib/platform-settings";
import {
  SELL_ORDER_COLS,
  mapSellOrder,
  querySellOrders,
  type SellOrderRow,
} from "@/lib/sell-orders";
import { getAdminDb } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export async function GET(req: Request) {
  if (!isSupabaseConfigured()) {
    return jsonErr("Supabase not configured.", 503, "SUPABASE_NOT_CONFIGURED");
  }
  const session = await getSessionFromRequest(req);
  if (!session) return jsonErr("Not authenticated.", 401);
  if (session.role !== "user") return jsonErr("Forbidden.", 403);

  const db = getAdminDb();
  const { data, error } = await querySellOrders(
    (cols) =>
      db
        .from("sell_orders")
        .select(cols)
        .eq("user_id", session.sub)
        .order("created_at", { ascending: false })
        .limit(100),
    "agents:agent_id ( name )",
  );

  if (error) {
    console.error("[sell-orders GET]", error.message);
    if (/relation .*sell_orders/i.test(error.message)) {
      return jsonErr(
        "Missing sell_orders table. Run supabase/SELL_ORDERS.sql.",
        503,
        "MIGRATION_REQUIRED",
      );
    }
    return jsonErr("Failed to load orders.", 500);
  }

  const orders = ((data || []) as Array<SellOrderRow & { agents?: unknown }>).map((row) => {
    const agent = row.agents as { name?: string } | { name?: string }[] | null;
    const a = Array.isArray(agent) ? agent[0] : agent;
    return mapSellOrder(row as unknown as SellOrderRow, {
      agentName: a?.name,
    });
  });

  return jsonOk({ orders });
}

export async function POST(req: Request) {
  if (!isSupabaseConfigured()) {
    return jsonErr("Supabase not configured.", 503, "SUPABASE_NOT_CONFIGURED");
  }
  const session = await getSessionFromRequest(req);
  if (!session) return jsonErr("Not authenticated.", 401);
  if (session.role !== "user") return jsonErr("Forbidden.", 403);

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const limit = hitRateLimit(`sell:${ip}:${session.sub}`, 30, 15 * 60 * 1000);
  if (!limit.allowed) {
    return jsonErr("Too many sell requests. Try again shortly.", 429);
  }

  const body = (await req.json().catch(() => null)) as {
    adId?: string;
    amountUsdt?: number;
    paymentMethodId?: string;
  } | null;

  const adId = String(body?.adId || "").trim();
  const paymentMethodId = String(body?.paymentMethodId || "").trim();
  const amountUsdt = Number(body?.amountUsdt);
  if (!adId) return jsonErr("Pick an ad to sell against.");
  if (!Number.isFinite(amountUsdt) || amountUsdt <= 0) {
    return jsonErr("Enter a valid USDT amount.");
  }

  const db = getAdminDb();

  const { data: ad, error: adErr } = await db
    .from("agent_ads")
    .select(AD_COLS)
    .eq("id", adId)
    .eq("status", "active")
    .maybeSingle();

  if (adErr || !ad) {
    return jsonErr("This offer is no longer available.");
  }

  const adRow = ad as AdRow;
  const minUsdt = Number(adRow.min_usdt);
  const maxUsdt = Number(adRow.max_usdt);
  const availableUsdt =
    adRow.available_usdt == null
      ? maxUsdt
      : Number(adRow.available_usdt);
  const tradeMax = Math.min(
    maxUsdt,
    Number.isFinite(availableUsdt) ? availableUsdt : maxUsdt,
  );
  if (amountUsdt < minUsdt || amountUsdt > tradeMax) {
    return jsonErr(
      `Amount must be between ${minUsdt} and ${tradeMax} USDT for this offer.`,
    );
  }

  const { data: agent } = await db
    .from("agents")
    .select("id, name, status")
    .eq("id", adRow.agent_id)
    .maybeSingle();
  if (!agent || agent.status === "locked") {
    return jsonErr("This agent is unavailable.");
  }

  const { data: user, error: userErr } = await db
    .from("users")
    .select("id, balance_usdt, status, bank, payment_methods, name, phone")
    .eq("id", session.sub)
    .maybeSingle();

  if (userErr || !user) return jsonErr("Account not found.", 404);
  if (user.status === "locked") return jsonErr("Account is locked.", 403);

  const balance = Number(user.balance_usdt || 0);
  const { data: openRows } = await db
    .from("sell_orders")
    .select("amount_usdt")
    .eq("user_id", session.sub)
    .in("status", ["open", "paid"]);
  const reserved = (openRows || []).reduce(
    (s, r) => s + Number(r.amount_usdt || 0),
    0,
  );
  const available = Math.max(0, +(balance - reserved).toFixed(6));
  if (amountUsdt > available) {
    return jsonErr(`Insufficient balance. Available ${available} USDT.`);
  }

  const platform = await getPlatformSettings();
  const rate =
    adRow.price_inr_per_usdt != null
      ? Number(adRow.price_inr_per_usdt)
      : platform.usdtInrRate;
  if (!Number.isFinite(rate) || rate <= 0) {
    return jsonErr("Platform rate is not configured.");
  }
  if (amountUsdt < platform.minSellUsdt) {
    return jsonErr(`Minimum sell is ${platform.minSellUsdt} USDT.`);
  }

  type MethodSnap = {
    id?: string;
    kind?: string;
    holderName?: string;
    accountNumber?: string;
    ifsc?: string;
    bankName?: string;
    upiId?: string;
    qrDataUrl?: string;
  };

  const methods = Array.isArray(user.payment_methods)
    ? (user.payment_methods as MethodSnap[])
    : [];
  const adModes = new Set(parsePaymentModes(adRow.payment_methods));

  const isComplete = (m: MethodSnap) => {
    const kind = normalizePayoutKind(m.kind);
    if (kind === "upi" || kind === "gpay" || kind === "phonepe") {
      return Boolean(String(m.upiId || "").trim());
    }
    if (kind === "erupee") {
      return Boolean(m.qrDataUrl || String(m.upiId || "").trim());
    }
    if (isBankPayoutKind(kind)) {
      return Boolean(m.accountNumber && m.ifsc && m.holderName);
    }
    return false;
  };

  const bankFallback = (() => {
    const bank = user.bank as
      | {
          holderName?: string;
          accountNumber?: string;
          ifsc?: string;
          bankName?: string;
          upiId?: string;
        }
      | null
      | undefined;
    if (!bank?.accountNumber || !bank.ifsc || !bank.holderName) return null;
    if (methods.some((m) => isBankPayoutKind(m.kind) && isComplete(m))) {
      return null;
    }
    return {
      id: "bank-fallback",
      kind: "imps",
      holderName: bank.holderName,
      accountNumber: bank.accountNumber,
      ifsc: bank.ifsc,
      bankName: bank.bankName,
      upiId: bank.upiId,
    } satisfies MethodSnap;
  })();
  const payoutMethods = bankFallback ? [...methods, bankFallback] : methods;

  let chosen: MethodSnap | undefined;
  if (paymentMethodId) {
    chosen = payoutMethods.find((m) => m.id === paymentMethodId);
    if (!chosen) {
      return jsonErr("Selected payment method not found.");
    }
  } else {
    chosen = payoutMethods.find(
      (m) => m.kind && payoutKindForAd(m.kind, adModes) && isComplete(m),
    );
  }

  const payoutKind = chosen?.kind
    ? payoutKindForAd(chosen.kind, adModes)
    : "";
  if (!chosen || !payoutKind) {
    return jsonErr(
      "Add a payment method that matches this offer, then choose it when selling.",
    );
  }
  if (!isComplete(chosen)) {
    return jsonErr("Complete your selected payment method in Profile.");
  }

  const kind = payoutKind;
  const bank = {
    holderName: chosen.holderName || user.name || "",
    accountNumber: chosen.accountNumber || "",
    ifsc: chosen.ifsc || "",
    bankName: chosen.bankName || "",
    upiId: chosen.upiId || "",
  };

  const amountInr = +(amountUsdt * rate).toFixed(2);
  const now = new Date().toISOString();

  const kindLabels: Record<string, string> = {
    upi: "UPI",
    gpay: "Google Pay",
    phonepe: "PhonePe",
    imps: "IMPS bank",
    neft: "NEFT bank",
    rtgs: "RTGS bank",
    cash_bank: "Cash to bank",
    erupee: "Digital eRupee",
  };
  const kindLabel = kindLabels[kind] || kind.toUpperCase() || "Payout";

  const insertPayload: Record<string, unknown> = {
    user_id: session.sub,
    agent_id: adRow.agent_id,
    ad_id: adRow.id,
    amount_usdt: amountUsdt,
    rate,
    amount_inr: amountInr,
    status: "open",
    bank_holder: bank.holderName || "",
    bank_account: bank.accountNumber || "",
    bank_ifsc: bank.ifsc || "",
    bank_name: bank.bankName || kindLabel,
    bank_upi: bank.upiId || null,
    payment_kind: kind || null,
    created_at: now,
    updated_at: now,
  };

  let { data: order, error: orderErr } = await db
    .from("sell_orders")
    .insert(insertPayload)
    .select(SELL_ORDER_COLS)
    .single();

  // Older DBs without payment_kind — retry without that column.
  if (orderErr?.message?.includes("payment_kind")) {
    delete insertPayload.payment_kind;
    const retry = await db
      .from("sell_orders")
      .insert(insertPayload)
      .select(SELL_ORDER_COLS)
      .single();
    order = retry.data;
    orderErr = retry.error;
  }

  // Attach kind for response mapping even if column missing in select.
  if (order && kind) {
    (order as { payment_kind?: string }).payment_kind = kind;
  }

  if (orderErr || !order) {
    console.error("[sell-orders POST]", orderErr?.message);
    if (/relation .*sell_orders/i.test(orderErr?.message || "")) {
      return jsonErr(
        "Missing sell_orders table. Run supabase/SELL_ORDERS.sql.",
        503,
        "MIGRATION_REQUIRED",
      );
    }
    return jsonErr("Could not create sell order.", 500);
  }

  const payoutLines = [`Payout method: ${kindLabel}`];
  if (bank.holderName) payoutLines.push(`Name: ${bank.holderName}`);
  if (bank.upiId) payoutLines.push(`UPI: ${bank.upiId}`);
  if (bank.accountNumber) {
    payoutLines.push(`Account: ${bank.accountNumber}`);
    if (bank.ifsc) payoutLines.push(`IFSC: ${bank.ifsc}`);
    if (bank.bankName) payoutLines.push(`Bank: ${bank.bankName}`);
  }

  await db.from("chat_messages").insert({
    order_id: order.id,
    sender_role: "user",
    sender_id: session.sub,
    body: [
      `Sell order opened: ${amountUsdt} USDT @ ₹${rate} = ₹${amountInr}.`,
      ...payoutLines,
      "Agent: pay INR to the details above, then mark I paid INR.",
    ].join("\n"),
  });

  await writeAudit(db, {
    actorId: session.sub,
    actorRole: session.role,
    action: "sell:open",
    meta: `${order.id} · ${amountUsdt} USDT · agent ${adRow.agent_id}`,
  });

  return jsonOk({
    order: mapSellOrder(order as SellOrderRow, {
      agentName: agent.name,
      userName: user.name,
      userPhone: user.phone,
    }),
  });
}
