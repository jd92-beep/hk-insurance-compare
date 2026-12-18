import { useId, useState, type ReactNode } from "react";
import { Check, ChevronDown, Filter, ListOrdered, LayoutGrid, RotateCcw, Table2 } from "lucide-react";
import { cn } from "@/lib/utils";

export type SortKey = "default" | "fit-score" | "insurer-az" | "price-asc" | "price-desc";
export type ViewMode = "table" | "cards";
export type TravelTripType = "all" | "single" | "annual";
export type TravelRegion = "all" | "asia" | "worldwide" | "gba";
export interface InsurerOption { name: string; name_zh: string; }

type Section = "basic" | "insurers" | "features";

export default function FilterBar({
  insurers, selectedInsurers, onToggleInsurer, onClearInsurers, onlyPremium, onTogglePremium,
  sort, onSortChange, view, onViewChange, showViewToggle, shown, total, onReset, hasActiveFilters,
  isTravel = false, travelTripType = "all", onTravelTripTypeChange, travelRegion = "all", onTravelRegionChange,
  onlyPromo = false, onTogglePromo, activeFeatureCount = 0, includeHistorical = false, onToggleHistorical,
  featurePanel, homeScenario,
}: {
  insurers: InsurerOption[]; selectedInsurers: string[]; onToggleInsurer: (name: string) => void; onClearInsurers: () => void;
  onlyPremium: boolean; onTogglePremium: () => void; sort: SortKey; onSortChange: (value: SortKey) => void;
  view: ViewMode; onViewChange: (value: ViewMode) => void; showViewToggle: boolean;
  shown: number; total: number; onReset: () => void; hasActiveFilters: boolean;
  isTravel?: boolean; travelTripType?: TravelTripType; onTravelTripTypeChange?: (value: TravelTripType) => void;
  travelRegion?: TravelRegion; onTravelRegionChange?: (value: TravelRegion) => void;
  onlyPromo?: boolean; onTogglePromo?: () => void; activeFeatureCount?: number;
  includeHistorical?: boolean; onToggleHistorical?: () => void;
  featurePanel?: ReactNode; homeScenario?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [section, setSection] = useState<Section>("basic");
  const basicCount = Number(onlyPremium) + Number(onlyPromo) + Number(includeHistorical)
    + Number(travelTripType !== "all") + Number(travelRegion !== "all");
  const groups = [
    ["basic", "基本條件", basicCount],
    ["insurers", "保險公司", selectedInsurers.length],
    ["features", "保障項目", activeFeatureCount],
  ] as const;
  const panelId = useId();
  const active = selectedInsurers.length + basicCount + activeFeatureCount;
  return <div className="border-y border-line bg-paper">
    <div className="site-container flex flex-wrap items-center justify-between gap-2 py-1.5">
      <p className="text-base text-ink" aria-live="polite" aria-atomic="true">
        顯示 <strong className="font-grotesk">{shown}</strong> / {total} 項資料
        {active > 0 && <span className="ml-2 text-sm text-ink-soft">已選 {active} 個條件</span>}
      </p>
      <div className="flex flex-wrap items-center gap-1 sm:gap-2">
        {!homeScenario && (
          <button type="button" aria-pressed={sort === "fit-score"} onClick={() => onSortChange(sort === "fit-score" ? "default" : "fit-score")}
            className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-line px-2 text-sm font-semibold text-ink hover:bg-paper-2 aria-pressed:bg-ink aria-pressed:text-paper sm:px-3">
            <ListOrdered size={16} aria-hidden="true" />項目排名
          </button>
        )}
        {showViewToggle && (
          <div className="flex rounded-xl border border-line p-0.5" role="group" aria-label="視圖切換">
            {([{ value: "table", label: "表格", Icon: Table2 }, { value: "cards", label: "卡片", Icon: LayoutGrid }] as const)
              .map(({ value, label, Icon }) => (
                <button key={value} type="button" aria-pressed={view === value} onClick={() => onViewChange(value)}
                  className={cn("inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-sm font-semibold sm:gap-2 sm:px-3",
                    view === value ? "bg-ink text-paper" : "text-ink-soft hover:bg-paper-2")}>
                  <Icon size={16} className="max-[360px]:hidden" aria-hidden="true" />{label}
                </button>
              ))}
          </div>
        )}
        <button type="button" aria-expanded={isOpen} aria-controls={panelId} onClick={() => setIsOpen(open => !open)}
          className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-line-strong px-2 text-sm font-semibold text-ink hover:bg-paper-2 sm:gap-2 sm:px-3">
          <Filter size={16} className="max-sm:hidden" aria-hidden="true" />
          {isOpen ? "收起篩選器" : "展開篩選器"}
          <ChevronDown size={16} className={cn("motion-safe:transition-transform", isOpen && "rotate-180")} aria-hidden="true" />
        </button>
        {hasActiveFilters && (
          <button type="button" onClick={onReset} aria-label="重設全部篩選條件"
            className="inline-flex min-h-10 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-red hover:bg-red-wash sm:gap-2 sm:px-3">
            <RotateCcw size={16} className="max-sm:hidden" aria-hidden="true" />重設
          </button>
        )}
      </div>
    </div>
    <div id={panelId} aria-hidden={!isOpen} inert={!isOpen} className="catalogue-reveal" data-open={isOpen}>
      <div className="min-h-0 overflow-hidden">
        <div className="site-container py-3">
          <div className="flex gap-1 border-b border-line" role="group" aria-label="篩選分組">
            {groups.map(([id, label, count]) => id === "features" && !featurePanel ? null : (
              <button key={id} type="button" onClick={() => setSection(id)} aria-pressed={section === id}
                className={cn("min-h-11 border-b-2 px-2 text-sm font-semibold sm:px-4", section === id ? "border-jade text-jade" : "border-transparent text-ink-soft hover:bg-paper-2")}>
                {label}{count > 0 && <span className="ml-1 tabular-nums">{count}</span>}
              </button>
            ))}
          </div>
          <div className="pt-4">
            {section === "features" ? featurePanel : section === "insurers" ? (
              <fieldset><legend className="mb-2 text-base font-bold text-ink">保險公司／品牌（可多選）</legend>
                <div className="flex flex-wrap gap-2"><FilterChip active={!selectedInsurers.length} onClick={onClearInsurers}>全部</FilterChip>{insurers.map((insurer) => <FilterChip key={insurer.name} active={selectedInsurers.includes(insurer.name)} onClick={() => onToggleInsurer(insurer.name)}>{insurer.name_zh || insurer.name}</FilterChip>)}</div>
              </fieldset>
            ) : <div className="grid gap-3">
              {isTravel && <div className="grid gap-5 fold:grid-cols-2">
                <fieldset><legend className="mb-2 text-base font-bold text-ink">單次定全年？</legend><div className="flex flex-wrap gap-2">
                  {([{ id: "all", label: "全部" }, { id: "single", label: "單次旅程" }, { id: "annual", label: "全年多次" }] as const).map(({ id, label }) => <FilterChip key={id} active={travelTripType === id} onClick={() => onTravelTripTypeChange?.(id)}>{label}</FilterChip>)}
                </div></fieldset>
                <fieldset><legend className="mb-2 text-base font-bold text-ink">保障地區</legend><div className="flex flex-wrap gap-2">
                  {([{ id: "all", label: "全部" }, { id: "asia", label: "亞洲" }, { id: "worldwide", label: "全球（核對限制）" }, { id: "gba", label: "大灣區" }] as const).map(({ id, label }) => <FilterChip key={id} active={travelRegion === id} onClick={() => onTravelRegionChange?.(id)}>{label}</FilterChip>)}
                </div><p className="mt-2 text-sm text-ink-soft">資料未註明地區者不會當作符合。</p></fieldset>
              </div>}
              <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-ink"><input type="checkbox" checked={onlyPremium} onChange={onTogglePremium} className="h-5 w-5 accent-[var(--jade)]" />有參考保費資料</label>
                {isTravel && <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-ink"><input type="checkbox" checked={onlyPromo} onChange={onTogglePromo} className="h-5 w-5 accent-[var(--jade)]" />有已記錄優惠</label>}
                <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-ink"><input type="checkbox" checked={includeHistorical} onChange={onToggleHistorical} className="h-5 w-5 accent-[var(--jade)]" />包括停售、歷史及身份待核資料</label>
                <label htmlFor="catalogue-sort" className="flex min-h-11 flex-wrap items-center gap-2 text-sm font-semibold text-ink">排列方式
                  <select id="catalogue-sort" disabled={homeScenario} value={sort} onChange={(event) => onSortChange(event.target.value as SortKey)} className="min-h-11 max-w-full rounded-lg border border-line-strong bg-paper px-3 text-sm text-ink">
                    <option value="default">{homeScenario ? "情境分數由高至低" : "預設（摘要命中）"}</option>
                    {!homeScenario && <>
                    <option value="price-asc">例子金額：由低至高 ↑</option>
                    <option value="price-desc">例子金額：由高至低 ↓</option>
                    <option value="fit-score">項目排名：摘要符合由多至少</option>
                    <option value="insurer-az">公司英文名 A–Z</option>
                    </>}
                  </select>
                </label>
              </div>
              {sort.startsWith("price-") && <p className="text-sm leading-relaxed text-ink-soft">只按站內例子金額排列，唔同年齡、保障額同級別唔可以直接比價。</p>}
            </div>}
          </div>
        </div>
      </div>
    </div>
  </div>;
}
function FilterChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return <button type="button" aria-pressed={active} onClick={onClick} className={cn("inline-flex min-h-10 items-center gap-2 rounded-xl border px-3 py-1.5 text-sm font-semibold transition-colors", active ? "border-ink bg-ink text-paper" : "border-line bg-paper text-ink-soft hover:border-line-strong hover:text-ink")}>{active && <Check size={14} aria-hidden="true" />}{children}</button>;
}
