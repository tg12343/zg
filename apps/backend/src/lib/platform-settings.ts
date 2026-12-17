import "server-only";

import { getAdminDb } from "@/lib/supabase/admin";

export type PlatformSettingsDto = {
  usdtInrRate: number;
  minUsdtDeposit: number;
  minInrDeposit: number;
  minSellUsdt: number;
  teamCommissionPercent: number;
  inrOrderRatio: number;
  trc20Address: string;
  bep20Address: string;
  trc20QrUrl: string;
  bep20QrUrl: string;
  supportTelegram: string;
  supportWhatsapp: string;
  apkUrl: string;
  updatedAt?: string;
};

const DEFAULTS: PlatformSettingsDto = {
  usdtInrRate: 90,
  minUsdtDeposit: 20,
  minInrDeposit: 500,
  minSellUsdt: 10,
  teamCommissionPercent: 3,
  inrOrderRatio: 1,
  trc20Address: "",
  bep20Address: "",
  trc20QrUrl: "",
  bep20QrUrl: "",
  supportTelegram: "",
  supportWhatsapp: "",
  apkUrl: "",
};

export function mapPlatformSettings(
  row: Record<string, unknown> | null | undefined,
): PlatformSettingsDto {
  if (!row) return { ...DEFAULTS };
  return {
    usdtInrRate: Number(row.usdt_inr_rate ?? DEFAULTS.usdtInrRate),
    minUsdtDeposit: Number(row.min_usdt_deposit ?? DEFAULTS.minUsdtDeposit),
    minInrDeposit: Number(row.min_inr_deposit ?? DEFAULTS.minInrDeposit),
    minSellUsdt: Number(row.min_sell_usdt ?? DEFAULTS.minSellUsdt),
    teamCommissionPercent: Number(
      row.team_commission_percent ?? DEFAULTS.teamCommissionPercent,
    ),
    inrOrderRatio: Number(row.inr_order_ratio ?? DEFAULTS.inrOrderRatio),
    trc20Address: String(row.trc20_address || ""),
    bep20Address: String(row.bep20_address || ""),
    trc20QrUrl: String(row.trc20_qr_url || ""),
    bep20QrUrl: String(row.bep20_qr_url || ""),
    supportTelegram: String(row.support_telegram || ""),
    supportWhatsapp: String(row.support_whatsapp || ""),
    apkUrl: String(row.apk_url || ""),
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
}

export async function getPlatformSettings(): Promise<PlatformSettingsDto> {
  const db = getAdminDb();
  const { data, error } = await db
    .from("platform_settings")
    .select("*")
    .eq("id", 1)
    .maybeSingle();
  if (error) {
    console.error("[platform_settings]", error.message);
    return { ...DEFAULTS };
  }
  return mapPlatformSettings(data as Record<string, unknown> | null);
}
