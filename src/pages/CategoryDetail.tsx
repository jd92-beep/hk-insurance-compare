import { rankCategoryMatches } from "@/lib/category-ranking";
import { HOME_SCENARIOS, parseHomeScenario, rankHomeProducts } from '@/lib/homeRanking';
import { HomeRankingSummary } from '@/components/HomeRanking';
import { pendingIdentity } from '@/lib/product-card-data';
import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { ArrowRight, Search } from 'lucide-react';
import { TravelShortlist } from '@/components/TravelShortlist';
import Breadcrumbs from '@/components/Breadcrumbs';
import HarbourBanner from '@/components/HarbourBanner';
import { emptyPriorities, meetsTravelRequirements, readPriorities, regionLabels, rememberPriorities, travelTopics, tripLabels, writePriorities } from '@/lib/travel-priorities';
import EmptyState from '@/components/EmptyState';
import ProductCard from '@/components/ProductCard';
import PriceSortedCards from '@/components/category/PriceSortedCards';
import { flattenProductsForPriceSort, sortFlatProductsByPrice } from '@/lib/price-sorting';
import FilterBar, { type SortKey, type ViewMode, type TravelTripType, type TravelRegion } from '@/components/category/FilterBar';
import ProductTable from '@/components/category/ProductTable';
import { categoryCopy } from '@/components/category/copy';
import { CATEGORY_META } from '@/lib/categories';
import { filterCatalogue } from '@/lib/catalogue-search';
import {
  filterAndRankProductsByFeatures,
  getCategoryFeatureTags,
  getCategoryPersonaPresets,
  type FeatureMatchMode,
  type PersonaPreset,
} from '@/lib/feature-filters';
import { useInsuranceData, useProducts } from '@/providers/InsuranceDataProvider';
import { usePolicyCalendar } from '@/hooks/use-policy-calendar';

/** Reset transient catalogue filters when moving to a different category or insurer. */
export default function CategoryDetail() {
  const { categoryId = '' } = useParams();
  const [params] = useSearchParams();
  const insurer = params.get('insurer') ?? '';
  const tripParam = params.get('trip') ?? '';
  const sortParam = params.get('sort') ?? '';
  const initialTrip: TravelTripType = tripParam === 'single' || tripParam === 'annual' ? tripParam : 'all';
  const initialSort: SortKey =
    sortParam === 'price-asc' || sortParam === 'price_asc'
      ? 'price-asc'
      : sortParam === 'price-desc' || sortParam === 'price_desc'
        ? 'price-desc'
        : sortParam === 'insurer-az' || sortParam === 'fit-score'
          ? sortParam
          : 'default';

  return (
    <Catalogue
      key={`${categoryId}:${insurer}`}
      categoryId={categoryId}
      initialInsurer={insurer}
      initialTrip={initialTrip}
      initialSort={initialSort}
    />
  );
}
const UniversalComparisonChart = lazy(() => import('@/components/category/UniversalComparisonChart'));

function Catalogue({
  categoryId,
  initialInsurer,
  initialTrip = 'all',
  initialSort = 'default',
}: {
  categoryId: string;
  initialInsurer: string;
  initialTrip?: TravelTripType;
  initialSort?: SortKey;
}) {
  const { loading, error, retry, generatedAt } = useInsuranceData();
  const products = useProducts(categoryId);
  const today = usePolicyCalendar();
  const [params, setParams] = useSearchParams();
  const priorities = useMemo(() => categoryId === 'travel' ? readPriorities(params) : emptyPriorities, [categoryId, params]);
  useEffect(() => {
    if (categoryId === 'travel') rememberPriorities(priorities);
  }, [categoryId, priorities]);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedInsurers, setSelectedInsurers] = useState<string[]>(initialInsurer ? [initialInsurer] : []);
  const [onlyPremium, setOnlyPremium] = useState(false);
  const [onlyPromo, setOnlyPromo] = useState(false);
  const [includeHistorical, setIncludeHistorical] = useState(false);
  const trip = initialTrip;
  const homeScenario = categoryId === 'home' ? parseHomeScenario(params.get('scenario')) : null;
  const sort = homeScenario ? 'default' : initialSort;
  const regionParam = params.get('region');
  const region: TravelRegion = regionParam === 'asia' || regionParam === 'worldwide' || regionParam === 'gba' ? regionParam : 'all';
  function setCatalogueParam(key: 'trip' | 'sort' | 'region' | 'scenario', value: string) {
    const next = new URLSearchParams(params);
    if (value === 'all' || value === 'default') next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true, preventScrollReset: true });
  }
  const [view, setView] = useState<ViewMode>('cards');
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>([]);
  const [matchMode, setMatchMode] = useState<FeatureMatchMode>('smart');
  const [featureQuery, setFeatureQuery] = useState('');
  const copy = categoryCopy(categoryId);
  const isTravel = categoryId === 'travel';
  const color = CATEGORY_META[categoryId]?.color ?? 'var(--jade)';
  const tags = getCategoryFeatureTags(categoryId);
  const visibleTags = tags.filter(tag => `${tag.label} ${tag.keywords.join(' ')}`.toLowerCase().includes(featureQuery.trim().toLowerCase()));
  const validTagIds = new Set(tags.map(tag => tag.id));
  const personaPresets = useMemo(() => getCategoryPersonaPresets(categoryId), [categoryId]);
  const insurerOptions = useMemo(() => [...new Map(products.map(p => [p.insurer, p.insurer_zh])).entries()].map(([name, name_zh]) => ({ name, name_zh })).sort((a,b) => a.name.localeCompare(b.name)), [products]);
  const applyPersonaPreset = (preset: PersonaPreset) => {
    const ids = [...new Set([...preset.tagIds, ...preset.featureIds])].filter(id => validTagIds.has(id));
    setSelectedFeatures(ids);
    setCatalogueParam("sort", "fit-score");
  };
  const filtered = useMemo(() => {
    const candidates = filterCatalogue(includeHistorical ? products : products.filter(p => !pendingIdentity(p)), { query, insurers: selectedInsurers, onlyPremium, onlyPromo: isTravel && onlyPromo, includeHistorical, trip: isTravel ? trip : 'all', region: isTravel ? region : 'all', now: new Date(`${today}T12:00:00+08:00`) });
    return filterAndRankProductsByFeatures(priorities.required.length ? candidates.filter(p => meetsTravelRequirements(p, priorities)) : candidates, selectedFeatures, categoryId, matchMode);
  }, [products, query, selectedInsurers, onlyPremium, onlyPromo, includeHistorical, trip, region, today, isTravel, selectedFeatures, categoryId, matchMode, priorities]);
  const ranked = filtered.results;
  const homeResults = useMemo(() => homeScenario ? rankHomeProducts(ranked.map(r => r.product), homeScenario) : [], [ranked, homeScenario]);
  const homeRanks = useMemo(() => new Map(homeResults.map(row => [row.product.id, row])), [homeResults]);
  const matches = useMemo(() => new Map(ranked.map(r => [r.product.id, r.match])), [ranked]);
  const matchRanking = !homeScenario && sort === 'fit-score';
  const matchRanks = useMemo(() => {
    const rankedRows = matchRanking
      ? rankCategoryMatches(ranked.map(r => r.product), categoryId, selectedFeatures) : [];
    return new Map(rankedRows.map(row => [row.product.id, row]));
  }, [matchRanking, ranked, categoryId, selectedFeatures]);
  const shown = useMemo(() => {
    if (matchRanking) return [...matchRanks.values()].map(row => row.product);
    if (homeScenario) return homeResults.map(row => row.product);
    const rows = ranked.map(r => r.product);
    if (sort === 'insurer-az') rows.sort((a,b) => a.insurer.localeCompare(b.insurer) || a.id.localeCompare(b.id));
    return rows;
  }, [ranked, sort, homeScenario, homeResults, matchRanking, matchRanks]);
  const isPriceSort = sort === 'price-asc' || sort === 'price-desc';
  const needsPriceBasis = isTravel && isPriceSort && trip === 'all';
  const priceSortedItems = useMemo(() => {
    if (!isPriceSort || needsPriceBasis) return [];
    const flat = flattenProductsForPriceSort(shown, {
      categoryId,
      trip: isTravel ? trip : undefined,
    });
    return sortFlatProductsByPrice(flat, sort === 'price-asc' ? 'asc' : 'desc');
  }, [shown, isPriceSort, needsPriceBasis, sort, categoryId, isTravel, trip]);
  const active = Boolean(homeScenario || priorities.selected.length || query || selectedInsurers.length || onlyPremium || onlyPromo || includeHistorical || trip !== 'all' || region !== 'all' || selectedFeatures.length || sort !== 'default');
  const reset = () => {
    setQuery(''); setSelectedInsurers([]); setOnlyPremium(false); setOnlyPromo(false); setIncludeHistorical(false);
    setSelectedFeatures([]); setFeatureQuery(''); setMatchMode('smart');
    setParams(new URLSearchParams(), { replace: true });
  };
  const editParams = writePriorities(new URLSearchParams(), priorities);
  if (trip !== 'all') editParams.set('trip', trip);
  if (region !== 'all') editParams.set('region', region);
  if (sort === 'price-asc') editParams.set('sort', sort);
  const tripSummary = [trip !== 'all' && tripLabels[trip], region !== 'all' && regionLabels[region],
    sort === 'price-asc' && !needsPriceBasis && '按例子金額由低至高（條件或有不同）'].filter(Boolean).join(' · ');
  if (!copy) return <div className="site-container py-16"><EmptyState title="搵唔到呢個保險類別" description="請返回首頁揀選類別。" /><Link className="btn-outline mt-5" to="/">返回首頁</Link></div>;
  return <div className="pb-16" data-catalogue-layout="plain-first" data-catalogue-total={shown.length}>
    <HarbourBanner scene="category" category={categoryId} compact>
      <Breadcrumbs items={[{ label: '首頁', to: '/' }, { label: '保險類別', to: '/categories' }, { label: copy.h1 }]} />
      <h1>{copy.h1}</h1>
      {categoryId !== 'home' && priorities.selected.length === 0 && <p>{copy.sub}</p>}
    </HarbourBanner>
    <div className="site-container pb-5">
      {priorities.selected.length > 0 && !loading && !error && <TravelShortlist products={shown} priorities={priorities} />}
      {/* HowWeRankCard, 點揀指南, MEDICAL_PATH_CHIPS (醫療路徑) removed from visible layout per user instructions */}
      {isTravel && priorities.selected.length > 0 && <section aria-label="旅保搜尋條件" className="mt-5 flex flex-wrap items-center gap-3 border-b border-line pb-5">
        {tripSummary && <p className="basis-full font-bold text-ink">{tripSummary}</p>}
        {travelTopics.filter(t => priorities.selected.includes(t.id)).map(t => <span className="border-l-2 border-jade pl-2 text-sm font-semibold" key={t.id}>{t.label}{priorities.required.includes(t.id) && " · 一定要有"}</span>)}
        {!loading && !error && shown.length > 0 && <a className="btn-primary" href="#catalogue-results">睇 {shown.length} 款旅保產品</a>}
        <Link className="btn-ghost" to={{ pathname: '/travel/start', search: editParams.toString() }}>更改關心項目</Link>
        {priorities.required.length > 0 && <p className="basis-full text-sm text-ink-soft">只會剔走有原文證實整項不保嘅產品。摘要未列明或因級別而異嘅產品會保留，方便你核對。</p>}
      </section>}
      <div className="mt-5 flex flex-wrap items-end gap-x-6 gap-y-2">
        <div className="min-w-0 max-w-2xl flex-[1_1_24rem]">
          <label htmlFor="catalogue-search" className="block font-bold text-ink">搵保險公司或產品名稱</label>
          <div className="relative mt-2">
            <Search size={20} aria-hidden="true" className="absolute left-4 top-3.5 text-ink-soft" />
            <input id="catalogue-search" type="search" value={query} onChange={e => setQuery(e.target.value)} maxLength={120}
              placeholder="例如：安盛、AXA、產品名稱"
              className="h-12 w-full rounded-xl border border-line-strong bg-paper pl-12 pr-4 text-base text-ink placeholder:text-ink-faint focus:border-jade" />
          </div>
        </div>
        {isTravel && priorities.selected.length === 0 && (
          <Link className="inline-flex min-h-12 items-center gap-2 font-bold text-jade underline-offset-4 hover:underline"
            to={{ pathname: '/travel/start', search: editParams.toString() }}>
            按我關心嘅保障揀旅保 <ArrowRight size={17} aria-hidden="true" />
          </Link>
        )}
      </div>
    </div>
    {(categoryId === 'home' || personaPresets.length > 0) && (
      <section className="site-container pb-5" aria-label="摘要檢索情境快捷鍵">
        <div className="border-t border-line pt-4">
          <p className="text-sm text-ink-soft"><strong className="mr-3 text-ink">情景快捷</strong></p>
          <div className={categoryId === 'home' ? "mt-2 grid grid-cols-3 gap-2 sm:flex sm:flex-wrap" : "mt-2 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap"}>
            {categoryId === 'home' ? HOME_SCENARIOS.map(({ id, label, description }) => (
              <button key={id} type="button" title={description} aria-pressed={homeScenario === id}
                onClick={() => setCatalogueParam('scenario', homeScenario === id ? 'default' : id)}
                className="min-h-11 rounded-lg bg-jade-wash px-1 text-sm font-bold text-jade transition-colors hover:bg-jade hover:text-paper aria-pressed:bg-ink aria-pressed:text-paper sm:px-3">
                <span className="hidden sm:inline" aria-hidden="true">{{ tenant: "🏢", owner: "🏡", landlord: "🔑", pet: "🐾", helper: "👥", leaks: "💧" }[id]} </span>{label}
              </button>
            )) : personaPresets.map(preset => (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPersonaPreset(preset)}
                title={preset.description}
                className="min-h-11 rounded-lg bg-jade-wash px-2 py-1 text-sm font-bold leading-snug text-jade transition-colors hover:bg-jade hover:text-paper sm:px-4"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      </section>
    )}
    <div id="category-filter-controls">
      <FilterBar
        insurers={insurerOptions}
        selectedInsurers={selectedInsurers}
        onToggleInsurer={name => setSelectedInsurers(current => current.includes(name) ? current.filter(n => n !== name) : [...current, name])}
        onClearInsurers={() => setSelectedInsurers([])}
        onlyPremium={onlyPremium}
        onTogglePremium={() => setOnlyPremium(v => !v)}
        onlyPromo={onlyPromo}
        onTogglePromo={() => setOnlyPromo(v => !v)}
        includeHistorical={includeHistorical}
        onToggleHistorical={() => setIncludeHistorical(v => !v)}
        sort={sort}
        onSortChange={value => setCatalogueParam('sort', value)}
        view={view}
        onViewChange={setView}
        showViewToggle={!isPriceSort || needsPriceBasis}
        shown={shown.length}
        total={products.length}
        onReset={reset}
        hasActiveFilters={active}
        isTravel={isTravel}
        travelTripType={trip}
        onTravelTripTypeChange={value => setCatalogueParam('trip', value)}
        travelRegion={region}
        onTravelRegionChange={value => setCatalogueParam('region', value)}
        activeFeatureCount={selectedFeatures.length}
        homeScenario={!!homeScenario}
        featurePanel={tags.length > 0 && (
          <div>
            <p className="text-sm text-ink-soft">再按保障項目篩選（共 {tags.length} 項） · 只檢索摘要，限制以原文為準。</p>
            <label className="mt-4 block text-sm font-semibold text-ink">搵保障項目
              <input value={featureQuery} onChange={e => setFeatureQuery(e.target.value)} type="search" maxLength={80}
                className="mt-2 block min-h-11 w-full rounded-lg border border-line-strong bg-paper px-3 text-base" placeholder="輸入保障關鍵字" />
            </label>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {visibleTags.map(tag => (
                <label key={tag.id} className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border border-line px-3 py-2 text-sm leading-relaxed text-ink">
                  <input type="checkbox" checked={selectedFeatures.includes(tag.id)}
                    onChange={() => setSelectedFeatures(current => current.includes(tag.id) ? current.filter(id => id !== tag.id) : [...current, tag.id])}
                    className="mt-1 h-5 w-5 shrink-0 accent-[var(--jade)]" />
                  {tag.label}
                </label>
              ))}
            </div>
            {visibleTags.length === 0 && <p role="status" className="text-sm text-ink-soft">搵唔到相關保障項目，試吓其他關鍵字。</p>}
            <fieldset className="mt-4 flex flex-wrap gap-4 text-base text-ink">
              <legend className="mb-2 font-bold">點樣篩選？</legend>
              {([{ id: 'smart', label: '部分符合' }, { id: 'strict', label: '全部所選都有對應摘要' }] as const).map(mode => (
                <label key={mode.id} className="flex min-h-11 items-center gap-2">
                  <input type="radio" name="feature-mode" value={mode.id} checked={matchMode === mode.id}
                    onChange={() => setMatchMode(mode.id)} className="h-5 w-5" />
                  {mode.label}
                </label>
              ))}
            </fieldset>
            {selectedFeatures.length > 0 && <button type="button" onClick={() => setSelectedFeatures([])}
              className="mt-3 min-h-11 rounded-lg border border-line-strong px-4 text-base font-semibold text-ink">清除保障項目</button>}
          </div>
        )}
      />
    </div>
    {homeScenario && !loading && !error && <div className="site-container mt-4">
      <HomeRankingSummary scenario={homeScenario} results={homeResults} />
    </div>}
    {matchRanking && !loading && !error && shown.length > 0 && (
      <p className="site-container mt-4 text-sm leading-relaxed text-ink-soft" role="status">
        <strong className="text-ink">摘要配對排名</strong> · 按{selectedFeatures.length ? "已選" : "全類別"} {selectedFeatures.length || tags.length} 個項目計算，每項只計一次，同分並列。撳名次睇明細。未命中唔等於不保，名次唔代表賠償高低。
      </p>
    )}
    {filtered.fallbackTriggered && !loading && !error && <p role="status" className="site-container mt-3 text-sm text-ink">
      {ranked.some(row => row.match.matchedCount) ? "冇產品符合全部條件，以下只符合部分保障摘要。" : "冇摘要符合所選保障，以下保留其他搜尋結果供核對。"}
    </p>}
    <section id="catalogue-results" tabIndex={-1} className="site-container scroll-mt-24 py-6" aria-label="產品搜尋結果" aria-busy={loading}>
      {needsPriceBasis && !loading && !error && shown.length > 0 && (
        <fieldset className="mb-6 rounded-xl border border-line bg-paper p-4">
          <legend className="px-2 font-bold text-ink">想比較邊種旅程嘅保費？</legend>
          <p className="mb-3 text-sm text-ink-soft">揀旅程類型之後，可按計價單位排列例子金額；例子條件可能不同，不能直接比較保費。</p>
          <div className="flex flex-wrap gap-3">
            {(['single', 'annual'] as const).map(value => (
              <button key={value} type="button" className="btn-ghost" onClick={() => setCatalogueParam('trip', value)}>{tripLabels[value]}</button>
            ))}
          </div>
        </fieldset>
      )}
      {loading ? (
        <p role="status" className="py-12 text-base text-ink">載入資料中…</p>
      ) : error ? (
        <EmptyState title="暫時載入唔到資料" description="請重試。" onReset={retry} resetLabel="重新載入" />
      ) : shown.length === 0 ? (
        <EmptyState title="搵唔到符合條件嘅產品" description="試吓減少條件。" onReset={reset} />
      ) : isPriceSort && !needsPriceBasis ? (
        <PriceSortedCards items={priceSortedItems} priorities={priorities} />
      ) : view === 'cards' ? (
        <div className="grid grid-cols-1 items-stretch gap-6 fold:grid-cols-2 lg:grid-cols-3">
          {shown.map(product => <ProductCard key={product.id} product={product} homeRank={homeRanks.get(product.id)} matchRank={matchRanks.get(product.id)} priorities={priorities} match={matches.get(product.id)} />)}
        </div>
      ) : (
        <ProductTable key={homeScenario ?? sort} homeRanks={homeRanks} matchRanks={matchRanks} priorities={priorities} products={shown} color={color} coverageKeywords={copy.coverageKeywords} productMatchMap={matches} />
      )}
    </section>
    <section className="site-container py-4">
      <details className="rounded-xl border border-line bg-paper px-5 py-3" onToggle={event => setShowAdvanced(event.currentTarget.open)}>
        <summary className="min-h-11 cursor-pointer py-2 text-base font-bold text-ink">進階：按相同計算單位對照金額</summary>
        <p className="pt-2 text-base text-ink-soft">金額對照僅供核對，唔作排名。</p>
        {showAdvanced && <Suspense fallback={<p role="status" className="py-6">載入數值對照…</p>}><UniversalComparisonChart products={shown} /></Suspense>}
      </details>
    </section>
    <section className="site-container pt-6" aria-labelledby="questions-title">
      <h2 id="questions-title" className="font-serif text-2xl font-bold text-ink">報價前，問清楚三件事</h2>
      <div className="mt-5 grid gap-5 fold-wide:grid-cols-3">
        {copy.highlights.map(hint => (
          <article key={hint.title} className="border-l-2 border-amber pl-4">
            <h3 className="text-lg font-bold text-ink">{hint.title}</h3>
            <p className="mt-2 leading-relaxed text-ink-soft">{hint.body}</p>
          </article>
        ))}
      </div>
      <div className="mt-8 space-y-3">{copy.faq.map(faq => <details key={faq.q} className="rounded-xl border border-line bg-paper px-5 py-3"><summary className="min-h-11 cursor-pointer py-2 text-lg font-semibold text-ink">{faq.q}</summary><p className="pb-3 pt-2 text-base leading-relaxed text-ink-soft">{faq.a}</p></details>)}</div>
    </section>
    {/* 頁面底部快照日期與資料備註（依用戶指示移至頁底） */}
    <footer className="site-container mt-12 pb-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-paper-2/70 px-5 py-3.5 text-sm text-ink-soft">
        <span>目錄整理日期：<strong className="font-grotesk font-bold text-ink">{generatedAt}</strong>（唔係保單生效日；個別來源、版本及核對日期見產品頁）</span>
        <Link to="/data-quality" className="font-semibold text-jade underline">查看覆核狀態與方法</Link>
      </div>
    </footer>
  </div>;
}
