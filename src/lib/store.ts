"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type {
  AuditLog,
  Deposit,
  InrDeposit,
  PlatformSettings,
  SellOrder,
  SupportMessage,
  TaskItem,
  User,
} from "./types";

const now = () => new Date().toISOString();
const id = (p: string) => `${p}_${Math.random().toString(36).slice(2, 10)}`;

const seedUsers: User[] = [
  {
    id: "u_demo",
    phone: "9876543210",
    password: "user123",
    name: "Demo User",
    email: "demo@doingpay.in",
    role: "user",
    inviteCode: "DP1001",
    balanceUsdt: 125.5,
    balanceInr: 8400,
    status: "active",
    createdAt: now(),
    bank: {
      holderName: "Demo User",
      accountNumber: "123456789012",
      ifsc: "HDFC0001234",
      bankName: "HDFC Bank",
      upiId: "demo@okhdfcbank",
    },
    withdrawalLimitUsdt: 500,
  },
  {
    id: "u_admin",
    phone: "9999999999",
    password: "admin123",
    name: "Platform Admin",
    role: "admin",
    inviteCode: "DPADMIN",
    balanceUsdt: 0,
    balanceInr: 0,
    status: "active",
    createdAt: now(),
  },
  {
    id: "u_super",
    phone: "8888888888",
    password: "super123",
    name: "Super Admin",
    role: "superadmin",
    inviteCode: "DPSUPER",
    balanceUsdt: 0,
    balanceInr: 0,
    status: "active",
    createdAt: now(),
  },
  {
    id: "u_ref1",
    phone: "9111111111",
    password: "user123",
    name: "Team Member A",
    role: "user",
    inviteCode: "DP2001",
    referredBy: "DP1001",
    balanceUsdt: 40,
    balanceInr: 2000,
    status: "active",
    createdAt: now(),
  },
];

const defaultSettings: PlatformSettings = {
  usdtInrRate: 116,
  inrOrderRatio: 1.02,
  teamCommissionPercent: 8,
  minInrDeposit: 1000,
  minUsdtDeposit: 10,
  minSellUsdt: 5,
  trc20Address: "TDoingPayDemoTrc20WalletAddressXXXX",
  bep20Address: "0xDoingPayDemoBep20WalletAddressXXXX",
  trc20QrUrl:
    "https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=TDoingPayDemoTrc20WalletAddressXXXX",
  bep20QrUrl:
    "https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=0xDoingPayDemoBep20WalletAddressXXXX",
  supportTelegram: "https://t.me/DoingPay_OO",
  supportWhatsapp: "https://wa.me/919999999999",
  apkUrl: "/doingpay.apk",
  inrPresetAmounts: [1000, 2000, 5000, 10000, 25000],
};

interface Session {
  userId: string;
  phone: string;
  role: User["role"];
}

interface AppState {
  users: User[];
  deposits: Deposit[];
  inrDeposits: InrDeposit[];
  sellOrders: SellOrder[];
  support: SupportMessage[];
  tasks: TaskItem[];
  audits: AuditLog[];
  settings: PlatformSettings;
  session: Session | null;

  login: (phone: string, password: string) => { ok: boolean; message: string };
  hydrateSession: (session: Session) => void;
  upsertUser: (user: User) => void;
  replaceUsers: (users: User[]) => void;
  logout: () => void;
  register: (input: {
    phone: string;
    password: string;
    name: string;
    invite?: string;
  }) => { ok: boolean; message: string };
  resetPassword: (phone: string, password: string) => { ok: boolean; message: string };

  currentUser: () => User | null;
  updateProfile: (userId: string, patch: Partial<User>) => void;

  createUsdtDeposit: (input: Omit<Deposit, "id" | "status" | "createdAt">) => void;
  createInrDeposit: (input: Omit<InrDeposit, "id" | "status" | "createdAt">) => void;
  createSellOrder: (input: Omit<SellOrder, "id" | "status" | "createdAt" | "amountInr" | "rate">) => void;

  setDepositStatus: (id: string, status: Deposit["status"]) => void;
  setInrDepositStatus: (id: string, status: InrDeposit["status"]) => void;
  setSellStatus: (id: string, status: SellOrder["status"]) => void;

  updateSettings: (patch: Partial<PlatformSettings>) => void;
  addSupportMessage: (msg: Omit<SupportMessage, "id" | "createdAt">) => void;
  addTask: (title: string, rewardUsdt: number) => void;
  deleteTask: (id: string) => void;
  lockUser: (userId: string, locked: boolean) => void;
  setUserRole: (userId: string, role: User["role"]) => void;
  adjustBalance: (userId: string, usdtDelta: number, inrDelta?: number) => void;
  logAudit: (action: string, meta?: string) => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      users: seedUsers,
      deposits: [
        {
          id: "d1",
          userId: "u_demo",
          userPhone: "9876543210",
          amountUsdt: 50,
          network: "TRC20",
          status: "pending",
          createdAt: now(),
        },
      ],
      inrDeposits: [],
      sellOrders: [],
      support: [
        {
          id: "s1",
          phone: "9876543210",
          senderType: "user",
          message: "Hi, need help with deposit approval.",
          createdAt: now(),
        },
      ],
      tasks: [
        {
          id: "t1",
          title: "Complete KYC selfie",
          rewardUsdt: 1,
          status: "open",
          createdAt: now(),
        },
      ],
      audits: [],
      settings: defaultSettings,
      session: null,

      login: (phone, password) => {
        const p = phone.replace(/\D/g, "").slice(-10);
        const user = get().users.find(
          (u) => u.phone === p && u.password === password,
        );
        if (!user) return { ok: false, message: "Invalid mobile or password." };
        if (user.status === "locked") {
          return { ok: false, message: "Account locked by admin." };
        }
        set({
          session: { userId: user.id, phone: user.phone, role: user.role },
        });
        get().logAudit(`login:${user.role}`, user.phone);
        return { ok: true, message: "Welcome back." };
      },

      hydrateSession: (session) => {
        set({ session });
      },

      upsertUser: (user) => {
        const rest = get().users.filter((u) => u.id !== user.id && u.phone !== user.phone);
        set({ users: [user, ...rest] });
      },

      replaceUsers: (users) => {
        set({ users });
      },

      logout: () => set({ session: null }),

      register: ({ phone, password, name, invite }) => {
        const p = phone.replace(/\D/g, "").slice(-10);
        if (p.length !== 10) return { ok: false, message: "Enter valid 10-digit mobile." };
        if (get().users.some((u) => u.phone === p)) {
          return { ok: false, message: "Mobile already registered." };
        }
        const inviteCode = `DP${Math.floor(1000 + Math.random() * 9000)}`;
        const user: User = {
          id: id("u"),
          phone: p,
          password,
          name: name || `User ${p.slice(-4)}`,
          role: "user",
          inviteCode,
          referredBy: invite?.trim() || undefined,
          balanceUsdt: 0,
          balanceInr: 0,
          status: "active",
          createdAt: now(),
        };
        set({ users: [user, ...get().users] });
        set({
          session: { userId: user.id, phone: user.phone, role: user.role },
        });
        return { ok: true, message: "Account created." };
      },

      resetPassword: (phone, password) => {
        const p = phone.replace(/\D/g, "").slice(-10);
        const users = get().users.map((u) =>
          u.phone === p ? { ...u, password } : u,
        );
        if (!get().users.some((u) => u.phone === p)) {
          return { ok: false, message: "Mobile not found." };
        }
        set({ users });
        return { ok: true, message: "Password updated." };
      },

      currentUser: () => {
        const s = get().session;
        if (!s) return null;
        return get().users.find((u) => u.id === s.userId) ?? null;
      },

      updateProfile: (userId, patch) => {
        set({
          users: get().users.map((u) => (u.id === userId ? { ...u, ...patch } : u)),
        });
      },

      createUsdtDeposit: (input) => {
        const row: Deposit = {
          ...input,
          id: id("dep"),
          status: "pending",
          createdAt: now(),
        };
        set({ deposits: [row, ...get().deposits] });
      },

      createInrDeposit: (input) => {
        const row: InrDeposit = {
          ...input,
          id: id("inr"),
          status: "pending",
          createdAt: now(),
        };
        set({ inrDeposits: [row, ...get().inrDeposits] });
      },

      createSellOrder: (input) => {
        const rate = get().settings.usdtInrRate;
        const row: SellOrder = {
          ...input,
          id: id("sell"),
          rate,
          amountInr: +(input.amountUsdt * rate).toFixed(2),
          status: "pending",
          createdAt: now(),
        };
        set({ sellOrders: [row, ...get().sellOrders] });
      },

      setDepositStatus: (depId, status) => {
        const dep = get().deposits.find((d) => d.id === depId);
        if (!dep) return;
        set({
          deposits: get().deposits.map((d) =>
            d.id === depId ? { ...d, status } : d,
          ),
        });
        if (status === "approved") {
          get().adjustBalance(dep.userId, dep.amountUsdt, 0);
        }
        get().logAudit(`deposit:${status}`, depId);
      },

      setInrDepositStatus: (depId, status) => {
        const dep = get().inrDeposits.find((d) => d.id === depId);
        if (!dep) return;
        set({
          inrDeposits: get().inrDeposits.map((d) =>
            d.id === depId ? { ...d, status } : d,
          ),
        });
        if (status === "approved") {
          const usdt = dep.amountInr / get().settings.usdtInrRate;
          get().adjustBalance(dep.userId, +usdt.toFixed(4), 0);
        }
        get().logAudit(`inr:${status}`, depId);
      },

      setSellStatus: (orderId, status) => {
        const order = get().sellOrders.find((o) => o.id === orderId);
        if (!order) return;
        set({
          sellOrders: get().sellOrders.map((o) =>
            o.id === orderId ? { ...o, status } : o,
          ),
        });
        if (status === "approved" || status === "completed") {
          get().adjustBalance(order.userId, -order.amountUsdt, order.amountInr);
        }
        get().logAudit(`sell:${status}`, orderId);
      },

      updateSettings: (patch) => {
        set({ settings: { ...get().settings, ...patch } });
        get().logAudit("settings:update", JSON.stringify(Object.keys(patch)));
      },

      addSupportMessage: (msg) => {
        set({
          support: [
            { ...msg, id: id("msg"), createdAt: now() },
            ...get().support,
          ],
        });
      },

      addTask: (title, rewardUsdt) => {
        set({
          tasks: [
            {
              id: id("task"),
              title,
              rewardUsdt,
              status: "open",
              createdAt: now(),
            },
            ...get().tasks,
          ],
        });
      },

      deleteTask: (taskId) => {
        set({ tasks: get().tasks.filter((t) => t.id !== taskId) });
      },

      lockUser: (userId, locked) => {
        set({
          users: get().users.map((u) =>
            u.id === userId
              ? { ...u, status: locked ? "locked" : "active" }
              : u,
          ),
        });
        get().logAudit(locked ? "user:lock" : "user:unlock", userId);
      },

      setUserRole: (userId, role) => {
        set({
          users: get().users.map((u) =>
            u.id === userId ? { ...u, role } : u,
          ),
        });
        get().logAudit("user:role", `${userId}:${role}`);
      },

      adjustBalance: (userId, usdtDelta, inrDelta = 0) => {
        set({
          users: get().users.map((u) =>
            u.id === userId
              ? {
                  ...u,
                  balanceUsdt: Math.max(0, +(u.balanceUsdt + usdtDelta).toFixed(4)),
                  balanceInr: Math.max(0, +(u.balanceInr + inrDelta).toFixed(2)),
                }
              : u,
          ),
        });
      },

      logAudit: (action, meta) => {
        const s = get().session;
        const row: AuditLog = {
          id: id("aud"),
          actorId: s?.userId ?? "system",
          actorRole: s?.role ?? "admin",
          action,
          meta,
          createdAt: now(),
        };
        set({ audits: [row, ...get().audits].slice(0, 200) });
      },
    }),
    { name: "doingpay-store-v1" },
  ),
);
