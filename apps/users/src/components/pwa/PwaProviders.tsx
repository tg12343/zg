"use client";

import { CacheWarm } from "@/components/pwa/CacheWarm";
import { SerwistProvider } from "@serwist/turbopack/react";
import type { ReactNode } from "react";

export function PwaProviders({ children }: { children: ReactNode }) {
  return (
    <SerwistProvider
      swUrl="/serwist/sw.js"
      // Keep SW off in local `next dev` so edits stay hot; production caches hard.
      disable={process.env.NODE_ENV !== "production"}
      reloadOnOnline
      cacheOnNavigation
    >
      <CacheWarm />
      {children}
    </SerwistProvider>
  );
}
