import ProductRecordState from "@/components/ProductRecordState";
import SharedCertificationNotice from "@/components/compare/SharedCertificationNotice";
import { AIA_RENEWAL_CONFLICT } from "@/lib/vhis-aia-conflicts";
import RenewalSourceNote from "@/components/vhis/RenewalSourceNote";
import { PriorityComparison } from "@/components/TravelPriorityResults";
import { emptyPriorities, lastPriorities, readPriorities, writePriorities } from "@/lib/travel-priorities";
import { priceDisplay } from "@/lib/premium-display";
import { MOTION } from "@/lib/motion-runtime";
import {
  COMPARE_GLOSSARY_NOTE,
  CROSS_CATEGORY_COMPARE_NOTICE,
  MULTI_TIER_COMPARE_NOTICE,
  hasMultiplePlanTiers,
  spansMultipleCategories,
} from "@/lib/evidence-status";
import ComparisonExportButton from "@/components/compare/ComparisonExportButton";
import SavedComparisons from "@/components/compare/SavedComparisons";
import CompareStarter from "@/components/compare/CompareStarter";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, ExternalLink, Plus, RotateCcw, X } from "lucide-react";
import { Link, useSearchParams } from "react-router";
import type { Product } from "@/types/insurance";
import Breadcrumbs from "@/components/Breadcrumbs";
import HarbourBanner from "@/components/HarbourBanner";
import EvidenceChip from "@/components/EvidenceChip";
import ComparisonGrid from "@/components/compare/ComparisonGrid";
import MobileCompare from "@/components/compare/MobileCompare";
import ProductPicker from "@/components/compare/ProductPicker";
import CompareShareButton from "@/components/compare/CompareShareButton";
import { PremiumStatusCell } from "@/components/compare/cells";
import { useInsuranceData } from "@/providers/InsuranceDataProvider";
import { usePolicySet } from "@/hooks/use-policy-set";
import { useCompare, COMPARE_LIMIT } from "@/providers/CompareProvider";
import { useIsMobile } from "@/hooks/use-mobile";
import { getInsurerColor } from "@/lib/insurer-colors";
import { CATEGORY_META } from "@/lib/categories";
import { cn } from "@/lib/utils";
import { canOfferComparison } from "@/lib/product-availability";

const EASE_OUT_EXPO = [0.22, 1, 0.36, 1] as [number, number, number, number];

function ComparisonHeader({ count, notice }: { count: number; notice: string }) {
  return (
    <HarbourBanner scene="compare" compact>
      <Breadcrumbs items={[{ label: "首頁", to: "/" }, { label: "比較工具" }]} />
      <h1 id={count ? undefined : "starter-title"} data-compare-focus tabIndex={-1}>並排比較保障</h1>
      <p>{count
        ? `已揀 ${count} 款產品。`
        : `自己揀最多 ${COMPARE_LIMIT} 款產品，或者由同類保險嘅示例組合開始。`}</p>
      {notice && <p role="status" className="text-small">{notice}</p>}
    </HarbourBanner>
  );
}

/** 已填產品欄（S2）：保險公司色條、產品連結及移除按鈕 */
function FilledSlot({
  product,
  generatedAt,
  onRemove,
}: {
  product: Product;
  generatedAt?: string;
  onRemove: (button: HTMLButtonElement) => void;
}) {
  const color = getInsurerColor(product.insurer);
  const icon = CATEGORY_META[product.category]?.icon;
  const pricing = priceDisplay(product);
  const buyUrl = pricing.buyUrl;

  return (
    <motion.div
      layout="position"
      initial={{ scale: MOTION.enterScale, opacity: 0, rotate: -2 }}
      animate={{ scale: 1, opacity: 1, rotate: 0 }}
      exit={{ x: MOTION.exitX, opacity: 0, scale: 0.88 }}
      transition={MOTION.springy}
      className="relative min-w-0 border-x border-b bg-paper"
      style={{ borderColor: "var(--line)" }}
    >
      <div className="h-[3px] w-full" style={{ background: color }} />
      <div className="flex flex-col gap-1.5 px-3 pb-3 pt-1">
        <div className="flex items-center justify-between gap-2">
          <p className="flex min-w-0 items-center gap-2 text-small">
            <span
              className="cat-icon h-5 w-5 shrink-0"
              style={{
                color,
                WebkitMaskImage: `url(${icon ?? "/cat-home.svg"})`,
                maskImage: `url(${icon ?? "/cat-home.svg"})`,
              }}
              aria-hidden="true"
            />
            <span className="truncate">
              <span className="font-grotesk font-bold text-ink">{product.insurer}</span>
              <span className="ml-1.5 font-medium text-ink-soft">{product.insurer_zh}</span>
            </span>
          </p>
          <button
            type="button"
            onClick={event => onRemove(event.currentTarget)}
            data-compare-remove={product.id}
            className="inline-flex h-11 w-11 items-center justify-center shrink-0 rounded-full p-1 text-ink-faint transition-colors hover:bg-red-wash hover:text-red"
            aria-label={`移除 ${product.product_name_zh || product.product_name}`}
          >
            <X size={15} />
          </button>
        </div>
        <Link
          to={`/product/${product.id}`}
          className="break-words font-bold leading-snug text-ink transition-colors hover:text-jade"
        >
          {product.product_name_zh || product.product_name}
        </Link>

        <ProductRecordState product={product} />
        {product.category !== "travel" && <>
          <EvidenceChip product={product} generatedAt={generatedAt} className="pt-0.5" />

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <PremiumStatusCell product={product} />
            {product.plan_official_urls && buyUrl ? (
              <Link to={`/product/${encodeURIComponent(product.id)}#pd-tiers`}
                className="inline-flex min-h-11 items-center gap-1 rounded-[8px] bg-jade-wash px-3 py-1 text-sm font-bold text-jade hover:bg-jade hover:text-paper">
                分計劃睇官網
              </Link>
            ) : buyUrl && (
              <a
                href={buyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-[8px] bg-jade-wash px-3 py-1 text-sm font-bold min-h-11 text-jade transition-colors hover:bg-jade hover:text-paper"
                title="前往保險公司核對條款及報價"
              >
                <span>{pricing.buyLabel ?? "官網報價"}</span>
                <ExternalLink size={11} />
              </a>
            )}
          </div>
        </>}
      </div>
    </motion.div>
  );
}

/** 比較工具 `/compare`（design/compare.md S0–S5） */
export default function Compare() {
  const { directory, generatedAt } = useInsuranceData();
  const compare = useCompare();
  const isMobile = useIsMobile();
  const [searchParams, setSearchParams] = useSearchParams();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerStatus, setPickerStatus] = useState("");
  const raw = searchParams.get("ids");
  const [applied, setApplied] = useState<string | null>(null);
  const incoming = useMemo(() => {
    if (raw === null || !directory) return null;
    const requested = [...new Set(raw.split(",", 1001).map(s => s.trim()).filter(Boolean))];
    const valid = requested.filter(id => directory.products.some(p => p.id === id));
    const ids = valid.slice(0, COMPARE_LIMIT);
    const notice = [
      valid.length < requested.length ? "連結內有產品唔喺現時目錄，已略過，冇用其他產品代替。" : "",
      valid.length > COMPARE_LIMIT ? `一次最多比較 ${COMPARE_LIMIT} 款，只顯示首 ${COMPARE_LIMIT} 款可用產品。` : "",
    ].filter(Boolean).join(" ");
    return { ids, notice };
  }, [directory, raw]);
  // Do not mount the starter or fetch a previous user's tray under a shared URL,
  // even on the first frame while the storage-backed selection catches up.
  const restoring = applied !== raw && incoming && incoming.ids.join(",") !== compare.items.join(",");
  const selected = restoring ? incoming.ids : compare.items;
  const notice = incoming?.notice ?? "";
  const { data, loading, error, retry } = usePolicySet(selected);
  const [initialPriorities] = useState(lastPriorities);
  const priorities = searchParams.has("ids") || searchParams.has("focus")
    ? readPriorities(searchParams) : initialPriorities;
  // Only acknowledge an incoming link after the tray actually agrees. Until
  // then the loading branch unmounts the old columns (including exit motion).
  if (directory && applied !== raw && !restoring) setApplied(raw);

  const products = useMemo(
    () =>
      compare.items
        .map((id) => data?.products.find((p) => p.id === id))
        .filter((p): p is Product => Boolean(p)),
    [data, compare.items],
  );

  useEffect(() => {
    if (!directory) return;
    if (restoring) {
      compare.replace(incoming.ids);
      return;
    }
    const next = compare.items.join(",");
    // Keep an incomplete link explicit until the reader changes the selection.
    if ((raw ?? "") === next || (incoming?.notice && incoming.ids.join(",") === next)) return;
    const hasTravel = directory.products.some(p => compare.items.includes(p.id) && p.category === "travel");
    const nextParams = writePriorities(new URLSearchParams(), hasTravel ? priorities : emptyPriorities);
    if (next) nextParams.set("ids", next);
    setSearchParams(nextParams, { replace: true });
  }, [compare, directory, incoming, priorities, raw, restoring, setSearchParams]);

  const startPreset = (ids: string[]) => {
    compare.replace(ids);
    // Opening a preset replaces a long preview on the same route, especially on phones.
    window.scrollTo(0, 0);
  };

  const restoreSaved = (ids: string[]) => {
    setSearchParams({ ids: ids.join(",") });
  };

  const addFromPicker = (id: string) => {
    if (compare.items.includes(id) || compare.items.length >= COMPARE_LIMIT) return;
    const chosen = directory?.products.find(product => product.id === id);
    if (!chosen || !canOfferComparison(chosen)) return;
    compare.add(id);
    setPickerStatus(`已加入${chosen?.product_name_zh || chosen?.product_name || "產品"}，現有 ${compare.items.length + 1} 份產品。`);
  };

  const focusAfterRemoval = (button: HTMLButtonElement, nextId?: string) => {
    const pathname = window.location.pathname;
    requestAnimationFrame(() => {
      if (window.location.pathname !== pathname || document.querySelector('[role="dialog"][data-state="open"]')) return;
      const active = document.activeElement;
      if (active && active !== document.body && active !== button) return;
      const next = [...document.querySelectorAll<HTMLButtonElement>('[data-compare-remove]')]
        .find(element => element.dataset.compareRemove === nextId && !element.disabled && element.getClientRects().length > 0);
      (next ?? document.querySelector<HTMLElement>('[data-compare-focus]'))?.focus();
    });
  };

  const removeProduct = (id: string, button: HTMLButtonElement) => {
    const index = products.findIndex(product => product.id === id);
    if (index < 0) return;
    const removed = products[index];
    const next = products[index + 1] ?? products[index - 1];
    compare.remove(id);
    setPickerStatus(`已移除${removed.product_name_zh || removed.product_name}，現有 ${products.length - 1} 份產品。`);
    focusAfterRemoval(button, next?.id);
  };

  const clearProducts = (button: HTMLButtonElement) => {
    compare.clear();
    setPickerStatus("已清空比較，現有 0 份產品。");
    focusAfterRemoval(button);
  };

  if (restoring || loading || error) {
    return <>
      <p role="status" aria-live="polite" className="sr-only">{pickerStatus}</p>
      <ComparisonHeader count={selected.length} notice={notice} />
      <div className="site-container min-h-[45vh] py-8">
        {restoring || loading ? <p role="status" className="text-small text-ink-soft">載入產品檔案中…</p>
          : <div role="alert" className="flex flex-wrap items-center gap-3 text-sm">
            <span>{error}</span>
            <button type="button" className="btn-ghost min-h-11" onClick={retry}>重試</button>
            <button type="button" className="btn-ghost min-h-11" onClick={() => window.location.reload()}>重新整理網頁</button>
            <button type="button" className="btn-ghost min-h-11" onClick={e => clearProducts(e.currentTarget)}>清空比較</button>
          </div>}
      </div>
    </>;
  }

  // S0 空狀態
  if (products.length === 0) {
    return (
      <>
        <p role="status" aria-live="polite" className="sr-only">{pickerStatus}</p>
        <ComparisonHeader count={0} notice={notice} />
        <div className="site-container pt-6">
          <button type="button" className="btn-primary mb-5" onClick={() => setPickerOpen(true)}>
            <Plus size={18} aria-hidden="true" />自己揀產品
          </button>
          <SavedComparisons
            selected={products}
            snapshotDate={generatedAt}
            onRestore={restoreSaved}
          />
        </div>
        <CompareStarter onStart={startPreset} />
        <ProductPicker
          open={pickerOpen}
          onOpenChange={setPickerOpen}
          selectedIds={compare.items}
          onSelect={addFromPicker}
        />
      </>
    );
  }

  const spare = products.length < COMPARE_LIMIT ? 1 : 0;
  /* Fluid left label column: clamp via .compare-label-col; product slots take remaining width */
  const slotColumns = `var(--compare-label-col, clamp(7.5rem, 18vw, 12.5rem)) repeat(${products.length}, minmax(0, 1fr))`;
  const firstCategory = products[0]?.category;
  const multiCategory = spansMultipleCategories(products);
  const multiTier = hasMultiplePlanTiers(products);

  return (
    <>
      <p role="status" aria-live="polite" className="sr-only">{pickerStatus}</p>
      <ComparisonHeader count={products.length} notice={[
        notice,
        products.some(p => !canOfferComparison(p))
          ? "呢份比較含有身份待核或重複記錄，只供翻查舊資料，唔代表可投保。" : "",
      ].filter(Boolean).join(" ")} />
      <div className="site-container-wide pb-24">
        <div className="flex flex-wrap items-center gap-2 py-5">
          <CompareShareButton priorities={products.some(p => p.category === "travel") ? priorities : emptyPriorities} ids={products.map(product => product.id)} className="inline-flex min-h-11 items-center gap-2 rounded-[10px] border px-4 text-sm font-bold text-ink transition-colors hover:bg-paper-3" />
          <ComparisonExportButton
            key={products.map(product => product.id).join(",")}
            products={products}
            snapshotDate={generatedAt}
          />
          <button
            type="button"
            onClick={event => clearProducts(event.currentTarget)}
            className="inline-flex min-h-11 items-center gap-2 rounded-[10px] px-3 text-sm font-bold text-red transition-colors hover:bg-red-wash sm:ml-auto"
          >
            <RotateCcw size={14} aria-hidden="true" />
            清空全部
          </button>
        </div>
        <SavedComparisons
          selected={products}
          snapshotDate={generatedAt}
          onRestore={restoreSaved}
        />

        <SharedCertificationNotice products={products} />
        {products.some(product => product.id === "medical-aia") && (
          <div className="mb-4 rounded-xl border border-line bg-paper px-4 py-3">
            <p className="text-sm font-bold text-ink">友邦自願醫保舊款新單資格待確認</p>
            <RenewalSourceNote certs={AIA_RENEWAL_CONFLICT.sources.map(s => s.code)} />
          </div>
        )}
        <PriorityComparison key={priorities.selected.join(",")} products={products} priorities={priorities} />
        {isMobile ? (
          <MobileCompare products={products} onRemove={removeProduct} />
        ) : (
          <>
            {/* S2 產品欄頭（sticky） */}
            <div className="sticky top-16 z-30">
              <div
                className="grid bg-paper/85 backdrop-blur-[12px]"
                style={
                  {
                    gridTemplateColumns: slotColumns,
                    "--compare-label-col": "clamp(7.5rem, 18vw, 12.5rem)",
                  } as CSSProperties
                }
              >
                <div
                  className="compare-label-col flex flex-col items-start justify-center border-b px-3 pb-3 text-sm text-ink-soft fold:px-4"
                  style={{ borderColor: "var(--line)" }}
                >
                  <span>比較項目</span>
                  {spare > 0 && <button type="button" onClick={() => setPickerOpen(true)}
                    className="mt-2 inline-flex min-h-11 items-center gap-1 rounded-lg bg-jade-wash px-3 font-bold text-jade">
                    <Plus size={16} aria-hidden="true" />加入產品
                  </button>}
                </div>
                <AnimatePresence mode="popLayout">
                  {products.map((p) => (
                    <FilledSlot
                      key={p.id}
                      product={p}
                      generatedAt={generatedAt}
                      onRemove={button => removeProduct(p.id, button)}
                    />
                  ))}
                </AnimatePresence>
              </div>
            </div>

            {/* S3 對照表 */}
            <ComparisonGrid products={products} generatedAt={generatedAt} />
          </>
        )}

        {/* S4 表格底操作帶 */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-12% 0px" }}
          transition={{ duration: 0.5, ease: EASE_OUT_EXPO }}
          className="flex flex-wrap items-center justify-center gap-4 py-12"
        >
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            disabled={compare.isFull}
            className={cn("btn-primary", compare.isFull && "cursor-not-allowed opacity-40")}
            title={compare.isFull ? `最多比較 ${COMPARE_LIMIT} 份產品` : undefined}
          >
            <Plus size={17} />
            揀多份產品
          </button>
          {firstCategory && (
            <Link to={`/category/${firstCategory}`} className="btn-ghost">
              去類別頁繼續格價
              <ArrowRight size={17} />
            </Link>
          )}
          <CompareShareButton priorities={products.some(p => p.category === "travel") ? priorities : emptyPriorities} ids={products.map(product => product.id)} className="inline-flex h-[52px] items-center gap-2 rounded-[10px] px-4 text-small font-bold text-ink-soft transition-colors hover:text-red" />
        </motion.div>

        {/* S5 比較須知 */}
        <motion.aside
          initial={{ clipPath: "inset(0 100% 0 0)" }}
          whileInView={{ clipPath: "inset(0 0% 0 0)" }}
          viewport={{ once: true, margin: "-15% 0px" }}
          transition={{ duration: 0.7, ease: EASE_OUT_EXPO }}
          className="mx-auto max-w-[820px] rounded-card border-l-4 border-amber bg-amber-wash p-7"
        >
          <h2 className="h3-style text-ink">比較須知</h2>
          <ol className="mt-3 flex list-decimal flex-col gap-2 pl-5 text-small text-ink-soft">
            {multiCategory && <li>{CROSS_CATEGORY_COMPARE_NOTICE}</li>}
            {multiTier && <li>{MULTI_TIER_COMPARE_NOTICE}</li>}
            <li>每欄係一份產品嘅總覽。比較上限、保費及自付費時，請核對計算期間、年齡、級別同地區。未核到對應條款唔等於不保。</li>
            <li>{COMPARE_GLOSSARY_NOTE} <Link className="font-semibold text-jade underline" to="/guides">投保指南・詞彙</Link></li>
            <li>保費以官網為準；快照 {generatedAt}；儲存／匯出唔係報價或投保建議。</li>
          </ol>
        </motion.aside>

        <ProductPicker
          open={pickerOpen}
          onOpenChange={setPickerOpen}
          selectedIds={compare.items}
          onSelect={addFromPicker}
        />
      </div>
    </>
  );
}
