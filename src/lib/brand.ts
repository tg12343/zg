export const BRAND = {
  name: "DoingPay",
  tagline: "Secure P2P Settlement",
  protocol: "2026 Protocol Version 4.2",
  accentLabel: "DOINGPAY",
} as const;

export const DEMO_ACCOUNTS = {
  user: { phone: "9876543210", password: "user123", role: "user" as const },
  admin: { phone: "9999999999", password: "admin123", role: "admin" as const },
  superadmin: {
    phone: "8888888888",
    password: "super123",
    role: "superadmin" as const,
  },
} as const;
