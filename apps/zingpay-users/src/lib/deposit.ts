/** Temporary desk wallets until live addresses are configured. */
export const TEMP_WALLETS = {
  TRC20: {
    address: "TXYZdemoZingPayTRC20WalletAddr9kQ",
    note: "Temporary TRC20 desk wallet",
  },
  BEP20: {
    address: "0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0",
    note: "Temporary BEP20 desk wallet",
  },
} as const;

export function qrUrlForAddress(address: string, size = 220) {
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(address)}`;
}

export function resolveDepositWallet(
  network: "TRC20" | "BEP20",
  configuredAddress?: string,
  configuredQr?: string,
) {
  const temp = TEMP_WALLETS[network];
  const address = configuredAddress?.trim() || temp.address;
  const qr = configuredQr?.trim() || qrUrlForAddress(address);
  const isTemp = !configuredAddress?.trim();
  return { address, qr, isTemp };
}

/** Any non-empty ref — formats vary by wallet / exchange. */
export function normalizeTxRef(
  raw: string,
): { ok: true; hash: string } | { ok: false; error: string } {
  const hash = raw.trim();
  if (!hash) return { ok: false, error: "Paste the transaction id / hash." };
  if (hash.length < 6) {
    return { ok: false, error: "Transaction id looks too short." };
  }
  return { ok: true, hash };
}
