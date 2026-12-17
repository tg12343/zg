"use client";

type ApiOk<T> = { ok: true; data: T };
type ApiErr = { ok: false; error: string; code?: string };
export type ApiResult<T> = ApiOk<T> | ApiErr;

export async function apiPost<T>(
  path: string,
  body?: unknown,
): Promise<ApiResult<T>> {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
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
  const res = await fetch(path, {
    method: "GET",
    credentials: "include",
  });
  const json = (await res.json().catch(() => null)) as ApiResult<T> | null;
  if (!json || typeof json !== "object") {
    return { ok: false, error: `Request failed (${res.status})` };
  }
  return json;
}
