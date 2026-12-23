import { NextResponse, type NextRequest } from "next/server";

function allowedOrigins(): string[] {
  const keys = [
    "NEXT_PUBLIC_WWW_URL",
    "NEXT_PUBLIC_APP_URL",
    "NEXT_PUBLIC_AGENT_URL",
    "NEXT_PUBLIC_ADMIN_URL",
    "CORS_ORIGINS",
  ];
  const out: string[] = [];
  for (const key of keys) {
    const raw = process.env[key] || "";
    for (const part of raw.split(",")) {
      const v = part.trim().replace(/\/$/, "");
      if (v) out.push(v);
    }
  }
  // Local + hosted Vercel defaults (portal → API when not same-origin proxied)
  for (const d of [
    "http://localhost:3010",
    "http://localhost:3011",
    "http://localhost:3012",
    "http://localhost:3013",
    "https://zingpay-users.vercel.app",
    "https://zingpay-agent.vercel.app",
    "https://zingpay-admin.vercel.app",
    "https://zingpay.pro",
    "https://www.zingpay.pro",
    "https://app.zingpay.pro",
    "https://agent.zingpay.pro",
    "https://admin.zingpay.pro",
  ]) {
    if (!out.includes(d)) out.push(d);
  }
  return out;
}

function corsHeaders(origin: string | null) {
  const allowed = allowedOrigins();
  const ok = origin && allowed.includes(origin.replace(/\/$/, ""));
  const headers = new Headers();
  if (ok && origin) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Allow-Credentials", "true");
    headers.set(
      "Access-Control-Allow-Headers",
      "Authorization, Content-Type, X-Requested-With",
    );
    headers.set(
      "Access-Control-Allow-Methods",
      "GET,POST,PATCH,PUT,DELETE,OPTIONS",
    );
    headers.set("Vary", "Origin");
  }
  return headers;
}

export function middleware(request: NextRequest) {
  const origin = request.headers.get("origin");
  const headers = corsHeaders(origin);

  if (request.method === "OPTIONS") {
    return new NextResponse(null, { status: 204, headers });
  }

  const res = NextResponse.next();
  headers.forEach((value, key) => res.headers.set(key, value));
  return res;
}

export const config = {
  matcher: ["/api/:path*"],
};
