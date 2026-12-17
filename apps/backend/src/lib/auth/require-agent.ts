import "server-only";

import { jsonErr } from "@/lib/api/http";
import { getSessionFromRequest, type SessionPayload } from "@/lib/auth/session";
import type { NextResponse } from "next/server";

export async function requireAgent(
  req: Request,
): Promise<SessionPayload | NextResponse> {
  const session = await getSessionFromRequest(req);
  if (!session) return jsonErr("Not authenticated.", 401);
  if (session.role !== "agent" && session.role !== "superadmin") {
    return jsonErr("Forbidden.", 403);
  }
  return session;
}

export function isSession(
  value: SessionPayload | NextResponse,
): value is SessionPayload {
  return Boolean(value && typeof value === "object" && "sub" in value && "role" in value);
}
