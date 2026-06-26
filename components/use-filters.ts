"use client";

import { useCallback, useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { Filters } from "@/lib/filters";

const FILTER_KEYS = [
  "projectId",
  "clientId",
  "serviceType",
  "actStatus",
  "dateFrom",
  "dateTo",
  "q",
] as const;

export function useFilters() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const queryString = searchParams.toString();

  const filters = useMemo(() => {
    const f: Filters = {};
    for (const key of FILTER_KEYS) {
      const value = searchParams.get(key);
      if (value) (f as Record<string, string>)[key] = value;
    }
    return f;
  }, [searchParams]);

  const setFilters = useCallback(
    (patch: Record<string, string | undefined>) => {
      const params = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(patch)) {
        if (value === undefined || value === "") params.delete(key);
        else params.set(key, value);
      }
      const next = params.toString();
      router.replace(next ? `${pathname}?${next}` : pathname, {
        scroll: false,
      });
    },
    [searchParams, router, pathname]
  );

  const reset = useCallback(() => {
    router.replace(pathname, { scroll: false });
  }, [router, pathname]);

  const hasActiveFilters = FILTER_KEYS.some((k) => searchParams.get(k));

  return { filters, queryString, setFilters, reset, hasActiveFilters };
}
