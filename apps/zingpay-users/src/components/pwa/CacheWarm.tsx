"use client";

import { useEffect } from "react";

/**
 * After first paint, warm the cache with the main mobile routes
 * so the next open feels instant (service worker + browser cache).
 */
const WARM = [
  "/",
  "/auth",
  "/home",
  "/contest",
  "/sell",
  "/~offline",
  "/manifest.webmanifest",
] as const;

export function CacheWarm() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("caches" in window)) return;
    if (sessionStorage.getItem("zp-cache-warmed") === "1") return;
    sessionStorage.setItem("zp-cache-warmed", "1");

    const run = async () => {
      try {
        // Let the first render finish; then prefetch quietly.
        await new Promise((r) => setTimeout(r, 1200));
        await Promise.allSettled(
          WARM.map((url) =>
            fetch(url, { credentials: "same-origin", cache: "force-cache" }),
          ),
        );
        // Prefetch Next data for app shell when idle
        if ("requestIdleCallback" in window) {
          (
            window as Window & {
              requestIdleCallback: (cb: () => void) => void;
            }
          ).requestIdleCallback(() => {
            WARM.forEach((href) => {
              const link = document.createElement("link");
              link.rel = "prefetch";
              link.href = href;
              document.head.appendChild(link);
            });
          });
        }
      } catch {
        /* ignore warm failures */
      }
    };

    void run();
  }, []);

  return null;
}
