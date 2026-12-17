"use client";

import { useEffect, useMemo, useState } from "react";

export function LoadMore({
  shown,
  total,
  step = 20,
  onMore,
}: {
  shown: number;
  total: number;
  step?: number;
  onMore: () => void;
}) {
  if (shown >= total) return null;
  const next = Math.min(step, total - shown);
  return (
    <div className="pt-1 text-center">
      <button
        type="button"
        onClick={onMore}
        className="ios-press inline-flex min-h-10 items-center rounded-full border border-line bg-bg-elevated px-4 text-[12px] font-semibold text-ink"
      >
        Show {next} more · {total - shown} left
      </button>
    </div>
  );
}

export function usePagedList<T>(items: T[], pageSize = 20) {
  const [limit, setLimit] = useState(pageSize);

  useEffect(() => {
    setLimit(pageSize);
  }, [items, pageSize]);

  const visible = useMemo(() => items.slice(0, limit), [items, limit]);

  return {
    visible,
    shown: visible.length,
    total: items.length,
    hasMore: visible.length < items.length,
    loadMore: () => setLimit((n) => n + pageSize),
  };
}
