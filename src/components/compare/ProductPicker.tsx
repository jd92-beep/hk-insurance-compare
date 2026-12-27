import ProductRecordState from "@/components/ProductRecordState";
import { usePolicySet } from "@/hooks/use-policy-set";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Search } from "lucide-react";
import type { ProductSummary } from "@/lib/catalogue-release";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useCategories, useProductDirectory } from "@/providers/InsuranceDataProvider";
import { CATEGORY_META, CATEGORY_ORDER, categoryColor } from "@/lib/categories";
import { canOfferComparison, isReferenceOnlyProduct } from "@/lib/product-availability";
import { cn } from "@/lib/utils";
import { captureDialogFocus, restoreDialogFocus, type DialogFocusOrigin } from "@/lib/dialog-focus";

// Commit a choice only after its entire, version-matched packet is available.
// Cancelling/unmounting detaches the listener, not another route's shared fetch.
function CheckChoice({ id, onReady }: { id: string; onReady: () => void }) {
  const { data, error, retry } = usePolicySet([id]);
  useEffect(() => {
    if (data?.products.some(product => product.id === id)) onReady();
  }, [data, id, onReady]);
  return error ? <div role="alert" className="px-6 pt-2 text-small">
    {error} 未加入產品。
    <button className="btn-ghost ml-2 min-h-11" type="button" onClick={retry}>重試</button>
  </div> : <p role="status" className="px-6 pt-2 text-small">正核對產品資料…</p>;
}

/**
 * 產品選擇器 modal（compare.md S2）：
 * 搜尋框 + 按類別分組嘅產品清單；已選產品置灰。
 */
export default function ProductPicker({
  open,
  onOpenChange,
  selectedIds,
  onSelect,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 已在比較欄嘅產品 id（置灰顯示） */
  selectedIds: string[];
  onSelect: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const focusOrigin = useRef<DialogFocusOrigin | null>(null);
  const products = useProductDirectory();
  const categories = useCategories();

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    const match = (p: ProductSummary) =>
      q === "" ||
      p.insurer.toLowerCase().includes(q) ||
      p.insurer_zh.toLowerCase().includes(q) ||
      p.product_name.toLowerCase().includes(q) ||
      p.product_name_zh.toLowerCase().includes(q);
    const byCat = new Map<string, ProductSummary[]>();
    for (const p of products) {
      if (!canOfferComparison(p) || !match(p)) continue;
      const list = byCat.get(p.category) ?? [];
      list.push(p);
      byCat.set(p.category, list);
    }
    // 類別內按保險公司＋產品名排序：醫療類有 28 份產品，同一公司嘅計劃要黐埋一齊先易揀
    for (const list of byCat.values()) {
      list.sort(
        (a, b) =>
          Number(isReferenceOnlyProduct(a)) - Number(isReferenceOnlyProduct(b)) ||
          a.insurer_zh.localeCompare(b.insurer_zh, "zh-Hant-HK") ||
          (a.product_name_zh || a.product_name).localeCompare(
            b.product_name_zh || b.product_name,
            "zh-Hant-HK",
          ),
      );
    }
    return CATEGORY_ORDER.filter((id) => byCat.has(id)).map((id) => ({
      id,
      name: categories.find((c) => c.id === id)?.name_zh ?? id,
      products: byCat.get(id) ?? [],
    }));
  }, [products, categories, query]);

  return (
    <Dialog open={open} onOpenChange={next => {
      if (!next) setPending(null);
      onOpenChange(next);
    }}>
      <DialogContent
        closeLabel="關閉比較選擇器"
        closeClassName="right-1 top-1 inline-flex size-11 items-center justify-center"
        onOpenAutoFocus={() => { focusOrigin.current = captureDialogFocus(); }}
        onCloseAutoFocus={event => {
          event.preventDefault();
          restoreDialogFocus(focusOrigin.current, event.target instanceof HTMLElement ? event.target : null, () => document.querySelector<HTMLElement>('[data-compare-focus]'));
        }}
        className="flex max-h-[85vh] w-[calc(100%-32px)] max-w-[640px] flex-col gap-0 overflow-hidden rounded-card border bg-paper p-0"
        style={{ borderColor: "var(--line)" }}
      >
        <DialogHeader className="border-b px-6 pb-4 pt-6 pr-14 text-left" style={{ borderColor: "var(--line)" }}>
          <DialogTitle className="font-serif text-[22px] font-bold text-ink">
            加入產品並排對照
          </DialogTitle>
          <DialogDescription className="text-small text-ink-soft">
            全部 {products.length} 份產品檔案，搜尋公司或產品名即時篩選。
          </DialogDescription>
        </DialogHeader>

        <div className="border-b px-6 py-3" style={{ borderColor: "var(--line)" }}>
          <label className="flex items-center gap-2.5 rounded-[10px] border bg-paper-2 px-3.5 py-2.5" style={{ borderColor: "var(--line)" }}>
            <Search size={16} className="shrink-0 text-ink-faint" />
            <input
              type="search"
              value={query}
              onChange={(e) => { setPending(null); setQuery(e.target.value); }}
              placeholder="搜尋產品或保險公司…"
              className="w-full bg-transparent text-[15px] text-ink outline-none placeholder:text-ink-faint"
              aria-label="搜尋產品"
            />
          </label>
        </div>

        {open && pending && <CheckChoice id={pending} onReady={() => {
          setPending(null);
          setQuery("");
          onOpenChange(false);
          onSelect(pending);
        }} />}
        <div className="flex-1 overflow-y-auto px-3 py-3">
          {grouped.length === 0 && (
            <p className="px-3 py-10 text-center text-small text-ink-faint">
              搵唔到「{query}」相關產品。
            </p>
          )}
          {grouped.map((group) => {
            const color = categoryColor(group.id);
            const icon = CATEGORY_META[group.id]?.icon;
            return (
              <section key={group.id} className="mb-2">
                <h3
                  className="sticky top-0 flex items-center gap-2 bg-paper px-3 py-2 text-small font-bold"
                  style={{ color }}
                >
                  <span
                    className="cat-icon h-4 w-4"
                    style={{
                      color,
                      WebkitMaskImage: `url(${icon ?? "/cat-home.svg"})`,
                      maskImage: `url(${icon ?? "/cat-home.svg"})`,
                    }}
                    aria-hidden="true"
                  />
                  {group.name}
                  <span className="font-grotesk font-medium text-ink-faint">{group.products.length}</span>
                </h3>
                <ul className="flex flex-col">
                  {group.products.map((p) => {
                    const selected = selectedIds.includes(p.id);
                    return (
                      <li key={p.id}>
                        <button
                          type="button"
                          disabled={selected}
                          onClick={() => setPending(p.id)}
                          className={cn(
                            "flex w-full items-center justify-between gap-3 rounded-[10px] px-3 py-2.5 text-left transition-colors",
                            selected ? "cursor-default opacity-45" : "hover:bg-paper-2",
                          )}
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-[14.5px] font-medium text-ink">
                              {p.product_name_zh || p.product_name}
                            </span>
                            <span className="block truncate text-small text-ink-faint">
                              <span className="font-grotesk">{p.insurer}</span>
                              <span className="ml-1.5">{p.insurer_zh}</span>
                            </span>
                            <ProductRecordState product={p} />
                          </span>
                          {selected ? (
                            <span className="chip shrink-0 bg-jade-wash font-bold text-jade">
                              <Check size={12} />
                              已加入
                            </span>
                          ) : (
                            !p.premium_available && p.hasQuoteLink && (
                              <span className="chip shrink-0 bg-amber-wash text-amber">往官網核對保費</span>
                            )
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
