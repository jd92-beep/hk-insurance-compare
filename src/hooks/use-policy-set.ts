import { useCallback, useEffect, useMemo, useState } from "react";
import release from "virtual:catalogue-release";
import type { InsuranceData } from "@/types/insurance";
import { catalogueLoader } from "@/lib/catalogue-loader";

const load = release && catalogueLoader(release);
type LoadState = { key: string; data: InsuranceData | null; error: string | null };

/** Selections may contain old ids. Never fetch an arbitrary path or substitute
 * another policy. The complete directory is separate from this set of details. */
export function usePolicySet(ids: readonly string[]) {
  const wanted = new Set(ids);
  const key = JSON.stringify(release?.directory.products.filter(p => wanted.has(p.id)).map(p => p.id) ?? []);
  const cached = useMemo(() => load?.cached(JSON.parse(key)), [key]);
  const [state, setState] = useState<LoadState | null>(null);
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => { setState(null); setAttempt(n => n + 1); }, []);
  useEffect(() => {
    if (cached || !load) return;
    const controller = new AbortController();
    const { signal } = controller;
    load(JSON.parse(key), signal).then(data => {
      if (!signal.aborted) setState({ key, data, error: null });
    }).catch((error: unknown) => {
      if (signal.aborted) return;
      setState({ key, data: null, error: error instanceof Error && /[\u3400-\u9fff]/u.test(error.message)
        ? error.message : "載入資料失敗，請稍後再試。" });
    });
    return () => controller.abort();
  }, [key, attempt, cached]);
  // Ignore sort, filter and anchor changes. When the selection does change,
  // never render the last successful response against a new URL or new ids.
  const current = state?.key === key ? state : null;
  return useMemo(() => ({
    data: cached ?? current?.data ?? null,
    loading: !cached && !current,
    error: cached ? null : current?.error ?? null,
    retry,
  }), [current, cached, retry]);
}
