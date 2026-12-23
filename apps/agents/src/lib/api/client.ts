"use client";

import { readClientSessionToken } from "@/lib/auth/client-token";

type ApiOk<T> = { ok: true; data: T };
type ApiErr = { ok: false; error: string; code?: string };
export type ApiResult<T> = ApiOk<T> | ApiErr;

/** Must live in the Next app so NEXT_PUBLIC_* is inlined for the browser. */
export function apiOrigin(): string {
  if (typeof window !== "undefined") {
    const host = window.location.hostname;
    if (host !== "localhost" && host !== "127.0.0.1") {
      return window.location.origin.replace(/\/$/, "");
    }
  }
  const raw =
    process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ||
    (process.env.NODE_ENV !== "production" ? "http://localhost:3020" : "");
  return raw;
}

export function resolveApiUrl(path: string) {
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  const base = apiOrigin();
  if (!base) return path;
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

export function authHeaders(): HeadersInit {
  const token = readClientSessionToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function resolveUrl(path: string) {
  return resolveApiUrl(path);
}

export async function apiPost<T>(
  path: string,
  body?: unknown,
): Promise<ApiResult<T>> {
  const res = await fetch(resolveUrl(path), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(),
    },
    credentials: "include",
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = (await res.json().catch(() => null)) as ApiResult<T> | null;
  if (!json || typeof json !== "object") {
    return { ok: false, error: `Request failed (${res.status})` };
  }
  return json;
}

export async function apiGet<T>(path: string): Promise<ApiResult<T>> {
  const res = await fetch(resolveUrl(path), {
    method: "GET",
    headers: {
      ...authHeaders(),
    },
    credentials: "include",
  });
  const json = (await res.json().catch(() => null)) as ApiResult<T> | null;
  if (!json || typeof json !== "object") {
    return { ok: false, error: `Request failed (${res.status})` };
  }
  return json;
}

export async function apiPatch<T>(
  path: string,
  body?: unknown,
): Promise<ApiResult<T>> {
  const res = await fetch(resolveUrl(path), {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(),
    },
    credentials: "include",
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = (await res.json().catch(() => null)) as ApiResult<T> | null;
  if (!json || typeof json !== "object") {
    return { ok: false, error: `Request failed (${res.status})` };
  }
  return json;
}

export async function apiPut<T>(
  path: string,
  body?: unknown,
): Promise<ApiResult<T>> {
  const res = await fetch(resolveUrl(path), {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(),
    },
    credentials: "include",
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = (await res.json().catch(() => null)) as ApiResult<T> | null;
  if (!json || typeof json !== "object") {
    return { ok: false, error: `Request failed (${res.status})` };
  }
  return json;
}

export async function apiDelete<T>(path: string): Promise<ApiResult<T>> {
  const res = await fetch(resolveUrl(path), {
    method: "DELETE",
    headers: {
      ...authHeaders(),
    },
    credentials: "include",
  });
  const json = (await res.json().catch(() => null)) as ApiResult<T> | null;
  if (!json || typeof json !== "object") {
    return { ok: false, error: `Request failed (${res.status})` };
  }
  return json;
}
