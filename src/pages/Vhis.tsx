import HarbourBanner from "@/components/HarbourBanner";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { ExternalLink, Minus, Plus, RotateCcw, Search } from "lucide-react";
import Breadcrumbs from "@/components/Breadcrumbs";
import EmptyState from "@/components/EmptyState";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useVhisRegistry } from "@/hooks/use-vhis-registry";
import { useInsurers, useProducts } from "@/providers/InsuranceDataProvider";
import type { Insurer, Product } from "@/types/insurance";
import type { VhisFlexiProduct, VhisStandardPlan, VhisStatus } from "@/types/vhis";
import VhisSchemeFacts from "@/components/vhis/VhisSchemeFacts";
import { cn } from "@/lib/utils";
import {
  cellText,
  clampAge,
  DEFAULT_AGE,
  flexiAt,
  flexiProductAt,
  MAX_AGE,
  MIN_AGE,
  money,
  standardAt,
  type VhisPremiumData,
} from "@/lib/vhis-premium";

function cleanCompanyName(name: string): string {
  return (name || "")
    .replace(/保險|人壽|（香港）|（海外）|\(海外\)|\(香港\)|有限公司|股份有限公司|集團/g, "")
    .trim()
    .toLowerCase();
}

function findProductForVhis(
  plan: { cert_base?: string; cert_no?: string; company_zh: string; company_en: string },
  products: Product[],
  isFlexi = false
): string {
  const cert = isFlexi
    ? (plan.cert_base || "")
    : (plan.cert_base || (plan.cert_no ? plan.cert_no.split("-")[0] : ""));
  const medical = products.filter((p) => p.category === "medical");

  if (cert) {
    const p = medical.find(
      (m) =>
        m.product_name_zh?.includes(cert) ||
        (m.plan_tiers && m.plan_tiers.some((t) => t.includes(cert)))
    );
    if (p) return `/product/${p.id}`;
  }

  const cZh = cleanCompanyName(plan.company_zh);
  const matchedZh = medical.find((m) => {
    const mZh = cleanCompanyName(m.insurer_zh);
    return cZh && mZh && (cZh.includes(mZh) || mZh.includes(cZh));
  });
  if (matchedZh) return `/product/${matchedZh.id}`;

  const cEn = (plan.company_en || "").toLowerCase();
  const matchedEn = medical.find((m) => {
    const mEn = (m.insurer || "").toLowerCase();
    return cEn && mEn && (cEn.includes(mEn) || mEn.includes(cEn));
  });
  if (matchedEn) return `/product/${matchedEn.id}`;

  return `/category/medical?search=${encodeURIComponent(cZh || plan.company_zh)}`;
}

function getInsurerLink(
  companyZh: string,
  companyEn: string,
  insurers: Insurer[]
): string {
  const cZh = cleanCompanyName(companyZh);
  const found = insurers.find(
    (ins) =>
      ins.name_zh === companyZh ||
      ins.name.toLowerCase() === companyEn.toLowerCase() ||
      (cZh && cleanCompanyName(ins.name_zh).includes(cZh)) ||
      (cZh && cZh.includes(cleanCompanyName(ins.name_zh))) ||
      companyEn.toLowerCase().includes(ins.name.toLowerCase()) ||
      ins.name.toLowerCase().includes(companyEn.toLowerCase())
  );
  return found ? `/insurers/${encodeURIComponent(found.name)}` : `/insurers`;
}

type PlanTypeFilter = "all" | "standard" | "flexi";

const TYPE_OPTIONS: { key: PlanTypeFilter; label: string }[] = [
  { key: "all", label: "全部" },
  { key: "standard", label: "標準計劃" },
  { key: "flexi", label: "靈活計劃" },
];

/** 名單狀態排序：無限制備註先，續保專用次之，已終止註冊排尾 */
function statusRank(status: VhisStatus): number {
  if (status === "active") return 0;
  if (status === "renewal-only") return 1;
  return 2;
}

/** 非在售狀態 badge；active 唔顯示 */
function StatusBadge({ status }: { status: VhisStatus }) {
  if (status === "active") return null;
  if (status === "renewal-only") {
    return (
      <span className="chip bg-amber-wash font-bold text-amber">只供現有保單續保</span>
    );
  }
  return <span className="chip bg-paper-3 font-bold text-ink-faint">已終止註冊</span>;
}

/** 官方文件外連（條款及保障／標準保費表） */
function DocLinks({
  planDocUrl,
  premiumDocUrl,
  className,
}: {
  planDocUrl: string;
  premiumDocUrl: string;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex flex-wrap items-center gap-x-4 gap-y-1.5", className)}>
      {planDocUrl && (
        <a
          href={planDocUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 whitespace-nowrap text-small font-medium text-jade transition-colors hover:underline"
        >
          條款及保障
          <ExternalLink size={12} />
        </a>
      )}
      {premiumDocUrl && (
        <a
          href={premiumDocUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 whitespace-nowrap text-small font-medium text-jade transition-colors hover:underline"
        >
          標準保費表
          <ExternalLink size={12} />
        </a>
      )}
    </span>
  );
}

/** 官方保費（按歲數）：標準計劃 = 醫務衞生局標準保費一覽表；靈活計劃 = 各級別官方保費表 PDF 抽取 */
function useVhisPremiums(): VhisPremiumData | null {
  const [data, setData] = useState<VhisPremiumData | null>(null);
  useEffect(() => {
    let alive = true;
    fetch(`${import.meta.env.BASE_URL}data/vhis-premiums.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => alive && setData(j))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  return data;
}

function OfficialTableLink({ url, label = "睇官方保費表" }: { url: string; label?: string }) {
  if (!url) return <span className="text-small text-ink-faint">未有公開保費</span>;
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-dashed border-jade/50 px-2.5 py-1 text-[13px] font-bold text-jade transition-colors hover:bg-jade-wash"
    >
      {label} <ExternalLink size={11} />
    </a>
  );
}

/** 標準計劃：男／女年繳保費（喺所揀歲數） */
function StandardPremiumCell({ certBase, age, premiums, premiumDocUrl }: { certBase: string; age: number; premiums: VhisPremiumData | null; premiumDocUrl: string }) {
  const r = standardAt(premiums, certBase, age);
  if (!premiums) return <span className="text-small text-ink-faint">載入中…</span>;
  if (!r) return <OfficialTableLink url={premiumDocUrl} label={`${age}歲唔適用 · 睇保費表`} />;
  const rows: [string, string | null][] = [
    ["男", cellText(r.male)],
    ["女", cellText(r.female)],
  ];
  return (
    <div className="relative inline-block">
      {rows.map(([sex, v]) => (
        <p key={sex} className="flex items-baseline gap-2 whitespace-nowrap">
          <span className={cn("inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold text-white", sex === "男" ? "bg-sky" : "bg-red")}>{sex}</span>
          <span className="font-grotesk text-[16px] font-extrabold text-ink">{v ?? "—"}</span>
          <span className="text-[11px] font-bold text-ink-faint">/ 年</span>
        </p>
      ))}

      <p className="mt-1.5 text-[13px] text-ink-faint">
        {r.renewalOnly ? `${age}歲只限續保` : r.eligibilityUncertain ? `${age}歲新投保資格須按出生日期確認` : `${age}歲新投保`}
        {r.birthDateDependent ? "（保費視乎出生日期）" : r.renewalOnly && (Array.isArray(r.male) || Array.isArray(r.female)) ? "（視乎投保年齡）" : ""}
        <a href={premiums.standard[certBase]?.source_url ?? premiumDocUrl} target="_blank" rel="noreferrer" className="ml-1.5 font-bold text-jade hover:underline">
          官方表{premiums.standard[certBase]?.effective_date ? `（${premiums.standard[certBase].effective_date} 起）` : ""} ↗
        </a>
      </p>
    </div>
  );
}

/** 歲數輸入：− / ＋ 按鈕 + 數字欄 */
function AgeInput({ age, onChange }: { age: number; onChange: (n: number) => void }) {
  const [draft, setDraft] = useState(String(age));
  const [shownAge, setShownAge] = useState(age);
  if (shownAge !== age) {
    // keep the text box in sync when the age changes from the −/＋ buttons or reset
    setShownAge(age);
    setDraft(String(age));
  }
  const commit = (v: string) => onChange(clampAge(Number(v)));
  return (
    <div className="flex min-h-11 items-center gap-1 rounded-xl border border-line-strong bg-white pl-3 pr-1 text-ink">
      <label htmlFor="vhis-age" className="whitespace-nowrap text-small font-bold">
        投保歲數
      </label>
      <button type="button" onClick={() => onChange(clampAge(age - 1))} className="flex h-10 w-9 items-center justify-center rounded-lg hover:bg-paper-2" aria-label="減一歲">
        <Minus size={13} />
      </button>
      <input
        id="vhis-age"
        type="number"
        inputMode="numeric"
        min={MIN_AGE}
        max={MAX_AGE}
        value={draft}
        onChange={(e) => {
          setDraft(e.target.value);
          if (e.target.value !== "") commit(e.target.value);
        }}
        onBlur={() => commit(draft === "" ? String(DEFAULT_AGE) : draft)}
        className="w-11 rounded-md bg-white text-center font-grotesk text-[15px] font-extrabold text-ink outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
        aria-describedby="vhis-age-note"
      />
      <button type="button" onClick={() => onChange(clampAge(age + 1))} className="flex h-10 w-9 items-center justify-center rounded-lg hover:bg-paper-2" aria-label="加一歲">
        <Plus size={13} />
      </button>
      <span className="pr-1.5 text-small text-ink-soft">歲</span>
    </div>
  );
}

/** 自願醫保認可產品名單 `/vhis`（vhis.gov.hk 官方公開數據） */
export default function Vhis() {
  const { data, loading, error } = useVhisRegistry();
  const insurers = useInsurers();
  const products = useProducts();

  const [planType, setPlanType] = useState<PlanTypeFilter>("all");
  const [company, setCompany] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [age, setAge] = useState(DEFAULT_AGE);
  const premiums = useVhisPremiums();

  const companies = useMemo(() => {
    if (!data) return [];
    const set = new Set<string>();
    for (const p of data.standard_plans) set.add(p.company_zh);
    for (const p of data.flexi_products) set.add(p.company_zh);
    return [...set].sort((a, b) => a.localeCompare(b, "zh-Hant-HK"));
  }, [data]);

  const q = query.trim().toLowerCase();
  const matchQuery = (fields: string[]) =>
    q === "" || fields.some((f) => f.toLowerCase().includes(q));

  const filteredStandard = useMemo(() => {
    if (!data || planType === "flexi") return [];
    return data.standard_plans
      .filter((p) => company === "all" || p.company_zh === company)
      .filter((p) =>
        matchQuery([p.name_zh, p.name_en, p.company_zh, p.cert_no, p.cert_base]),
      )
      .sort((a, b) => statusRank(a.status) - statusRank(b.status));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, planType, company, q]);

  const filteredFlexi = useMemo(() => {
    if (!data || planType === "standard") return [];
    return data.flexi_products
      .filter((p) => company === "all" || p.company_zh === company)
      .filter((p) =>
        matchQuery([p.name_zh, p.name_en, p.company_zh, p.cert_base]),
      )
      .sort((a, b) => statusRank(a.status) - statusRank(b.status));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, planType, company, q]);

  const hasActiveFilters = planType !== "all" || company !== "all" || q !== "" || age !== DEFAULT_AGE;
  const resetFilters = () => {
    setPlanType("all");
    setCompany("all");
    setQuery("");
    setAge(DEFAULT_AGE);
  };

  /* ── 未載入 ── */
  if (loading) {
    return (
      <div className="site-container py-24">
        <div className="h-6 w-48 animate-pulse rounded bg-paper-2" />
        <div className="mt-8 h-14 w-2/3 animate-pulse rounded bg-paper-2" />
        <div className="mt-6 h-24 w-full max-w-[38em] animate-pulse rounded bg-paper-2" />
        <div className="mt-16 h-[420px] w-full animate-pulse rounded-card bg-paper-2" />
      </div>
    );
  }

  /* ── 載入失敗 ── */
  if (error || !data) {
    return (
      <div className="site-container py-24">
        <EmptyState
          title="載入唔到認可產品名單"
          description={error ?? "載入數據失敗，請重新整理再試。"}
          resetLabel="重新整理"
          onReset={() => window.location.reload()}
        />
      </div>
    );
  }

  const shown = filteredStandard.length + filteredFlexi.length;
  const total =
    (planType === "flexi" ? 0 : data.standard_plans.length) +
    (planType === "standard" ? 0 : data.flexi_products.length);

  return (
    <>
      {/* ── 頁首 ─────────────────────────────────────────────── */}
      <HarbourBanner scene="vhis">
        <Breadcrumbs items={[
          { label: "首頁", to: "/" },
          { label: "醫療保險（自願醫保）", to: "/category/medical" },
          { label: "認可產品名單" },
        ]} />
        <h1>自願醫保認可產品名單</h1>
        <p>揀保險公司同計劃類型，對照官方條款同保費表。標準計劃採用劃一條款，靈活計劃喺標準保障之上再擴充。</p>
        <p className="text-sm">
          {data.summary.standard_plan_count} 份標準計劃，{data.summary.flexi_product_count} 份靈活計劃，
          共 {data.summary.total_cert_bases} 款認可產品。快照：{data.fetched_at}
        </p>
      </HarbourBanner>
      <div className="site-container py-5">
        <details>
          <summary className="cursor-pointer py-2 font-bold text-jade">標準同靈活計劃點分？</summary>
          <VhisSchemeFacts compact />
        </details>
        <p className="mt-3 text-small text-ink-soft">
            數據來源：
            <a
              href="https://www.vhis.gov.hk"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-jade hover:underline"
            >
              vhis.gov.hk
            </a>
            官方公開數據（
            {data.source_urls["standard-plans.csv"] && (
              <a
                href={data.source_urls["standard-plans.csv"]}
                target="_blank"
                rel="noreferrer"
                className="text-jade hover:underline"
              >
                標準計劃 CSV
              </a>
            )}
            {data.source_urls["standard-plans.csv"] && data.source_urls["flexi-plans.csv"] && "・"}
            {data.source_urls["flexi-plans.csv"] && (
              <a
                href={data.source_urls["flexi-plans.csv"]}
                target="_blank"
                rel="noreferrer"
                className="text-jade hover:underline"
              >
                靈活計劃 CSV
              </a>
            )}
            ）
        </p>
      </div>

      {/* ── 篩選工具列 ───────────────────────────────────────── */}
      <div className="border-y bg-paper md:sticky md:top-16 md:z-40">
        <div className="site-container flex flex-wrap items-center gap-3 py-3.5">
          {/* 計劃類型 chips */}
          <div className="flex shrink-0 items-center gap-1.5" role="group" aria-label="計劃類型篩選">
            {TYPE_OPTIONS.map(({ key, label }) => (
              <button
                key={key}
                type="button"
                onClick={() => setPlanType(key)}
                aria-pressed={planType === key}
                className={cn(
                  "min-h-11 rounded-xl px-3 text-sm shrink-0 whitespace-nowrap font-bold transition-colors",
                  planType === key ? "bg-ink text-paper" : "bg-paper-3 text-ink-soft hover:text-ink",
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <span className="h-6 w-px max-md:hidden" style={{ background: "var(--line-strong)" }} aria-hidden="true" />

          {/* 保險公司 */}
          <Select value={company} onValueChange={setCompany}>
            <SelectTrigger
              className="min-h-11 w-full md:w-[220px] shrink-0 rounded-xl border-line-strong bg-white px-3 text-small font-medium text-ink-soft shadow-none hover:text-ink focus:ring-red/40"
              aria-label="保險公司篩選"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all" className="text-small">
                全部保險公司
              </SelectItem>
              {companies.map((c) => (
                <SelectItem key={c} value={c} className="text-small">
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* 搜尋 */}
          <label className="flex min-h-11 min-w-[200px] flex-1 items-center gap-2 rounded-xl border border-line-strong bg-white focus-within:ring-2 focus-within:ring-jade px-3 text-ink-soft focus-within:text-ink md:max-w-[280px]">
            <Search size={14} className="shrink-0" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜尋計劃名稱或認可編號"
              className="min-w-0 w-full bg-transparent !border-0 text-base font-medium text-ink focus-visible:!outline-none placeholder:text-ink-faint"
              aria-label="搜尋計劃名稱或認可編號"
            />
          </label>

          {/* 歲數 → 下面保費跟住變 */}
          <AgeInput age={age} onChange={setAge} />

          {/* 結果數 + 重設 */}
          <div className="ml-auto flex shrink-0 items-center gap-3 text-small">
            <span className="whitespace-nowrap text-ink-faint">
              顯示 <span className="font-grotesk font-bold text-ink">{shown}</span> /{" "}
              <span className="font-grotesk">{total}</span> 份
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 whitespace-nowrap text-ink-faint transition-colors hover:text-red"
              >
                <RotateCcw size={12} />
                重設
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ── 名單 ─────────────────────────────────────────────── */}
      <section className="py-10 max-md:py-8">
        <div className="site-container flex flex-col gap-14">
          <p id="vhis-age-note" className="-mb-8 border-l-4 border-amber/50 bg-amber-wash/40 px-4 py-3 text-sm leading-relaxed text-ink-soft">
            保費按 <b className="text-ink">{age} 歲</b>計（以年繳為主，部分只顯示月繳；港元／美元按計劃）。標準計劃：醫務衞生局《自願醫保標準計劃標準保費一覽表》
            {premiums?.source.as_of ? `（截至 ${premiums.source.as_of}，個別計劃如採用較新保費表會另列日期）` : ""}；靈活計劃：由各級別官方標準保費表自動抽取，各級別可能採用不同日期的表，範圍涵蓋性別、吸煙習慣、基本計劃／附加契約及投保年齡等欄位，部分級別未能讀取則請睇官方表。採用最接近生日年齡的計劃，保費範圍包含兩個可能的歲數，實際保費及資格須按出生日期確認。
            只供參考，未包括保費徵費、折扣或附加保費，以保險公司文件為準。
          </p>
          {shown === 0 ? (
            <EmptyState
              title="呢個組合搵唔到認可產品"
              description="試下移除部分篩選條件。"
              onReset={resetFilters}
            />
          ) : (
            <>
              {/* 標準計劃 */}
              {filteredStandard.length > 0 && (
                <div>
                  <div className="mb-5 flex flex-wrap items-baseline gap-3">
                    <h2 className="h3-style relative text-ink">標準計劃</h2>
                    <span className="chip bg-jade-wash font-bold text-jade">
                      {filteredStandard.length} 份
                    </span>
                    <span className="text-small text-ink-faint">
                      政府劃一條款，基本保障各公司完全相同
                    </span>
                  </div>
                  <div className="overflow-x-auto rounded-2xl border bg-white">
                    <table className="relative w-full border-collapse text-left text-sm leading-relaxed max-lg:min-w-[860px]">
                      <thead>
                        <tr className="bg-paper-2">
                          {["計劃名稱 / 認可編號", "保險公司", `${age}歲年繳保費`, "官方文件"].map(label => (
                            <th scope="col" key={label} className="p-4">{label}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {filteredStandard.map((p: VhisStandardPlan) => (
                          <tr key={p.cert_no} className="group border-t hover:bg-paper-2">
                            <td className="relative p-4 align-top">
                              <Link
                                to={findProductForVhis(p, products, false)}
                                aria-label={`${p.name_zh} · 產品總覽`}
                                className="group inline-flex items-center gap-1 font-sans font-bold leading-snug text-ink hover:text-jade transition-colors"
                              >
                                <span className="group-hover:underline">{p.name_zh}</span>
                                <span className="text-xs text-jade select-none">→</span>
                              </Link>
                              <span className="mt-1 block font-grotesk text-[12px] text-ink-faint">
                                {p.cert_no}
                              </span>
                              {p.status !== "active" && (
                                <span className="mt-1.5 block">
                                  <StatusBadge status={p.status} />
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-4 align-top text-ink-soft">
                              <div className="flex flex-col">
                                <Link
                                  to={getInsurerLink(p.company_zh, p.company_en, insurers)}
                                  className="font-medium text-ink hover:text-jade hover:underline transition-colors"
                                >
                                  {p.company_zh}
                                </Link>
                                <span className="font-grotesk text-[11px] text-ink-faint mt-0.5 leading-tight">
                                  {p.company_en}
                                </span>
                              </div>
                            </td>
                            <td className="px-4 py-4 align-top">
                              <StandardPremiumCell certBase={p.cert_base} age={age} premiums={premiums} premiumDocUrl={p.premium_doc_url} />
                            </td>
                            <td className="px-4 py-4 align-top">
                              <DocLinks
                                planDocUrl={p.plan_doc_url}
                                premiumDocUrl={p.premium_doc_url}
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* 靈活計劃 */}
              {filteredFlexi.length > 0 && (
                <div>
                  <div className="mb-5 flex flex-wrap items-baseline gap-3">
                    <h2 className="h3-style relative text-ink">靈活計劃</h2>
                    <span className="chip bg-jade-wash font-bold text-jade">
                      {filteredFlexi.length} 份
                    </span>
                    <span className="text-small text-ink-faint">
                      喺標準保障之上提供更高／更廣保障，每份計劃可分多個級別，點開睇詳情
                    </span>
                  </div>
                  <Accordion type="single" collapsible className="w-full">
                    {filteredFlexi.map((p: VhisFlexiProduct) => (
                      <AccordionItem
                        key={p.cert_base}
                        value={p.cert_base}
                        className={cn("depth-card mb-4 rounded-[22px] border px-5 last:mb-0", p.status === "withdrawn" && "opacity-60")}
                      >
                        <AccordionTrigger className="py-5 text-left hover:no-underline [&>svg]:shrink-0 [&>svg]:text-ink-faint">
                          <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 pr-2">
                            <span className="font-sans text-[16px] font-bold text-ink">
                              {p.name_zh}
                            </span>
                            <span className="font-grotesk text-[12px] text-ink-faint">
                              {p.cert_base}
                            </span>
                            <span className="chip bg-paper-3 text-ink-soft">
                              <span className="font-grotesk font-bold">{p.levels.length}</span> 個級別
                            </span>
                            {flexiProductAt(premiums, p.levels.map((l) => l.cert_no), age).map((r) => (
                              <span key={`${r.currency}-${r.period ?? "annual"}`} className="chip bg-amber-wash font-bold text-ink">
                                {age}歲 {money(r.min, r.currency)}
                                {r.max !== r.min && <span>–{money(r.max, r.currency).replace(/^(HK|US)\$/, "")}</span>}
                                <span className="font-medium text-ink-soft">/ {r.period === "monthly" ? "月" : "年"}</span>
                              </span>
                            ))}
                            <StatusBadge status={p.status} />
                            {p.status === "active" && p.levels.some((level) => level.status === "renewal-only") && (
                              <span className="chip bg-amber-wash font-bold text-amber">部分級別只供現有保單續保</span>
                            )}
                          </span>
                        </AccordionTrigger>
                        <AccordionContent>
                          <div className="flex flex-col gap-2 pb-2">
                            <div className="mb-2 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-paper-2/50 p-3">
                              <div className="flex flex-col">
                                <Link
                                  to={getInsurerLink(p.company_zh, p.company_en, insurers)}
                                  className="text-small font-bold text-ink hover:text-jade hover:underline transition-colors"
                                >
                                  {p.company_zh}
                                </Link>
                                <span className="font-grotesk text-xs text-ink-faint mt-0.5">
                                  {p.company_en}
                                </span>
                              </div>
                              <div className="flex items-center gap-3">
                                <span className="text-xs text-ink-faint">{age}歲保費（每項標明年繳或月繳；範圍涵蓋性別／吸煙／基本或附加等）</span>
                                <Link
                                  to={findProductForVhis(p, products, true)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-jade/40 bg-jade-wash px-3 py-1.5 text-xs font-bold text-jade hover:bg-jade hover:text-paper transition-colors"
                                >
                                  <span>查看站內產品總覽</span>
                                  <span>→</span>
                                </Link>
                              </div>
                            </div>
                            {p.levels.map((lv) => (
                              <div
                                key={lv.cert_no}
                                className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-[10px] px-3 py-2.5 transition-colors hover:bg-paper-2"
                              >
                                <span className="min-w-[180px] flex-1 font-medium text-ink">
                                  {lv.level_zh}
                                </span>
                                <span className="font-grotesk text-[12px] text-ink-faint">
                                  {lv.cert_no}
                                </span>
                                <StatusBadge status={lv.status} />
                                {(() => {
                                  const r = flexiAt(premiums, lv.cert_no, age);
                                  return r ? (
                                    <span className="whitespace-nowrap font-grotesk text-[15px] font-extrabold text-ink">
                                      {money(r.min, r.currency)}
                                      {r.max !== r.min && <span>–{money(r.max, r.currency).replace(/^(HK|US)\$/, "")}</span>}
                                      <span className="ml-1 text-[11px] font-bold text-ink-faint">/ {r.period === "monthly" ? "月" : "年"}</span>
                                      {premiums?.flexi[lv.cert_no]?.effective_date && <span className="ml-1 text-[11px] font-normal text-ink-faint">（{premiums.flexi[lv.cert_no].effective_date} 起）</span>}
                                    </span>
                                  ) : (
                                    <span className="text-[12px] text-ink-faint">{premiums ? "保費見官方表" : ""}</span>
                                  );
                                })()}
                                <DocLinks
                                  planDocUrl={lv.plan_doc_url}
                                  premiumDocUrl={lv.premium_doc_url}
                                />
                              </div>
                            ))}
                          </div>
                        </AccordionContent>
                      </AccordionItem>
                    ))}
                  </Accordion>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {/* ── 頁尾備註 ─────────────────────────────────────────── */}
      <section className="pb-24 max-md:pb-16">
        <div className="site-container">
          <p
            className="mx-auto max-w-[640px] border-t pt-6 text-center text-small text-ink-faint"
            style={{ borderColor: "var(--line)" }}
          >
            名單來自 vhis.gov.hk（build_vhis.py），最後更新{" "}
            <span className="font-grotesk font-bold">{data.fetched_at}</span>
            ；保障及保費以官方文件為準。
          </p>
        </div>
      </section>
    </>
  );
}
