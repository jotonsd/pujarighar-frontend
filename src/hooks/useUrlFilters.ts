"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

type FilterValue = string | number;

// Keeps a flat filter/pagination object (page, search, status dropdowns,
// etc.) in sync with the URL query string, so reloading or sharing a link
// preserves exactly what was being viewed instead of every admin list page
// resetting back to page 1 with no filters on refresh. `defaults` doubles
// as the "omit from URL" value for each key — a field still at its default
// is left out of the query string entirely, keeping URLs short.
export function useUrlFilters<T extends Record<string, FilterValue>>(
  defaults: T,
): [T, (patch: Partial<T>) => void] {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [state, setState] = useState<T>(() => {
    const initial = { ...defaults };
    for (const key of Object.keys(defaults) as (keyof T)[]) {
      const raw = searchParams.get(key as string);
      if (raw === null || raw === '') continue;
      const defaultValue = defaults[key];
      initial[key] = (typeof defaultValue === 'number' ? (Number(raw) || defaultValue) : raw) as T[keyof T];
    }
    return initial;
  });

  useEffect(() => {
    const params = new URLSearchParams();
    for (const key of Object.keys(state) as (keyof T)[]) {
      const value = state[key];
      if (value !== defaults[key] && value !== '') params.set(key as string, String(value));
    }
    const qs = params.toString();
    router.replace(`${pathname}${qs ? `?${qs}` : ''}`, { scroll: false });
    // Only the state itself should trigger a URL sync — `defaults`/
    // `router`/`pathname` are stable for the component's lifetime, and
    // including them would just be noise.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const patch = (p: Partial<T>) => setState(prev => ({ ...prev, ...p }));
  return [state, patch];
}
