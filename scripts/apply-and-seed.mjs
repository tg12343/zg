/**
 * After GRANTS.sql is run in Supabase SQL Editor, seed demo admin/user.
 * Usage: node --env-file=.env.local scripts/apply-and-seed.mjs
 */
import { createClient } from "@supabase/supabase-js";
import bcrypt from "bcryptjs";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;

if (!url || !secret?.startsWith("sb_secret_")) {
  console.error("Fill NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SECRET_KEY in .env.local");
  process.exit(1);
}

const db = createClient(url, secret, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const probe = await db.from("users").select("id").limit(1);
if (probe.error) {
  console.error("DB not writable yet:", probe.error.message);
  console.error("");
  console.error("1) Open Supabase → SQL Editor");
  console.error("2) Paste + Run: web/supabase/GRANTS.sql  (already on clipboard if you used open)");
  console.error("3) Re-run: npm run db:seed");
  process.exit(1);
}

const demos = [
  {
    phone: "9876543210",
    password: "user123",
    name: "Demo User",
    role: "user",
    invite_code: "DP1001",
    balance_usdt: 125.5,
    balance_inr: 8400,
  },
  {
    phone: "9999999999",
    password: "admin123",
    name: "Platform Admin",
    role: "admin",
    invite_code: "DPADMIN",
    balance_usdt: 0,
    balance_inr: 0,
  },
  {
    phone: "8888888888",
    password: "super123",
    name: "Super Admin",
    role: "superadmin",
    invite_code: "DPSUPER",
    balance_usdt: 0,
    balance_inr: 0,
  },
];

for (const d of demos) {
  const password_hash = await bcrypt.hash(d.password, 12);
  const { error } = await db.from("users").upsert(
    {
      phone: d.phone,
      password_hash,
      name: d.name,
      role: d.role,
      invite_code: d.invite_code,
      balance_usdt: d.balance_usdt,
      balance_inr: d.balance_inr,
      status: "active",
      updated_at: new Date().toISOString(),
    },
    { onConflict: "phone" },
  );
  if (error) console.error("FAIL", d.phone, error.message);
  else console.log("OK", d.role, d.phone, "/", d.password);
}

console.log("Seed done — login via /auth with the phones above.");
