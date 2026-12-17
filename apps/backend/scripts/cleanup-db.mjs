/**
 * Wipe all rows from known tables (auth rebuild).
 * Does NOT drop tables — run supabase/CLEANUP.sql in SQL Editor for that.
 * Usage: npm run db:cleanup
 */
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;

if (!url || !secret) {
  console.error("Need NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SECRET_KEY in .env.local");
  process.exit(1);
}

const db = createClient(url, secret, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const tables = [
  "deposits",
  "inr_deposits",
  "sell_orders",
  "support_messages",
  "tasks",
  "platform_settings",
  "audits",
  "users",
];

for (const t of tables) {
  const probe = await db.from(t).select("*").limit(1);
  if (probe.error) {
    console.log(t + ": skip (" + probe.error.message + ")");
    continue;
  }
  const row = probe.data?.[0];
  if (!row) {
    console.log(t + ": already empty");
    continue;
  }
  const key = "id" in row ? "id" : Object.keys(row)[0];
  const { error, count } = await db
    .from(t)
    .delete()
    .not(key, "is", null)
    .select("*", { count: "exact" });
  console.log(t + ":", error ? "ERR " + error.message : "wiped " + (count ?? 0));
}

console.log("\nDone. Drop unused tables via CLEANUP.sql in Supabase SQL Editor.");
