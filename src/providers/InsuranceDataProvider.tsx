import release from "virtual:catalogue-release";
import { createContext, useContext, useMemo } from "react";
import { useLocation } from "react-router";
import type { ReactNode } from "react";
import type { Category, InsuranceData, Insurer, Product } from "@/types/insurance";
import { DEFAULT_CATEGORIES, deriveInsurers } from "@/lib/categories";
import { idsForRoute, type Directory, type ProductSummary } from "@/lib/catalogue-release";
import { usePolicySet } from "@/hooks/use-policy-set";

interface InsuranceDataState {
  directory: Directory | null;
  data: InsuranceData | null;
  loading: boolean;
  error: string | null;
  generatedAt: string;
  retry: () => void;
}
const InsuranceDataContext = createContext<InsuranceDataState>({
  directory: null, data: null, loading: true, error: null, generatedAt: "未提供", retry: () => undefined,
});
const EMPTY: Product[] = [];

export function InsuranceDataProvider({ children }: { children: ReactNode }) {
  const { pathname, search } = useLocation();
  const requested = new URLSearchParams(search).get("product");
  const directory = release?.directory ?? null;
  const policySet = usePolicySet(directory ? idsForRoute(directory, pathname, requested) : []);
  const value = useMemo<InsuranceDataState>(() => ({
    ...policySet, directory, generatedAt: directory?.generated_at ?? "未提供",
  }), [directory, policySet]);
  return <InsuranceDataContext.Provider value={value}>{children}</InsuranceDataContext.Provider>;
}

export function useInsuranceData(): InsuranceDataState { return useContext(InsuranceDataContext); }
/** Complete navigation/search index. It deliberately has no policy/price fields. */
export function useProductDirectory(): ProductSummary[] {
  return useInsuranceData().directory?.products ?? EMPTY;
}
/** Only full products required by the current route, never directory placeholders. */
export function useProducts(categoryId?: string): Product[] {
  const { data } = useInsuranceData();
  return useMemo(() => {
    const products = data?.products ?? EMPTY;
    return categoryId ? products.filter(p => p.category === categoryId) : products;
  }, [data, categoryId]);
}
export function useProduct(id: string | undefined): Product | undefined {
  const { data } = useInsuranceData();
  return useMemo(() => id ? data?.products.find(p => p.id === id) : undefined, [data, id]);
}
export function useInsurers(): Insurer[] {
  const products = useProductDirectory();
  return useMemo(() => deriveInsurers(products), [products]);
}
export function useCategories(): Category[] {
  return useInsuranceData().directory?.categories ?? DEFAULT_CATEGORIES;
}
