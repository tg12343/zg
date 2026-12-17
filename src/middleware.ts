import {
  portalFromHost,
  portalOrigin,
  toInternalPath,
  toPublicPath,
  type PortalId,
} from "@/lib/portals";
import { NextResponse, type NextRequest } from "next/server";

const STATIC_PREFIXES = [
  "/_next",
  "/favicon",
  "/images",
  "/assets",
  "/doingpay.apk",
];

function isStatic(pathname: string) {
  return (
    STATIC_PREFIXES.some((p) => pathname.startsWith(p)) ||
    pathname.endsWith(".ico") ||
    pathname.endsWith(".png") ||
    pathname.endsWith(".svg") ||
    pathname.endsWith(".txt") ||
    pathname.endsWith(".xml")
  );
}

function portalForInternalPath(pathname: string): PortalId | null {
  if (pathname === "/app" || pathname.startsWith("/app/")) return "app";
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return "admin";
  if (pathname === "/superadmin" || pathname.startsWith("/superadmin/")) {
    return "super";
  }
  return null;
}

export function middleware(request: NextRequest) {
  const host = request.headers.get("host") || "localhost:3010";
  const portal = portalFromHost(host);
  const { pathname, search } = request.nextUrl;

  if (
    isStatic(pathname) ||
    pathname.startsWith("/api") ||
    pathname.startsWith("/serwist") ||
    pathname.startsWith("/~offline")
  ) {
    return NextResponse.next();
  }

  // ─── WWW: force portal paths onto their subdomains ───
  if (portal === "www") {
    const target = portalForInternalPath(pathname);
    if (target) {
      const publicPath = toPublicPath(target, pathname);
      const url = new URL(
        `${publicPath === "/" ? "" : publicPath}${search}`,
        portalOrigin(target, host),
      );
      return NextResponse.redirect(url, 308);
    }
    return NextResponse.next();
  }

  // ─── Portal hosts: strip accidental /app|/admin|/superadmin in URL ───
  const prefix =
    portal === "app" ? "/app" : portal === "admin" ? "/admin" : "/superadmin";

  if (pathname === prefix || pathname.startsWith(`${prefix}/`)) {
    const publicPath = toPublicPath(portal, pathname);
    const url = request.nextUrl.clone();
    url.pathname = publicPath;
    return NextResponse.redirect(url, 308);
  }

  // Block crossing into another portal's internal tree via path
  const foreign = portalForInternalPath(pathname);
  if (foreign && foreign !== portal) {
    const publicPath = toPublicPath(foreign, pathname);
    const url = new URL(
      `${publicPath === "/" ? "" : publicPath}${search}`,
      portalOrigin(foreign, host),
    );
    return NextResponse.redirect(url, 308);
  }

  // Auth lives on www
  if (pathname === "/auth" || pathname.startsWith("/auth/")) {
    const url = new URL(`/auth${pathname.slice(5)}${search}`, portalOrigin("www", host));
    return NextResponse.redirect(url, 308);
  }

  // Rewrite short public path → internal Next route
  const internal = toInternalPath(portal, pathname);
  if (internal !== pathname) {
    const url = request.nextUrl.clone();
    url.pathname = internal;
    const res = NextResponse.rewrite(url);
    res.headers.set("x-doingpay-portal", portal);
    return res;
  }

  const res = NextResponse.next();
  res.headers.set("x-doingpay-portal", portal);
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|.*\\..*).*)"],
};
