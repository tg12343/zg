import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

const ACTION = "agent:display-orders";

function parseMeta(meta: string | null): { agentId: string; count: number | null } | null {
  const raw = String(meta || "");
  const split = raw.indexOf("|");
  if (split <= 0) return null;
  const agentId = raw.slice(0, split);
  const value = raw.slice(split + 1);
  if (value === "live") return { agentId, count: null };
  const count = Number(value);
  if (!Number.isInteger(count) || count < 0) return null;
  return { agentId, count };
}

/** Latest admin override per agent. Null means show the live order count. */
export async function readDisplayOrderOverrides(
  db: SupabaseClient,
  agentIds: string[],
): Promise<Map<string, number | null>> {
  const out = new Map<string, number | null>();
  if (agentIds.length === 0) return out;

  const { data, error } = await db
    .from("audits")
    .select("meta, created_at")
    .eq("action", ACTION)
    .order("created_at", { ascending: false })
    .limit(400);

  if (error) {
    console.error("[display-orders]", error.message);
    return out;
  }

  const wanted = new Set(agentIds);
  for (const row of data || []) {
    const parsed = parseMeta(row.meta);
    if (!parsed || !wanted.has(parsed.agentId) || out.has(parsed.agentId)) {
      continue;
    }
    out.set(parsed.agentId, parsed.count);
  }
  return out;
}

export function displayOrderMeta(agentId: string, count: number | null) {
  return `${agentId}|${count == null ? "live" : count}`;
}

export const DISPLAY_ORDER_ACTION = ACTION;
