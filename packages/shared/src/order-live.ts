/**
 * Lightweight order chat sync: prefer SSE (server Realtime), soft visibility
 * fallback with incremental `after` fetches — no fixed 3s polling.
 */

export type LiveMessage = {
  id: string;
  senderRole: "user" | "agent";
  body: string;
  attachmentUrl?: string;
  createdAt: string;
};

export type LiveOrder = {
  id: string;
  status: string;
  [key: string]: unknown;
};

type SoftFetch = (after: string) => Promise<{
  messages?: LiveMessage[];
  order?: LiveOrder | null;
}>;

export type OrderLiveHandlers = {
  onMessage: (message: LiveMessage) => void;
  onOrder?: (order: LiveOrder) => void;
  onMode?: (mode: "realtime" | "soft") => void;
};

function parseSseChunk(
  buffer: string,
  onEvent: (event: string, data: string) => void,
): string {
  const parts = buffer.split("\n\n");
  const rest = parts.pop() ?? "";
  for (const block of parts) {
    let event = "message";
    const dataLines: string[] = [];
    for (const line of block.split("\n")) {
      if (line.startsWith("event:")) event = line.slice(6).trim();
      else if (line.startsWith("data:")) dataLines.push(line.slice(5).trim());
    }
    if (dataLines.length) onEvent(event, dataLines.join("\n"));
  }
  return rest;
}

/** Open SSE live stream. Resolves when the stream ends/errors. */
export async function connectOrderLiveSse(
  url: string,
  opts: {
    headers?: HeadersInit;
    signal: AbortSignal;
    handlers: OrderLiveHandlers;
  },
): Promise<"ok" | "fail"> {
  try {
    const res = await fetch(url, {
      method: "GET",
      headers: {
        Accept: "text/event-stream",
        ...opts.headers,
      },
      credentials: "include",
      signal: opts.signal,
    });
    if (!res.ok || !res.body) return "fail";

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = "";
    let modeSent = false;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      buf = parseSseChunk(buf, (event, raw) => {
        let data: unknown = null;
        try {
          data = JSON.parse(raw);
        } catch {
          return;
        }
        const payload = data as {
          message?: LiveMessage;
          order?: LiveOrder;
          mode?: string;
        };
        if (event === "message" && payload.message) {
          opts.handlers.onMessage(payload.message);
        }
        if (event === "order" && payload.order && opts.handlers.onOrder) {
          opts.handlers.onOrder(payload.order);
        }
        if (event === "ready" && !modeSent) {
          modeSent = true;
          opts.handlers.onMode?.("realtime");
        }
        if (event === "fallback" && !modeSent) {
          modeSent = true;
          opts.handlers.onMode?.("soft");
        }
      });
    }
    return "ok";
  } catch (err) {
    if (opts.signal.aborted) return "ok";
    return "fail";
  }
}

/**
 * Soft sync: fetch only when the tab is visible; incremental `after` cursor.
 * Interval is long (default 12s) and pauses in background.
 */
export function startSoftOrderLive(
  fetchSince: SoftFetch,
  opts: {
    signal: AbortSignal;
    handlers: OrderLiveHandlers;
    intervalMs?: number;
    getAfter: () => string;
  },
): void {
  opts.handlers.onMode?.("soft");
  const intervalMs = opts.intervalMs ?? 12_000;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let running = false;

  const clear = () => {
    if (timer) clearTimeout(timer);
    timer = null;
  };

  const tick = async () => {
    if (opts.signal.aborted || running) return;
    if (typeof document !== "undefined" && document.visibilityState === "hidden") {
      schedule();
      return;
    }
    running = true;
    try {
      const after = opts.getAfter();
      const data = await fetchSince(after);
      for (const m of data.messages || []) opts.handlers.onMessage(m);
      if (data.order && opts.handlers.onOrder) opts.handlers.onOrder(data.order);
    } catch {
      /* ignore soft failures */
    } finally {
      running = false;
      schedule();
    }
  };

  const schedule = () => {
    clear();
    if (opts.signal.aborted) return;
    timer = setTimeout(() => void tick(), intervalMs);
  };

  const onVisible = () => {
    if (document.visibilityState === "visible") void tick();
  };

  document.addEventListener("visibilitychange", onVisible);
  window.addEventListener("focus", onVisible);
  opts.signal.addEventListener("abort", () => {
    clear();
    document.removeEventListener("visibilitychange", onVisible);
    window.removeEventListener("focus", onVisible);
  });

  void tick();
}
