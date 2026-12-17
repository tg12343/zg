import { NextResponse } from "next/server";

export function jsonOk<T>(data: T, init?: ResponseInit) {
  return NextResponse.json({ ok: true, data }, init);
}

export function jsonErr(message: string, status = 400, code?: string) {
  return NextResponse.json(
    { ok: false, error: message, code },
    { status },
  );
}

export function normalizePhone(input: string): string {
  return String(input || "").replace(/\D/g, "").slice(-10);
}

export function rateLimitKey(ip: string, action: string) {
  return `${action}:${ip}`;
}
