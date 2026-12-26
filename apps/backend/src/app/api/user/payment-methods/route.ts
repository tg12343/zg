import { jsonErr, jsonOk } from "@/lib/api/http";
import { hitRateLimit } from "@/lib/api/rate-limit";
import { getSessionFromRequest } from "@/lib/auth/session";
import { getAdminDb } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";

const KINDS = new Set([
  "upi",
  "erupee",
  "cash_bank",
  "imps",
  "neft",
  "rtgs",
  "gpay",
  "phonepe",
]);

type MethodIn = {
  id?: string;
  kind?: string;
  upiId?: string;
  qrDataUrl?: string;
  holderName?: string;
  accountNumber?: string;
  ifsc?: string;
  bankName?: string;
  createdAt?: string;
};

function sanitizeMethods(raw: unknown) {
  if (!Array.isArray(raw)) return null;
  if (raw.length > 12) return null;

  const out: Record<string, unknown>[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const m = item as MethodIn;
    const kind = String(m.kind || "").trim();
    if (!KINDS.has(kind)) continue;
    const id = String(m.id || "").trim();
    if (!id || id.length > 64) continue;

    const row: Record<string, unknown> = {
      id,
      kind,
      createdAt: String(m.createdAt || new Date().toISOString()).slice(0, 40),
    };

    const upiId = String(m.upiId || "").trim();
    if (upiId) {
      if (upiId.length > 120) return null;
      row.upiId = upiId;
    }
    const holderName = String(m.holderName || "").trim();
    if (holderName) {
      if (holderName.length > 120) return null;
      row.holderName = holderName;
    }
    const accountNumber = String(m.accountNumber || "").replace(/\s/g, "");
    if (accountNumber) {
      if (accountNumber.length > 32) return null;
      row.accountNumber = accountNumber;
    }
    const ifsc = String(m.ifsc || "").trim().toUpperCase();
    if (ifsc) {
      if (ifsc.length > 16) return null;
      row.ifsc = ifsc;
    }
    const bankName = String(m.bankName || "").trim();
    if (bankName) {
      if (bankName.length > 120) return null;
      row.bankName = bankName;
    }
    const qrDataUrl = String(m.qrDataUrl || "").trim();
    if (qrDataUrl) {
      if (!qrDataUrl.startsWith("data:image/")) return null;
      if (qrDataUrl.length > 450_000) return null;
      row.qrDataUrl = qrDataUrl;
    }

    out.push(row);
  }
  return out;
}

export async function PUT(req: Request) {
  if (!isSupabaseConfigured()) {
    return jsonErr("Supabase not configured.", 503, "SUPABASE_NOT_CONFIGURED");
  }
  const session = await getSessionFromRequest(req);
  if (!session) return jsonErr("Not authenticated.", 401);
  if (session.role !== "user") return jsonErr("Forbidden.", 403);

  const limit = hitRateLimit(`paymethods:${session.sub}`, 40, 15 * 60 * 1000);
  if (!limit.allowed) {
    return jsonErr("Too many updates. Try again shortly.", 429);
  }

  const body = (await req.json().catch(() => null)) as {
    paymentMethods?: unknown;
  } | null;

  const methods = sanitizeMethods(body?.paymentMethods);
  if (!methods) return jsonErr("Invalid payment methods.");

  const imps = methods.find(
    (m) =>
      m.kind === "imps" ||
      m.kind === "neft" ||
      m.kind === "rtgs" ||
      m.kind === "cash_bank",
  ) as
    | {
        holderName?: string;
        accountNumber?: string;
        ifsc?: string;
        bankName?: string;
      }
    | undefined;
  const upi = methods.find(
    (m) => m.kind === "upi" || m.kind === "gpay" || m.kind === "phonepe",
  ) as { upiId?: string } | undefined;

  const bank =
    imps?.accountNumber && imps.ifsc && imps.holderName
      ? {
          holderName: imps.holderName,
          accountNumber: imps.accountNumber,
          ifsc: imps.ifsc,
          bankName: imps.bankName || "Bank",
          ...(upi?.upiId ? { upiId: upi.upiId } : {}),
        }
      : undefined;

  const db = getAdminDb();
  const patch: Record<string, unknown> = {
    payment_methods: methods,
    updated_at: new Date().toISOString(),
  };
  if (bank) patch.bank = bank;

  const { data, error } = await db
    .from("users")
    .update(patch)
    .eq("id", session.sub)
    .select("payment_methods, bank")
    .maybeSingle();

  if (error || !data) {
    console.error("[payment-methods PUT]", error?.message);
    return jsonErr("Could not save payment methods.", 500);
  }

  return jsonOk({
    paymentMethods: Array.isArray(data.payment_methods)
      ? data.payment_methods
      : methods,
    bank: data.bank ?? bank ?? null,
  });
}
