"use client";

import { readClientSessionToken } from "@/lib/auth/client-token";

type ApiOk<T> = { ok: true; data: T };
type ApiErr = { ok: false; error: string; code?: string };
export type ApiResult<T> = ApiOk<T> | ApiErr;

const NETWORK_ERROR = "Could not reach the desk. Check your connection and try again.";

/** Must live in the Next app so NEXT_PUBLIC_* is inlined for the browser. */
export function apiOrigin(): string {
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

async function apiRequest<T>(
  path: string,
  init: RequestInit,
): Promise<ApiResult<T>> {
  try {
    const res = await fetch(resolveUrl(path), init);
    const json = (await res.json().catch(() => null)) as ApiResult<T> | null;
    if (!json || typeof json !== "object") {
      return { ok: false, error: `Request failed (${res.status})` };
    }
    return json;
  } catch {
    return { ok: false, error: NETWORK_ERROR };
  }
}

export async function apiPost<T>(
  path: string,
  body?: unknown,
): Promise<ApiResult<T>> {
  return apiRequest<T>(path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(),
    },
    credentials: "include",
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export async function apiGet<T>(path: string): Promise<ApiResult<T>> {
  return apiRequest<T>(path, {
    method: "GET",
    headers: {
      ...authHeaders(),
    },
    credentials: "include",
  });
}

export async function apiPatch<T>(
  path: string,
  body?: unknown,
): Promise<ApiResult<T>> {
  return apiRequest<T>(path, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(),
    },
    credentials: "include",
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export async function apiPut<T>(
  path: string,
  body?: unknown,
): Promise<ApiResult<T>> {
  return apiRequest<T>(path, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(),
    },
    credentials: "include",
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export async function apiDelete<T>(path: string): Promise<ApiResult<T>> {
  return apiRequest<T>(path, {
    method: "DELETE",
    headers: {
      ...authHeaders(),
    },
    credentials: "include",
  });
}
