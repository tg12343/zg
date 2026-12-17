import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

export async function writeAudit(
  db: SupabaseClient,
  opts: {
    actorId: string;
    actorRole: string;
    action: string;
    meta?: string;
  },
) {
  const { error } = await db.from("audits").insert({
    actor_id: opts.actorId,
    actor_role: opts.actorRole,
    action: opts.action,
    meta: opts.meta || null,
  });
  if (error) {
    console.error("[audit]", opts.action, error.message);
  }
}
