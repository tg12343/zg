import "server-only";

import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import type { OtpPurpose } from "@/lib/otp/store";

const COOKIE = "doingpay_otp_challenge";

type Payload = {
  purpose: OtpPurpose;
  identity: string;
  tokenId: string;
  exp: number;
};

function secret() {
  return process.env.SESSION_SECRET || "dev-otp-secret";
}

function sign(payload: Payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = createHmac("sha256", secret()).update(body).digest("base64url");
  return `${body}.${sig}`;
}

function unsign(raw: string): Payload | null {
  const [body, sig] = raw.split(".");
  if (!body || !sig) return null;
  const expected = createHmac("sha256", secret()).update(body).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Payload;
    if (!payload?.tokenId || !payload?.identity || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function setOtpChallengeCookie(input: {
  purpose: OtpPurpose;
  identity: string;
  tokenId: string;
  ttlMs?: number;
}) {
  const ttl = input.ttlMs ?? 15 * 60_000;
  const value = sign({
    purpose: input.purpose,
    identity: input.identity,
    tokenId: input.tokenId,
    exp: Date.now() + ttl,
  });
  const jar = await cookies();
  jar.set(COOKIE, value, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: Math.ceil(ttl / 1000),
  });
}

export async function readOtpChallengeCookie(
  purpose: OtpPurpose,
  identity: string,
): Promise<string | null> {
  const jar = await cookies();
  const raw = jar.get(COOKIE)?.value;
  if (!raw) return null;
  const payload = unsign(raw);
  if (!payload) return null;
  if (payload.purpose !== purpose) return null;
  if (payload.identity !== identity) return null;
  return payload.tokenId;
}

export async function clearOtpChallengeCookie() {
  const jar = await cookies();
  jar.set(COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}
