import { officialOnly } from "@/lib/pdf-delivery";
import { officialPdfSource } from "@/lib/pdf-sources";
import { archiveLandingPage } from "@/lib/issuer-page";
import { pendingIdentity } from "@/lib/product-availability";
import { reviewedQuoteDisplay } from "@/lib/reviewed-quote-display";
import HarbourBanner from "@/components/HarbourBanner";
import Breadcrumbs from "@/components/Breadcrumbs";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { Check, Copy, ExternalLink, FileText, HelpCircle, Layers, Search } from "lucide-react";
import { useCategories, useInsuranceData, useProduct, useProductDirectory } from "@/providers/InsuranceDataProvider";
import { categoryName, CATEGORY_ORDER } from "@/lib/categories";
import { type EvidenceEntry, evidenceEntries, evidenceHref, resolveEvidenceFromEntries, reviewedBaggageUpdate, reviewedFragments, sourceHref, sourceTarget } from "@/lib/pdf-evidence";

import PdfCenterTour from "@/components/documents/PdfCenterTour";
import ExternalPageCue from "@/components/documents/ExternalPageCue";
import PdfEvidenceViewer from "@/components/documents/PdfEvidenceViewer";

export default function Documents() {
  const products = useProductDirectory();
  const categories = useCategories();
  const { loading, error } = useInsuranceData();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");
  const [replayTour, setReplayTour] = useState(0);
  const viewerRef = useRef<HTMLElement>(null);

  const requested = params.get("product");

  // 1. 根據 URL requested 找到對應產品
  const currentProduct = useMemo(() => {
    // An obsolete product URL must never land on an unrelated policy.
    return requested ? products.find((p) => p.id === requested) : products[0];
  }, [products, requested]);

  // 2. 第一級：保險類別 (Category)
  const [userCategory, setUserCategory] = useState<string | null>(null);
  const selectedCategory = userCategory ?? currentProduct?.category ?? "all";

  // 所有具備產品的類別清單
  const availableCategories = useMemo(() => {
    const set = new Set(products.map((p) => p.category));
    return CATEGORY_ORDER.filter((cat) => set.has(cat));
  }, [products]);

  // 3. 第二級：保險公司 (Insurer) —— 依據選中的 Category 動態計算
  const availableInsurers = useMemo(() => {
    const list =
      selectedCategory === "all"
        ? products
        : products.filter((p) => p.category === selectedCategory);
    const map = new Map<string, { insurer: string; insurer_zh: string; count: number }>();
    for (const p of list) {
      const key = p.insurer || p.insurer_zh;
      if (!map.has(key)) {
        map.set(key, { insurer: p.insurer, insurer_zh: p.insurer_zh, count: 1 });
      } else {
        map.get(key)!.count++;
      }
    }
    return Array.from(map.values()).sort((a, b) =>
      a.insurer_zh.localeCompare(b.insurer_zh, "zh-Hant-HK")
    );
  }, [products, selectedCategory]);

  const [userInsurer, setUserInsurer] = useState<string | null>(null);
  const selectedInsurer = useMemo(() => {
    if (!currentProduct) return "";
    if (userInsurer && availableInsurers.some((i) => i.insurer === userInsurer)) {
      return userInsurer;
    }
    if (currentProduct && availableInsurers.some((i) => i.insurer === currentProduct.insurer)) {
      return currentProduct.insurer;
    }
    return availableInsurers[0]?.insurer ?? "";
  }, [userInsurer, availableInsurers, currentProduct]);

  // 4. 第三級：該公司在該類別下的產品清單
  const categoryProductsForInsurer = useMemo(() => {
    if (!selectedInsurer) return [];
    return products.filter(
      (p) =>
        (selectedCategory === "all" || p.category === selectedCategory) &&
        (p.insurer === selectedInsurer || p.insurer_zh === selectedInsurer)
    );
  }, [products, selectedCategory, selectedInsurer]);

  // 5. 最終生效產品 (Effective Product)
  const selectedProduct = useMemo(() => {
    if (requested) return currentProduct;
    if (categoryProductsForInsurer.length === 1) {
      return categoryProductsForInsurer[0];
    }
    if (categoryProductsForInsurer.length > 1) return categoryProductsForInsurer[0];
    return currentProduct ?? products[0];
  }, [categoryProductsForInsurer, requested, currentProduct, products]);
  const product = useProduct(selectedProduct?.id);

  // 事件處理：切換類別
  const handleCategoryChange = (newCat: string) => {
    setUserCategory(newCat);
    setNotice("");
    const list =
      newCat === "all" ? products : products.filter((p) => p.category === newCat);
    if (list.length > 0) {
      const firstInsurer = list[0].insurer || list[0].insurer_zh;
      setUserInsurer(firstInsurer);
      const companyProducts = list.filter(
        (p) => p.insurer === firstInsurer || p.insurer_zh === firstInsurer
      );
      if (companyProducts.length > 0) {
        setParams({ product: companyProducts[0].id });
      }
    }
  };

  // 事件處理：切換保險公司
  const handleInsurerChange = (newIns: string) => {
    setUserInsurer(newIns);
    setNotice("");
    const companyProducts = products.filter(
      (p) =>
        (selectedCategory === "all" || p.category === selectedCategory) &&
        (p.insurer === newIns || p.insurer_zh === newIns)
    );
    if (companyProducts.length > 0) {
      setParams({ product: companyProducts[0].id });
    }
  };

  // 事件處理：切換產品
  const handleProductChange = (newProductId: string) => {
    setParams({ product: newProductId });
    setNotice("");
  };

  // 搜尋過濾輔助
  const filteredBySearch = useMemo(() => {
    if (!search.trim()) return null;
    const q = search.toLowerCase().trim();
    return products.filter((p) =>
      `${p.product_name_zh} ${p.insurer_zh} ${p.product_name} ${p.insurer}`
        .toLowerCase()
        .includes(q)
    );
  }, [products, search]);

  const entries = useMemo(() => (product ? evidenceEntries(product) : []), [product]);
  const missingPolicy = product && pendingIdentity(product) && entries.length === 0;
  const resolved = resolveEvidenceFromEntries(entries, params);
  const topic = params.get("topic");
  const claim = params.get("claim");
  const pending = params.has("claim");
  const knownClaim = claim && product && (
    topic === "coverage" ? product.coverage.some(row => row.item === claim) :
    topic === "key_terms" ? product.key_terms.includes(claim) :
    topic === "exclusions" && product.exclusions.includes(claim)
  );
  const updatedBaggage = !pending && product && resolved.status === "changed"
    ? reviewedBaggageUpdate(product.id, entries, params) : undefined;
  const selected = pending ? undefined : params.has("entry") ? resolved.entry ?? updatedBaggage :
    entries.find((entry) => entry.review) ?? entries.find((entry) => sourceTarget(entry.url)?.local) ?? entries[0];
  const directEntry = (params.has("entry") || pending) && !!product;
  const directSelection = directEntry ? params.toString() : null;
  useEffect(() => {
    if (!directSelection || !window.matchMedia("(max-width: 767px)").matches) return;
    const frame = requestAnimationFrame(() => {
      const viewer = viewerRef.current;
      if (!viewer) return;
      // A tall, clipped panel can align flush with the viewport even with
      // scroll-margin set. Keep the product and clause above the fold, below the sticky nav.
      const inset = Number.parseFloat(getComputedStyle(viewer).scrollMarginTop) || 0;
      window.scrollTo({ top: window.scrollY + viewer.getBoundingClientRect().top - inset, behavior: "instant" });
      viewer.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [directSelection]);
  const target = selected ? sourceTarget(selected.url, selected.page) : null;
  const official = target?.local ? officialPdfSource(selected?.page ? `${target.url}#page=${selected.page}` : selected?.url ?? target.url) : null;
  const directHref = officialOnly && target?.local ? official?.url : sourceHref(selected?.url, selected?.page);
  const reviewSource = selected?.review?.source && sourceTarget(selected.review.source)?.local === false
    ? selected.review.source : undefined;
  const sameSource = (a?: string | null, b?: string | null) => !!a && !!b && a.split("#")[0] === b.split("#")[0];
  const displayTitle = product?.category === "medical" && product.product_name_zh.length > 40
    ? selected && selected.kind !== "source" ? selected.document : "自願醫保系列"
    : product?.product_name_zh;
  const repeated = selected?.quote
    ? new Set(entries.filter((e) => e.quote === selected.quote && e.kind === "coverage").map((e) => e.item)).size
    : 0;


  const copy = async () => {
    if (!product || !selected) return;
    try {
      await navigator.clipboard.writeText(
        new URL(evidenceHref(product.id, selected), location.origin).href
      );
      setNotice("已複製包含引用指紋嘅連結。");
    } catch {
      setNotice("未能複製，請從瀏覽器網址列複製連結。");
    }
  };

  return (
    <>
      <HarbourBanner scene="documents" compact>
        <Breadcrumbs items={[{ label: "首頁", to: "/" }, { label: "PDF 中心" }]} />
        <h1>核對保單原文</h1>
        <p>{officialOnly ? "揀一項條款，有鏡像嘅文件會自動打開指定頁，標示已核對嘅原文。未能載入時，可選擇相同版本嘅本機檔案。" : "揀一項保障或條款，對照文件同頁碼。有已核對摘錄嘅文件會跳到高亮位置。最新版本請向官方核對。"}</p>
        <button
          type="button"
          onClick={() => setReplayTour((n) => n + 1)}
          className="mt-3 inline-flex items-center gap-1.5 text-small font-bold text-jade hover:underline"
        >
          <HelpCircle size={15} /> 點樣用？睇 3 步教學
        </button>
      </HarbourBanner>
      <div className="site-container py-8">
      {!loading && products.length > 0 && (replayTour > 0 || (product && !directEntry)) &&
        <PdfCenterTour key={replayTour} force={replayTour > 0} />}

      {loading && <p role="status">正在載入文件目錄…</p>}
      {error && <p role="alert">{error}</p>}

      <div className="grid grid-cols-1 items-start gap-6 fold:grid-cols-[minmax(13rem,32%)_minmax(0,1fr)] lg:grid-cols-[minmax(18rem,340px)_minmax(0,1fr)]">
        <aside className="min-w-0 rounded-2xl border border-line bg-paper p-4 shadow-xs">
          {/* 搜尋輔助 */}
          <div className="mb-4">
            <label
              className="mb-1.5 flex items-center gap-2 text-xs font-bold text-ink-soft"
              htmlFor="document-search"
            >
              <Search size={14} />
              快速搜尋產品或公司
            </label>
            <input
              id="document-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="min-h-10 w-full rounded-lg border border-line bg-paper px-3 text-xs outline-none focus:border-jade"
              placeholder="例如：自願醫保、宏利、AXA"
            />
          </div>

          {/* 若處於搜尋狀態，展示搜尋結果 */}
          {filteredBySearch !== null ? (
            <div className="mb-4">
              <p className="text-xs font-bold text-ink-soft mb-2">
                搜尋結果 ({filteredBySearch.length})
              </p>
              <div className="max-h-48 overflow-y-auto space-y-1">
                {filteredBySearch.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setParams({ product: p.id });
                      setUserCategory(p.category);
                      setUserInsurer(p.insurer || p.insurer_zh);
                      setSearch("");
                      setNotice("");
                    }}
                    className="w-full text-left p-2 rounded text-xs hover:bg-paper-2 border border-transparent hover:border-line flex flex-col cursor-pointer"
                  >
                    <span className="font-bold text-ink">{p.product_name_zh}</span>
                    <span className="text-ink-faint">{p.insurer_zh} · {categoryName(categories, p.category)}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            /* 正常三級階梯式級聯聯動 */
            <div className="space-y-3.5 border-b border-line pb-4 mb-4" data-tour="picker">
              {/* 第 1 級：保險類別 */}
              <div>
                <label
                  htmlFor="document-category"
                  className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-ink"
                >
                  <Layers size={13} className="text-jade" />
                  第 1 步：選擇保險類別
                </label>
                <select
                  id="document-category"
                  value={selectedCategory}
                  onChange={(e) => handleCategoryChange(e.target.value)}
                  className="min-h-10 w-full rounded-lg border border-line bg-paper px-3 py-1.5 text-xs font-semibold text-ink"
                >
                  <option value="all">全部保險類別</option>
                  {availableCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {categoryName(categories, cat)}
                    </option>
                  ))}
                </select>
              </div>

              {/* 第 2 級：保險公司 */}
              <div>
                <label
                  htmlFor="document-insurer"
                  className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-ink"
                >
                  <span className="text-jade font-grotesk font-black text-xs">②</span>
                  第 2 步：選擇保險公司
                </label>
                <select
                  id="document-insurer"
                  value={selectedInsurer}
                  onChange={(e) => handleInsurerChange(e.target.value)}
                  className="min-h-10 w-full rounded-lg border border-line bg-paper px-3 py-1.5 text-xs font-semibold text-ink"
                >
                  {!selectedInsurer && <option value="" disabled>請選擇保險公司</option>}
                  {availableInsurers.map((ins) => (
                    <option key={ins.insurer} value={ins.insurer}>
                      {ins.insurer_zh} ({ins.insurer}) · {ins.count} 項記錄
                    </option>
                  ))}
                </select>
              </div>

              {/* 第 3 級：保險產品 */}
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-ink">
                  <span className="flex items-center gap-1.5">
                    <span className="text-jade font-grotesk font-black text-xs">③</span>
                    第 3 步：保險產品
                  </span>
                  {categoryProductsForInsurer.length === 1 && (
                    <span className="rounded bg-jade-wash px-1.5 py-0.5 text-[10px] font-bold text-jade flex items-center gap-1">
                      <Check size={10} /> 已自動選取
                    </span>
                  )}
                </div>

                {categoryProductsForInsurer.length > 1 ? (
                  <select
                    id="document-product"
                    value={product?.id ?? ""}
                    onChange={(e) => handleProductChange(e.target.value)}
                    className="min-h-10 w-full rounded-lg border border-line bg-paper px-3 py-1.5 text-xs font-bold text-jade"
                  >
                    {categoryProductsForInsurer.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.product_name_zh}
                      </option>
                    ))}
                  </select>
                ) : categoryProductsForInsurer.length === 1 ? (
                  <div className="rounded-lg border border-jade/30 bg-jade-wash/30 p-2.5 text-xs">
                    <p className="font-bold text-ink line-clamp-1">
                      {categoryProductsForInsurer[0].product_name_zh}
                    </p>
                    <p className="text-[11px] text-ink-faint mt-0.5">
                      本站喺呢個篩選範圍只收錄咗一項記錄。
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-ink-faint">{selectedInsurer ? "此組合暫無產品" : "請先選擇保險公司"}</p>
                )}
              </div>
            </div>
          )}

          <EntryList key={product?.id} entries={entries} selected={selected?.fingerprint}
            loading={loading} onChoose={(entry) => {
              if (!product) return;
              setParams(new URLSearchParams(evidenceHref(product.id, entry).split("?")[1]));
              setNotice("");
            }} />
        </aside>

        {/* 右側 PDF 閱讀器與摘錄詳情 */}
        <section ref={viewerRef} tabIndex={-1} aria-label="原文查閱" data-tour="viewer"
          className="min-w-0 scroll-mt-24 overflow-hidden rounded-2xl border border-line bg-paper">
          {product && (
            <div className="border-b border-line px-3 py-2 sm:px-4 sm:py-3">
              <Link
                to={`/product/${product.id}`}
                className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs font-bold text-jade hover:underline"
                title={product.product_name_zh}
              >
                <span className="min-w-0 break-words">{product.insurer_zh} · {displayTitle}</span>
                <span className="shrink-0 whitespace-nowrap">→ 前往產品詳情</span>
              </Link>
              {selected && (
                <>
                  {updatedBaggage && <p role="status" className="mt-1 text-xs font-semibold text-jade">
                    舊連結嘅摘要已補回郵輪計劃，原文仍為第 8 頁第 10 項。
                  </p>}
                  <h2 className="mt-1 break-words font-serif text-base font-bold leading-snug text-ink sm:text-lg">{selected.item}</h2>
                  {selected.limit && <p className="mt-0.5 text-sm leading-snug text-ink-soft">{selected.limit}</p>}
                </>
              )}
              {missingPolicy && (
                <p role="note" className="mt-3 rounded-lg bg-amber/10 p-3 text-sm text-ink" data-unconfirmed-policy>
                  產品身份待核，未能配對香港保單，暫無原文可供標示。呢個狀態唔代表產品已停售。
                </p>
              )}
              {pending && !missingPolicy && (
                <div className="mt-3 rounded-lg border border-line p-3" data-pending-evidence>
                  {knownClaim && <h2 className="font-bold text-ink">{claim}</h2>}
                  <p className="mt-1 text-sm text-ink-soft">呢項原文位置仍待核對。可以從產品來源清單開文件，再查相應條款。</p>
                </div>
              )}
              {repeated > 1 && (
                <p role="note" className="mt-3 rounded-lg bg-amber/10 p-3 text-xs text-ink">
                  {repeated} 項保障有相同文字，可能來自不同級別或文件。請對照計劃名稱同版本。
                </p>
              )}
              {selected?.review && (
                <details className="mt-1 text-xs">
                  <summary className="cursor-pointer py-1.5 font-semibold text-ink-soft hover:text-ink">
                    查看已核對摘錄
                  </summary>
                  <p className="mb-2 text-ink-soft">{selected.review.scope} · {selected.review.checked_at}</p>
                  <blockquote className="max-h-40 overflow-auto border-l-2 border-jade pl-3 py-1 text-ink leading-relaxed bg-paper-2/50 rounded-r">
                    {reviewedFragments(selected.quote, selected.review).map(fragment => reviewedQuoteDisplay(fragment, selected.url, selected.page, selected.quote)).join(selected.review.premium_cells ? " " : " … ")}
                  </blockquote>
                </details>
              )}
              <div className="mt-1 flex flex-wrap gap-1.5 [&>*]:max-sm:px-2">
                {target && directHref && (
                  <a
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs font-bold text-ink hover:bg-paper-2"
                    href={directHref ?? undefined}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <span>{target.local ? (officialOnly ? (official?.historical ? "官方歷史原檔" : official?.sourcePageOnly ? "官方來源頁" : "官方原檔") : "鏡像原檔") : "來源網站"}</span>
                    <ExternalLink size={12} />
                  </a>
                )}
                {reviewSource && (!officialOnly || (!archiveLandingPage(reviewSource) && !sameSource(reviewSource, directHref))) && (
                  <a className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs font-bold"
                    href={reviewSource} target="_blank" rel="noopener noreferrer">
                    核對來源 <ExternalLink size={12} />
                  </a>
                )}
                {selected && (
                  <button
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs font-bold text-ink hover:bg-paper-2 cursor-pointer"
                    onClick={copy}
                  >
                    <Copy size={12} />
                    <span>複製條款連結</span>
                  </button>
                )}
              </div>
              {notice && <p role="status" className="text-xs text-jade mt-2">{notice}</p>}
            </div>
          )}

          {requested && !product && !loading && !error && (
            <p role="alert" className="p-6 text-sm text-red">
              搵唔到連結指定嘅產品。請重新選擇，本站不會自動打開另一款產品代替。
            </p>
          )}
          {product && !missingPolicy && params.has("entry") && !pending && !selected && (
            <p role="alert" className="p-6 text-sm text-ink-soft">
              {resolved.status === "changed"
                ? "引用內容已經改變。為免連錯條款，請從左方重新選擇。"
                : "此引用不存在，請重新選擇。"}
            </p>
          )}
          {target?.local ? (
            <div className="flex h-[75dvh] min-h-[440px] flex-col">
              <PdfEvidenceViewer url={target.url} page={target.page} quote={selected?.quote}
                highlightVerified={!!selected?.review} highlightSegments={selected?.review?.premium_cells ?? selected?.review?.highlight_segments}
                coverageHeading={selected?.kind === "coverage" ? { label: selected.item, reviewedText: selected.review?.coverage_heading }
                  : selected?.review?.premium_age ? { label: "", premiumAge: selected.review.premium_age } : undefined}
                scanRegions={selected?.review?.scan_regions} selectionKey={selected?.fingerprint}
                officialOnly={officialOnly} officialUrl={official?.url ?? reviewSource} sourcePageOnly={official?.sourcePageOnly ?? true}
                showOfficialLink={!(directHref || reviewSource)} />
            </div>
          ) : (
            selected && (
              <div className="flex min-h-72 flex-col items-center justify-center gap-3 p-6 text-center text-ink-soft">
                <FileText size={32} />
                {selected.kind !== "source" && (
                  <p className="max-w-full break-words text-sm font-bold text-ink">{selected.document}</p>
                )}
                {selected.page && sourceHref(selected.url, selected.page)?.endsWith(`#page=${selected.page}`) ? (
                  <>
                    <p className="font-bold text-ink">外部 PDF · 第 {selected.page} 頁</p>
                    <ExternalPageCue key={selected.fingerprint} entry={selected} />
                    <p className="text-sm">未有站內副本，未能自動高亮。請開啟「來源網站」，如未自動跳頁，請直接前往第 {selected.page} 頁。</p>
                  </>
                ) : (
                  <>
                    <ExternalPageCue key={selected.fingerprint} entry={selected} availability={product?.record_status} />
                    <p className="text-sm">此項引用外部資料，未有站內 PDF。請打開「來源網站」核對。</p>
                  </>
                )}
              </div>
            )
          )}
        </section>
      </div>
      </div>
    </>
  );
}


// A public plan can have thousands of rows. Keep the list searchable and
// only repaint the two changing buttons when a different PDF is opened.
function EntryList({ entries, selected, loading, onChoose }: {
  entries: EvidenceEntry[];
  selected?: string;
  loading: boolean;
  onChoose: (entry: EvidenceEntry) => void;
}) {
  const [filter, setFilter] = useState("");
  const [showAll, setShowAll] = useState(false);
  const query = filter.trim().toLowerCase();
  const visible = useMemo(() => query ? entries.filter(entry =>
    [entry.item, entry.limit, entry.document].some(v => v.toLowerCase().includes(query))
  ) : entries, [entries, query]);
  // A full VHIS series can have several thousand excerpts. Keep direct links
  // selected, and search the whole set even before expanding the list.
  const compact = !showAll && visible.length > 500;
  const displayed = compact ? visible.slice(0, 80) : visible;
  if (compact && selected && !displayed.some(row => row.fingerprint === selected)) {
    const active = visible.find(row => row.fingerprint === selected);
    if (active) displayed.unshift(active);
  }
  return (
    <>
      <div className="mb-2 flex items-center justify-between text-xs font-bold text-ink-soft">
        <span aria-live="polite">條款及保障引用 ({query ? visible.length + " / " : ""}{entries.length})</span>
        <span className="text-ink-faint">選擇查閱來源</span>
      </div>
      {entries.length > 30 && (
        <input type="search" aria-label="搜尋此產品的原文" value={filter}
          placeholder="項目、計劃或認可編號" onChange={event => { setFilter(event.target.value); setShowAll(false); }}
          className="mb-2 min-h-11 w-full rounded-lg border border-line bg-paper px-3 text-sm" />
      )}
      <form data-tour="entries" data-lenis-prevent
        className="max-h-72 space-y-1.5 overflow-y-auto pr-1 lg:max-h-[28rem]"
        onSubmit={event => {
          event.preventDefault();
          const button = (event.nativeEvent as SubmitEvent).submitter;
          if (!(button instanceof HTMLButtonElement)) return;
          const entry = entries.find(row => row.fingerprint === button.value);
          if (entry) onChoose(entry);
        }}>
        {displayed.map(entry => (
          <EntryButton key={entry.fingerprint} entry={entry} current={selected === entry.fingerprint} />
        ))}
        {compact && <button type="button" onClick={() => setShowAll(true)}
          className="min-h-11 w-full rounded-lg border border-line text-sm font-bold text-jade hover:bg-jade-wash">
          顯示其餘 {visible.length - displayed.length} 項原文
        </button>}
        {!loading && !visible.length && (
          <p className="p-3 text-xs text-ink-faint">
            {query ? "搵唔到相符項目，試下其他字眼。" : "未有可安全開啟嘅來源，唔會代填文件。"}
          </p>
        )}
      </form>
    </>
  );
}

const EntryButton = memo(function EntryButton({entry, current}: {entry: EvidenceEntry; current: boolean}) {
  const groupLabels = { coverage: "保障項目", citation: "條款引用", source: "其他來源" };
  return (
    <button type="submit" value={entry.fingerprint}
      aria-current={current ? "true" : undefined}
      className={`w-full rounded-xl border p-2.5 text-left text-xs transition-all cursor-pointer ${
        current
          ? "border-jade bg-jade/10 shadow-xs"
          : "border-line/60 bg-paper hover:border-line-strong hover:bg-paper-2"
      }`}
    >
      <div className="flex items-center justify-between gap-1 mb-1">
        <span className="font-bold text-[10px] uppercase text-jade">
          {groupLabels[entry.kind]}
        </span>
        <span className="font-grotesk text-[10px] text-ink-faint">
          {entry.page ? `PDF P.${entry.page}` : "頁碼未標註"}
        </span>
      </div>
      <span className="block font-medium text-ink line-clamp-2 leading-relaxed">
        {entry.item}
      </span>
      {entry.review && <span className="mt-1 block text-jade">已核對摘錄</span>}
    </button>
  );
});
