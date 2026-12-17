export type Role = "user" | "admin" | "superadmin";

export type OrderStatus = "pending" | "approved" | "rejected" | "completed";

export interface User {
  id: string;
  phone: string;
  password: string;
  name: string;
  email?: string;
  role: Role;
  inviteCode: string;
  referredBy?: string;
  balanceUsdt: number;
  balanceInr: number;
  status: "active" | "locked";
  mpin?: string;
  createdAt: string;
  bank?: BankDetails;
  withdrawalLimitUsdt?: number;
}

export interface BankDetails {
  holderName: string;
  accountNumber: string;
  ifsc: string;
  bankName: string;
  upiId?: string;
}

export interface Deposit {
  id: string;
  userId: string;
  userPhone: string;
  amountUsdt: number;
  network: "TRC20" | "BEP20";
  txHash?: string;
  proofUrl?: string;
  status: OrderStatus;
  createdAt: string;
}

export interface InrDeposit {
  id: string;
  userId: string;
  userPhone: string;
  amountInr: number;
  proofUrl?: string;
  qrUrl?: string;
  status: OrderStatus;
  createdAt: string;
}

export interface SellOrder {
  id: string;
  userId: string;
  userPhone: string;
  amountUsdt: number;
  amountInr: number;
  rate: number;
  status: OrderStatus;
  bankSnapshot?: BankDetails;
  createdAt: string;
}

export interface SupportMessage {
  id: string;
  phone: string;
  senderType: "user" | "admin";
  message: string;
  createdAt: string;
}

export interface PlatformSettings {
  usdtInrRate: number;
  inrOrderRatio: number;
  teamCommissionPercent: number;
  minInrDeposit: number;
  minUsdtDeposit: number;
  minSellUsdt: number;
  trc20Address: string;
  bep20Address: string;
  trc20QrUrl: string;
  bep20QrUrl: string;
  supportTelegram: string;
  supportWhatsapp: string;
  apkUrl: string;
  inrPresetAmounts: number[];
}

export interface TaskItem {
  id: string;
  title: string;
  rewardUsdt: number;
  status: "open" | "done";
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actorId: string;
  actorRole: Role;
  action: string;
  meta?: string;
  createdAt: string;
}
