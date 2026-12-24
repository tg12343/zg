"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  clearDurableSession,
  saveDurableSession,
} from "@/lib/auth/durable-session";
import { apiPost } from "@/lib/api/client";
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

/** Empty defaults — real users come from Supabase auth APIs. */
const defaultSettings: PlatformSettings = {
  usdtInrRate: 116,
  inrOrderRatio: 1.02,
  teamCommissionPercent: 3,
  minInrDeposit: 1000,
  minUsdtDeposit: 20,
  minSellUsdt: 5,
  trc20Address: "",
  bep20Address: "",
  trc20QrUrl: "",
  bep20QrUrl: "",
  supportTelegram: "",
  supportWhatsapp: "",
  apkUrl: "",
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
  /** False until AuthBootstrap finishes restore — gates RequireAuth redirects. */
  authReady: boolean;

  login: (phone: string, password: string) => { ok: boolean; message: string };
  agentLogin: (
    username: string,
    password: string,
  ) => { ok: boolean; message: string };
  hydrateSession: (session: Session | null) => void;
  setAuthReady: (ready: boolean) => void;
  upsertUser: (user: User) => void;
  replaceUsers: (users: User[]) => void;
  logout: () => Promise<void>;
  register: (input: {
    phone: string;
    password: string;
    name: string;
    invite?: string;
  }) => { ok: boolean; message: string };
  resetPassword: (phone: string, password: string) => { ok: boolean; message: string };
  createAgent: (input: {
    name: string;
    username: string;
    password: string;
  }) => { ok: boolean; message: string; agent?: User };
  resetAgentPassword: (
    agentId: string,
    password: string,
  ) => { ok: boolean; message: string };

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
      users: [],
      deposits: [],
      inrDeposits: [],
      sellOrders: [],
      support: [],
      tasks: [],
      audits: [],
      settings: defaultSettings,
      session: null,
      authReady: false,

      login: (phone, password) => {
        const p = phone.replace(/\D/g, "").slice(-10);
        const user = get().users.find(
          (u) => u.phone === p && u.password === password,
        );
        if (!user) return { ok: false, message: "Invalid mobile or password." };
        if (user.role === "agent") {
          return { ok: false, message: "Agents sign in on the agent portal." };
        }
        if (user.status === "locked") {
          return { ok: false, message: "Account locked." };
        }
        const session = {
          userId: user.id,
          phone: user.phone,
          role: user.role,
        };
        set({ session });
        saveDurableSession(session);
        get().logAudit(`login:${user.role}`, user.phone);
        return { ok: true, message: "Welcome back." };
      },

      agentLogin: (username, password) => {
        const u = username.trim().toLowerCase();
        const user = get().users.find(
          (row) =>
            row.role === "agent" &&
            (row.username || "").toLowerCase() === u &&
            row.password === password,
        );
        if (!user) return { ok: false, message: "Invalid username or password." };
        if (user.status === "locked") {
          return { ok: false, message: "Agent account locked." };
        }
        const session = {
          userId: user.id,
          phone: user.username || user.phone || "",
          role: user.role,
        };
        set({ session });
        saveDurableSession(session);
        get().logAudit("login:agent", user.username || user.id);
        return { ok: true, message: "Welcome back." };
      },

      hydrateSession: (session) => {
        if (!session) {
          set({ session: null });
          return;
        }
        set({ session });
        saveDurableSession(session);
      },

      setAuthReady: (ready) => {
        set({ authReady: ready });
      },

      upsertUser: (user) => {
        const rest = get().users.filter((u) => u.id !== user.id && u.phone !== user.phone);
        set({ users: [user, ...rest] });
      },

      replaceUsers: (users) => {
        set({ users });
      },

      logout: async () => {
        // Clear the API cookie before dropping the client session.
        // RequireAuth redirects as soon as session is null, and that
        // navigation aborted the logout request and left the cookie alive.
        await apiPost("/api/auth/logout", {}).catch(() => {});
        clearDurableSession();
        set({ session: null });
      },

      register: ({ phone, password, name, invite }) => {
        const p = phone.replace(/\D/g, "").slice(-10);
        if (p.length !== 10) return { ok: false, message: "Enter valid 10-digit mobile." };
        if (get().users.some((u) => u.phone === p)) {
          return { ok: false, message: "Mobile already registered." };
        }
        const inviteTrim = invite?.trim().toUpperCase() || "";
        let agentId: string | undefined;
        if (inviteTrim) {
          if (inviteTrim.startsWith("AG")) {
            return {
              ok: false,
              message: "Use a member invite code. Agent codes are not accepted.",
            };
          }
          const referrer = get().users.find(
            (u) => u.inviteCode.toUpperCase() === inviteTrim,
          );
          if (!referrer || referrer.role !== "user") {
            return { ok: false, message: "Invite code not found." };
          }
          if (referrer.agentId) agentId = referrer.agentId;
        }
        const inviteCode = `ZP${Math.floor(1000 + Math.random() * 9000)}`;
        const user: User = {
          id: id("u"),
          phone: p,
          password,
          name: name || `User ${p.slice(-4)}`,
          role: "user",
          inviteCode,
          referredBy: inviteTrim || undefined,
          agentId,
          balanceUsdt: 0,
          balanceInr: 0,
          status: "active",
          createdAt: now(),
        };
        set({ users: [user, ...get().users] });
        const session = {
          userId: user.id,
          phone: user.phone,
          role: user.role,
        };
        set({ session });
        saveDurableSession(session);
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

      createAgent: ({ name, username, password }) => {
        const u = username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "");
        if (u.length < 3) {
          return { ok: false, message: "Username must be at least 3 characters." };
        }
        if (password.length < 6) {
          return { ok: false, message: "Password must be at least 6 characters." };
        }
        if (get().users.some((row) => (row.username || "").toLowerCase() === u)) {
          return { ok: false, message: "Username already taken." };
        }
        const inviteCode = `AG${Math.floor(1000 + Math.random() * 9000)}`;
        const agent: User = {
          id: id("ag"),
          phone: "",
          username: u,
          password,
          name: name.trim() || u,
          role: "agent",
          inviteCode,
          balanceUsdt: 0,
          balanceInr: 0,
          status: "active",
          createdAt: now(),
        };
        set({ users: [agent, ...get().users] });
        get().logAudit("agent:create", u);
        return { ok: true, message: "Agent created.", agent };
      },

      resetAgentPassword: (agentId, password) => {
        if (password.length < 6) {
          return { ok: false, message: "Password must be at least 6 characters." };
        }
        const exists = get().users.some(
          (u) => u.id === agentId && u.role === "agent",
        );
        if (!exists) return { ok: false, message: "Agent not found." };
        set({
          users: get().users.map((u) =>
            u.id === agentId ? { ...u, password } : u,
          ),
        });
        get().logAudit("agent:password", agentId);
        return { ok: true, message: "Password updated." };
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
          actorRole: s?.role ?? "superadmin",
          action,
          meta,
          createdAt: now(),
        };
        set({ audits: [row, ...get().audits].slice(0, 200) });
      },
    }),
    {
      name: "zingpay-store-v1",
      version: 6,
      onRehydrateStorage: () => () => {
        // AuthBootstrap sets authReady after cookie / hop restore.
        // Unlocking here redirected a fresh app-origin login back to /auth.
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      migrate: (persisted): any => {
        const state = (persisted || {}) as Partial<AppState> & {
          settings?: PlatformSettings;
          users?: User[];
          session?: Session | null;
        };
        // v6: account data lives in Supabase — only keep session locally.
        // Briefly retain users for one-time payment-method migration on boot.
        if (state.session && (state.session.role as string) === "admin") {
          state.session = { ...state.session, role: "agent" };
        }
        if (state.settings) {
          state.settings = {
            ...defaultSettings,
            ...state.settings,
            teamCommissionPercent: 3,
            minUsdtDeposit: 20,
          };
          if (state.settings.apkUrl === "/zingpay.apk") {
            state.settings.apkUrl = "";
          }
        }
        return {
          session: state.session ?? null,
          settings: state.settings ?? defaultSettings,
          users: state.users ?? [],
        };
      },
      // Session + light settings. Keep the signed-in profile so reloads
      // do not blank the app while /me hydrates. Payments still come from Supabase.
      partialize: (state) => ({
        session: state.session,
        users: state.session
          ? state.users
              .filter((u) => u.id === state.session?.userId)
              .map((u) => ({
                ...u,
                password: "",
                mpin: u.mpin ? "****" : undefined,
              }))
          : [],
        settings: {
          ...defaultSettings,
          usdtInrRate: state.settings.usdtInrRate,
          minUsdtDeposit: state.settings.minUsdtDeposit,
          minSellUsdt: state.settings.minSellUsdt,
          teamCommissionPercent: state.settings.teamCommissionPercent,
          apkUrl: state.settings.apkUrl,
          trc20Address: state.settings.trc20Address,
          bep20Address: state.settings.bep20Address,
          supportTelegram: state.settings.supportTelegram,
          supportWhatsapp: state.settings.supportWhatsapp,
        },
      }),
    },
  ),
);
