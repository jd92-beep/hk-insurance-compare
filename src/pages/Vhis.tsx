import { StandardRateDifference } from "@/components/vhis/StandardRateDifference";
import CertificateSourceNote from "@/components/vhis/CertificateSourceNote";
import DataCredits from "@/components/vhis/DataCredits";
import RenewalSourceNote from "@/components/vhis/RenewalSourceNote";
import HarbourBanner from "@/components/HarbourBanner";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { ChevronDown, ChevronUp, ExternalLink, FileText, Minus, Plus, RotateCcw, Search } from "lucide-react";
import Breadcrumbs from "@/components/Breadcrumbs";
import EmptyState from "@/components/EmptyState";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useVhisRegistry } from "@/hooks/use-vhis-registry";
import { useInsurers, useProductDirectory } from "@/providers/InsuranceDataProvider";
import type { Insurer } from "@/types/insurance";
import type { ProductSummary } from "@/lib/catalogue-release";
import { readPinnedJson } from "@/lib/catalogue-loader";
import release from "virtual:catalogue-release";
import type { VhisFlexiLevel, VhisFlexiProduct, VhisStatus } from "@/types/vhis";
import VhisPremiumDrawer, { type VhisPremiumSource } from "@/components/vhis/VhisPremiumDrawer";
import {
  compareCertificates, filterExactCertificate, lowerFlexiPremium, lowerStandardPremium, lowestFlexiPremium,
  nextSort, sortVhisRows, type SortKey, type VhisSort,
} from "@/components/vhis/vhis-listing-sort";
import { standardPremiumAgeNote, standardPremiumBasis } from "@/components/product/vhis-utils";
import VhisSchemeFacts from "@/components/vhis/VhisSchemeFacts";
import { cn } from "@/lib/utils";
import { comparableTiers } from "@/lib/plan-scope";
import { wordingAnchor, wordingClauses, wordingSupplements } from "@/lib/vhis-wording";
import { sourceHref } from "@/lib/pdf-evidence";
import {
  cellText,
  clampAge,
  DEFAULT_AGE,
  flexiAt,
  MAX_AGE,
  MIN_AGE,
  money,
  standardAt,
  type VhisPremiumData,
  type FormPrice,
} from "@/lib/vhis-premium";

function cleanCompanyName(name: string): string {
  return (name || "")
    .replace(/保險|人壽|（香港）|（海外）|\(海外\)|\(香港\)|有限公司|股份有限公司|集團/g, "")
    .trim()
    .toLowerCase();
}

function findProductForVhis(
  plan: { cert_base?: string; cert_no?: string; company_zh: string; company_en: string },
  products: ProductSummary[],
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
    if (p) {
      const tiers = comparableTiers(p);
      const tier = tiers.find(row => row.code === cert);
      return tier && tiers.length > 1 ? `/product/${p.id}?tier=${encodeURIComponent(tier.id)}` : `/product/${p.id}`;
    }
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
      <span className="chip bg-amber-wash font-bold text-amber">名冊：只供現有保單續保</span>
    );
  }
  return <span className="text-xs font-bold text-amber">提供者已終止自願醫保註冊</span>;
}

function historicalNotice(plan: { status: VhisStatus; remarks_zh: string }) {
  if (plan.status !== "withdrawn") return undefined;
  if (/S00044/.test(plan.remarks_zh) && /2023年12月1日/.test(plan.remarks_zh)) {
    return "歷史資料：原提供者於 2023-12-01 終止註冊。原有保單轉至安達人壽保險香港（S00044），並非保單失效。舊表不作現行報價。";
  }
  const date = plan.remarks_zh.match(/由(\d{4}年\d{1,2}月\d{1,2}日)起終止註冊/)?.[1];
  if (date && /現有保單作續保/.test(plan.remarks_zh) && /停止更新/.test(plan.remarks_zh)) {
    return "提供者自" + date + "起終止自願醫保註冊，政府已停止更新。只供現有保單續保，實際保費請向保險公司核實。";
  }
  return plan.remarks_zh.replace(/^#\s*/, "") || "政府名冊已標示終止註冊。資料只供歷史核對，請向承保公司查詢。";
}

const DOC_LINK = "inline-flex min-h-8 items-center gap-1 whitespace-nowrap text-sm font-semibold text-jade hover:underline";
const CELL = "px-3 py-2.5 align-top sm:px-4";

function useVhisPremiums(): VhisPremiumData | null | undefined {
  const [data, setData] = useState<VhisPremiumData | null>();
  useEffect(() => {
    let alive = true;
    readPinnedJson<VhisPremiumData>(release.files["vhis-premiums"])
      .then((j) => alive && setData(j))
      .catch(() => { if (alive) setData(null); });
    return () => { alive = false; };
  }, []);
  return data;
}

type OpenPremium = (source: VhisPremiumSource, trigger: HTMLButtonElement) => void;

function PremiumLink({ source, onOpen }: { source: VhisPremiumSource; onOpen: OpenPremium }) {
  if (!source.url) return null;
  return (
    <button type="button" className={DOC_LINK} aria-haspopup="dialog"
      onClick={event => onOpen(source, event.currentTarget)}>
      {source.historicalNotice ? "官方表（歷史）" : "官方表"} <FileText size={13} aria-hidden="true" />
    </button>
  );
}

function DocumentsCell({ planUrl, source, onOpen, age }: {
  age: number;
  planUrl: string;
  source: VhisPremiumSource;
  onOpen: OpenPremium;
}) {
  const wording = wordingAnchor(source.cert, planUrl, undefined, age);
  const clauses = wordingClauses(source.cert, planUrl);
  return (
    <td className={CELL}>
      <div className="flex flex-wrap gap-x-3">
        {wording ? (
          <button type="button" className={DOC_LINK} aria-haspopup="dialog"
            onClick={event => onOpen({ ...source, url: planUrl, wording }, event.currentTarget)}>
            條款及保障 <FileText size={13} aria-hidden="true" />
          </button>
        ) : planUrl && (
          <a href={planUrl} target="_blank" rel="noopener noreferrer" className={DOC_LINK}>
            條款及保障 <ExternalLink size={12} aria-hidden="true" />
          </a>
        )}
        <PremiumLink source={source} onOpen={onOpen} />
        {wordingSupplements(source.cert, planUrl).map(note => (
          <button key={note.officialUrl} type="button" className={DOC_LINK} aria-haspopup="dialog"
            onClick={event => onOpen({ ...source, url: note.officialUrl, wording: note }, event.currentTarget)}>
            {note.label} <FileText size={13} aria-hidden="true" />
          </button>
        ))}
      </div>
      {clauses.length > 0 && (
        <details className="mt-1 text-xs leading-relaxed">
          <summary className="cursor-pointer font-semibold text-ink-soft">條款差異及限制（{clauses.length}）</summary>
          <ul className="divide-y divide-line">
            {clauses.map(clause => (
              <li key={clause.label} className="py-2">
                <button type="button" className={DOC_LINK} aria-haspopup="dialog"
                  onClick={event => onOpen({ ...source, url: planUrl, wording: clause }, event.currentTarget)}>
                  {clause.label} <FileText size={13} aria-hidden="true" />
                </button>
                <p className="mt-0.5 text-ink-soft">{clause.caption}</p>
              </li>
            ))}
          </ul>
        </details>
      )}
    </td>
  );
}

function EntryFormBreakdown({ rows, currency = "HKD" }: { rows?: FormPrice[]; currency?: "HKD" | "USD" }) {
  if (!rows?.length) return null;
  const withRider = rows.some(row => row.amounts.length === 4);
  if (!withRider && rows.length === 1) return null;
  return (
    <details className="mt-1 text-xs leading-relaxed text-ink-soft">
      <summary className="cursor-pointer font-semibold text-jade">{withRider ? "按生效年齡及保單形式" : "按保單生效時年齡查年費"}</summary>
      <ul className="divide-y divide-line tabular-nums">
        {rows.map(({ start, end, amounts, renewal }) => (
          <li className="py-1.5" key={start}>
            <strong className="text-ink">生效時 {start}–{end} 歲 · {renewal ? "只限續保" : "新投保或續保"}</strong>
            <span className="block">{withRider && "基本計劃："}男 {money(amounts[0], currency)} ／ 女 {money(amounts[1], currency)}</span>
            {amounts.length === 4 && <span className="block">附加契約：男 {money(amounts[2], currency)} ／ 女 {money(amounts[3], currency)}</span>}
          </li>
        ))}
      </ul>
    </details>
  );
}

function StandardPremiumCell({ rate, premiums, age, effectiveDate, certBase, cert }: {
  cert: string;
  certBase: string;
  rate: ReturnType<typeof standardAt>;
  premiums: VhisPremiumData | null | undefined;
  age: number;
  effectiveDate?: string;
}) {
  const basis = standardPremiumBasis(certBase, age);
  const ageNote = standardPremiumAgeNote(certBase, age);
  if (!rate) return <span className="text-sm text-ink-soft">
    {premiums === undefined ? "載入中…" : "未有保費數字"}
  </span>;
  return (
    <>
      {rate.period === "monthly" && <strong className="mb-1 block text-xs text-jade">只列月繳</strong>}
      {(rate.entryPrices && rate.entryPrices.length > 1 || rate.formPrices && rate.formPrices.length > 1) &&
        <strong className="mb-1 block text-xs text-jade">{rate.renewalOnly ? "續保範圍" : "新投保"}</strong>}
      <div className="grid w-max grid-cols-[auto_auto] gap-x-2 text-sm tabular-nums">
        {rate.smokingRates ? <>
          <span className="text-ink-soft">非吸煙者</span><strong>{cellText(rate.smokingRates.nonSmoker)}</strong>
          {rate.smokingRates.smoker != null && <>
            <span className="text-ink-soft">吸煙者</span><strong>{cellText(rate.smokingRates.smoker)}</strong>
          </>}
        </> : <>
          <span className="text-ink-soft">男</span><strong>{cellText(rate.male) ?? "—"}</strong>
          <span className="text-ink-soft">女</span><strong>{cellText(rate.female) ?? "—"}</strong>
        </>}
      </div>
      <StandardRateDifference cert={cert} age={age} />
      <EntryFormBreakdown rows={rate.formPrices} />
      {rate.entryPrices && rate.entryPrices.length > 1 && (
        <div className="mt-1 text-xs leading-relaxed text-ink-soft">
          <span>按保單生效時年齡（年繳）</span>
          {rate.entryPrices.map(band => <span key={band.start} className="block tabular-nums">
            {band.start}–{band.end} 歲{band.renewal ? "續保" : "新單"}：{money(band.amount, "HKD")}
          </span>)}
        </div>
      )}
      {(basis || ageNote || rate.renewalOnly || rate.eligibilityUncertain || rate.birthDateDependent || effectiveDate) && (
        <p className="mt-1 text-xs text-ink-soft">
          {basis && <span className="block">{basis}</span>}
          {ageNote && <span className="block">{ageNote}</span>}
          {rate.renewalOnly ? "只限續保" : rate.eligibilityUncertain ? `${age}歲投保資格須按出生日期核對` : ""}
          {rate.birthDateDependent && <span className="block">保費視乎出生日期 · 按最接近生日 {age} 或 {age + 1} 歲</span>}
          {effectiveDate && <span className="block">{effectiveDate} 起</span>}
        </p>
      )}
    </>
  );
}

function ListingTable({ label, premiumLabel, age, sort, onSort, children }: {
  label: string;
  premiumLabel: string;
  age: number;
  sort: VhisSort;
  onSort: (key: SortKey) => void;
  children: React.ReactNode;
}) {
  const header = (key: SortKey, title: string, note?: string) => {
    const direction = sort?.key === key ? sort.direction : undefined;
    return (
      <th scope="col" className="px-3 text-sm sm:px-4" aria-sort={direction}>
        <button type="button" className="inline-flex min-h-12 items-center gap-1.5 whitespace-nowrap text-left hover:text-jade"
          onClick={() => onSort(key)}>
          <span>
            {title}
            {note && <small className="block font-normal text-ink-soft">{note}</small>}
          </span>
          <span className="inline-flex flex-col -space-y-1" aria-hidden="true">
            <ChevronUp size={12} className={direction === "ascending" ? "text-jade" : "text-ink-faint"} />
            <ChevronDown size={12} className={direction === "descending" ? "text-jade" : "text-ink-faint"} />
          </span>
        </button>
      </th>
    );
  };
  return (
    <>
      <p className="border-t px-4 py-2 text-xs text-ink-soft lg:hidden">左右滑動睇完整表格。</p>
      <div className="overflow-x-auto border-t bg-white" role="region" aria-label={label} tabIndex={0}>
        <table className="w-full min-w-[760px] border-collapse text-left text-sm">
          <caption className="sr-only">{label}</caption>
          <colgroup><col className="w-[27%]" /><col className="w-[17%]" /><col className="w-[19%]" /><col className="w-[19%]" /><col className="w-[18%]" /></colgroup>
          <thead className="bg-paper-2 text-ink">
            <tr>
              <th scope="col" className="px-3 py-2.5 sm:px-4">計劃名稱</th>
              {header("cert", "認可編號")}
              {header("insurer", "保險公司", "按英文名稱")}
              {header("premium", `${age} 歲保費`, premiumLabel)}
              <th scope="col" className="px-3 py-2.5 sm:px-4">官方文件</th>
            </tr>
          </thead>
          {children}
        </table>
      </div>
    </>
  );
}

function PlanSection({ title, count, children, initiallyOpen }: { initiallyOpen: boolean; title: string; count: number; children: React.ReactNode }) {
  return (
    <details open={initiallyOpen} className="group/section overflow-hidden rounded-2xl border bg-white">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-3 hover:bg-paper-2 [&::-webkit-details-marker]:hidden sm:px-5">
        <span className="font-serif text-xl font-bold text-ink">{title}</span>
        <span className="text-sm text-ink-soft">{count} 份</span>
        <ChevronDown size={18} aria-hidden="true" className="ml-auto shrink-0 text-ink-soft group-open/section:rotate-180" />
      </summary>
      {children}
    </details>
  );
}

/** Do not display an inexpensive rider as the starting price of a complete policy. */
function SplitFormRates({ amounts, currency }: { amounts: number[]; currency: "HKD" | "USD" }) {
  const half = amounts.length / 2;
  return <dl className="space-y-1 text-xs tabular-nums">
    {["基本計劃", "附加契約"].map((label, i) => <div key={label}>
      <dt className="text-ink-soft">{label}{i === 1 && "（未計主約）"}</dt>
      <dd className="flex flex-wrap gap-x-2 text-sm font-bold text-ink">
        {amounts.slice(i * half, i * half + half).map((price, n) => (
          <span key={n} className="whitespace-nowrap">{half === 2 && (n ? "女 " : "男 ")}{money(price, currency)}</span>
        ))}
      </dd>
    </div>)}
  </dl>;
}

function FlexiPlanRows({ plan, levels, premiums, onOpen, productLink, age }: {
  age: number;
  plan: VhisFlexiProduct;
  levels: { level: VhisFlexiLevel; rate: ReturnType<typeof flexiAt> }[];
  premiums: VhisPremiumData | null | undefined;
  onOpen: OpenPremium;
  productLink: string;
}) {
  // Sorting may put a closed renewal tranche before the first active option.
  // Don't advertise on the renewal row or hide the detail link for the open series.
  const firstActive = levels.findIndex(({ level }) => level.status === "active");
  return levels.map(({ level, rate }, index) => {
    const schedule = level.status === "withdrawn" ? undefined : premiums?.flexi[level.cert_no];
    const tier = level.level_zh || level.level_en;
    // A two-column entry band is male/female. A two-column policyRates
    // schedule is basic/rider. Never mix earlier-entry renewals into a new quote.
    const newForm = level.status === "active" ? rate?.formPrices?.find(row => !row.renewal) : undefined;
    const currentForm = rate?.policyRates ?? (newForm?.amounts.length === 4 ? newForm.amounts : undefined);
    return (
      <tr key={level.cert_no} className={cn("border-t hover:bg-paper-2", index === 0 && "bg-paper-2/30")}>
        <th scope="row" className={cn(CELL, "pl-7 text-left sm:pl-9")}>
          {index === 0 && level.status !== "active" ? (
            <span className="font-bold leading-snug text-ink">{plan.name_zh}</span>
          ) : index === firstActive ? (
            <Link to={productLink} className="font-bold leading-snug text-ink hover:text-jade hover:underline">{plan.name_zh}</Link>
          ) : <span className="sr-only">{plan.name_zh} · </span>}
          <span className="block text-sm font-medium text-ink-soft">{tier}</span>
          <CertificateSourceNote cert={level.cert_no} age={age} effectiveDate={schedule?.effective_date} />
          {level.status !== "active" && <div className="mt-1"><StatusBadge status={level.status} /></div>}
          {index === 0 && level.status === "renewal-only" && <RenewalSourceNote certs={[level.cert_no]} />}
        </th>
        <td className={cn(CELL, "whitespace-nowrap font-grotesk text-ink-soft")}>{level.cert_no}</td>
        <td><span className="sr-only">{plan.company_zh}</span></td>
        <td className={CELL}>
          {level.status === "withdrawn" ? <span className="text-sm text-ink-soft">{historicalNotice(level)}</span> : rate ? (
            <>
              {rate.riderOnly && age <= (schedule?.new_application_ages?.[1] ?? 80) && <strong className="block text-xs text-amber">新單只供附加，不作獨立保費排序</strong>}
              {currentForm ? <>
                {newForm && <strong className="block text-xs text-jade">新投保 · 生效時 <span className="whitespace-nowrap">{newForm.start}–{newForm.end} 歲</span></strong>}
                <SplitFormRates amounts={currentForm} currency={rate.currency} />
              </> : newForm ? <>
                <strong className="block text-xs text-jade">新投保 · 生效時 <span className="whitespace-nowrap">{newForm.start}–{newForm.end} 歲</span></strong>
                <div className="flex flex-wrap gap-x-2 text-sm tabular-nums">
                  <span className="whitespace-nowrap">男 <strong>{money(newForm.amounts[0], rate.currency)}</strong></span>
                  <span className="whitespace-nowrap">女 <strong>{money(newForm.amounts[1], rate.currency)}</strong></span>
                </div>
              </> : schedule?.smoking_columns ? <div className="grid w-max grid-cols-[auto_auto] gap-x-2 text-sm tabular-nums">
                <span className="text-ink-soft">非吸煙者</span><strong>{money(rate.min, rate.currency)}</strong>
                {age >= 18 && rate.max !== rate.min && <>
                  <span className="text-ink-soft">吸煙者</span><strong>{money(rate.max, rate.currency)}</strong>
                </>}
              </div> : <strong className="whitespace-nowrap tabular-nums">
                {money(rate.min, rate.currency)}{rate.max !== rate.min && `–${money(rate.max, rate.currency).replace(/^(HK|US)\$/, "")}`}
              </strong>}
              {rate.period === "monthly" && <span className="ml-1 whitespace-nowrap text-xs font-semibold text-ink-soft">／月</span>}
              {schedule?.scope && <p className="mt-0.5 text-xs text-ink-soft">{schedule.scope}</p>}
              {rate.entryPrices && rate.entryPrices.length > 1 && (
                <ul className="mt-1 space-y-0.5 text-xs text-ink-soft">
                  {rate.entryPrices.map(band => (
                    <li key={band.start} className={band.renewal ? undefined : "font-semibold text-ink"}>
                      {band.renewal ? "續保" : "新投保或續保"} · 生效時 {band.start}–{band.end} 歲：{money(band.amount, rate.currency)}
                    </li>
                  ))}
                </ul>
              )}
              {!currentForm && newForm && rate.formPrices && rate.formPrices.length > 1 &&
                <p className="mt-0.5 text-xs font-semibold text-ink">較早投保嘅續保費請展開下表。</p>}
              <EntryFormBreakdown rows={rate.formPrices} currency={rate.currency} />
              {rate.laterEntryMinimum != null && schedule?.later_entry && (
                <p className="mt-0.5 text-xs text-ink-soft">
                  {rate.disputed && "以上為政府表。"}包括較早投保嘅續保價；
                  生效時 {schedule.later_entry.start}–{schedule.new_application_ages?.[1] ?? 80} 歲：{money(rate.laterEntryMinimum, rate.currency)} 起。
                </p>
              )}
              {rate.disputed && schedule?.conflict && <p className="mt-1 text-xs font-semibold text-amber">
                公司表不同：
                {schedule.conflict.annual.map((amount, i) => <a key={i} className="mr-1 inline-block underline"
                  href={sourceHref(schedule.conflict?.source, schedule.conflict?.pages[i]) ?? undefined}
                  target="_blank" rel="noopener noreferrer">{i === 0 ? "較早投保" : "較後投保"} {money(amount, rate.currency)}</a>)}
                續保費待確認，不參與排序。
              </p>}
              {rate.channelConflict && <p className="text-xs font-semibold text-amber">受保資格按渠道而異，不作新單排序</p>}
              {rate.invalidForms && <p className="text-xs font-semibold text-amber">基本及附加費率須再核對，不作排序</p>}
              {schedule?.basis === "nearest_birthday" && <p className="text-xs text-ink-soft">按最接近生日 {age} 或 {age + 1} 歲計</p>}
              {schedule?.basis === "next_birthday" && <p className="text-xs text-ink-soft">按下次生日 {age + 1} 歲計</p>}
              {level.status === "active" && schedule?.new_application_ages && age > schedule.new_application_ages[1] &&
                <p className="text-xs font-semibold text-amber">只限續保</p>}
              {level.status === "active" && age === 0 && schedule?.min_entry_days && <p className="text-xs text-ink-soft">新單投保年齡由出生後{schedule.min_entry_days}日起</p>}
              {level.status === "active" && age === 0 && !schedule?.min_entry_days && !rate.channelConflict &&
                <p className="text-xs text-ink-soft">0歲費率不代表出生當日可投保，最低日齡須向公司確認</p>}
              {schedule?.effective_date && <p className="mt-0.5 text-xs text-ink-soft">{schedule.effective_date} 起</p>}
            </>
          ) : <span className="text-sm text-ink-soft">{premiums === undefined ? "載入中…" : "未有保費數字"}</span>}
        </td>
        <DocumentsCell planUrl={level.plan_doc_url} onOpen={onOpen} age={age}
          source={{
            cert: level.cert_no, name: tier ? `${plan.name_zh} · ${tier}` : plan.name_zh,
            historicalNotice: historicalNotice(level),
            registryUrl: level.premium_doc_url, url: schedule?.source ?? level.premium_doc_url,
          }} />
      </tr>
    );
  });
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
        實際歲數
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
  const products = useProductDirectory();

  const [planType, setPlanType] = useState<PlanTypeFilter>("all");
  const [company, setCompany] = useState<string>("all");
  const [params] = useSearchParams();
  const cert = params.get("cert")?.toUpperCase() ?? "";
  const selectedCert = /^[SF]\d{5}(?:-\d{2}-\d{3}-\d{2})?$/.test(cert) ? cert : "";
  const [query, setQuery] = useState(selectedCert);
  const [previousCert, setPreviousCert] = useState(selectedCert);
  // In-page transfers and browser Back change only the query string. Keep
  // the chosen age and sex, but never let the old issuer hide the new plan.
  if (previousCert !== selectedCert) {
    setPreviousCert(selectedCert);
    setQuery(selectedCert);
    setCompany("all");
    setPlanType("all");
  }
  const [age, setAge] = useState(DEFAULT_AGE);
  const premiums = useVhisPremiums();
  const [standardSort, setStandardSort] = useState<VhisSort>(null);
  const [flexiSort, setFlexiSort] = useState<VhisSort>(null);
  const [sex, setSex] = useState<"male" | "female">("male");
  const [expandedInsurers, setExpandedInsurers] = useState<Record<string, boolean>>({});
  const [premiumSource, setPremiumSource] = useState<VhisPremiumSource | null>(null);
  const premiumTrigger = useRef<HTMLButtonElement | null>(null);
  const openPremium: OpenPremium = (source, trigger) => {
    premiumTrigger.current = trigger;
    setPremiumSource(source);
  };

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
        matchQuery([p.name_zh, p.name_en, p.company_zh, p.company_en, p.cert_no, p.cert_base]),
      )
      .sort((a, b) => statusRank(a.status) - statusRank(b.status));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, planType, company, q]);

  const filteredFlexi = useMemo(() => {
    if (!data || planType === "standard") return [];
    return data.flexi_products
      .filter((p) => company === "all" || p.company_zh === company)
      .filter((p) =>
        matchQuery([p.name_zh, p.name_en, p.company_zh, p.company_en, p.cert_base, ...p.levels.flatMap(lv => [lv.cert_no, lv.level_zh, lv.level_en])]),
      )
      .sort((a, b) => statusRank(a.status) - statusRank(b.status));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, planType, company, q]);

  const standardRows = sortVhisRows(filteredStandard.map(plan => {
    const rate = standardAt(plan.status === "withdrawn" ? null : premiums ?? null, plan.cert_base, age);
    return {
      plan, rate, cert: plan.cert_no, company: plan.company_en,
      premium: plan.status === "renewal-only" ? null : lowerStandardPremium(rate, sex),
    };
  }), standardSort);

  const groups = new Map<string, typeof filteredFlexi>();
  for (const plan of filteredFlexi) {
    const group = groups.get(plan.company_zh);
    if (group) group.push(plan);
    else groups.set(plan.company_zh, [plan]);
  }
  const flexiGroups = sortVhisRows([...groups].map(([companyZh, plans]) => {
    const company = plans[0].company_en;
    const rows = sortVhisRows(plans.map(plan => {
      const levels = sortVhisRows(filterExactCertificate(plan.levels, q).map(level => {
        const rate = flexiAt(level.status === "withdrawn" ? null : premiums ?? null, level.cert_no, age);
        const terms = premiums?.flexi[level.cert_no];
        const renewal = level.status === "renewal-only" || (terms?.new_application_ages && age > terms.new_application_ages[1]);
        return { level, rate, cert: level.cert_no, company, premium: renewal ? null : lowerFlexiPremium(rate) };
      }), flexiSort);
      return { plan, levels, cert: plan.cert_base, company, premium: lowestFlexiPremium(levels.map(level => level.premium)) };
    }), flexiSort);
    return {
      companyZh, rows, company, cert: plans.map(plan => plan.cert_base).sort(compareCertificates)[0],
      premium: lowestFlexiPremium(rows.map(row => row.premium)),
    };
  }), flexiSort);

  const hasActiveFilters = planType !== "all" || company !== "all" || q !== "" || age !== DEFAULT_AGE || !!standardSort || !!flexiSort || sex !== "male";
  const resetFilters = () => {
    setPlanType("all");
    setCompany("all");
    setQuery("");
    setAge(DEFAULT_AGE);
    setStandardSort(null);
    setFlexiSort(null);
    setSex("male");
    setExpandedInsurers({});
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
      </HarbourBanner>
      {premiums === null && <div role="alert" className="site-container flex flex-wrap items-center gap-3 py-3 text-sm">
        未能核對保費表版本，暫時唔顯示保費。你仍可查閱官方文件。
        <button type="button" className="btn-ghost min-h-11" onClick={() => window.location.reload()}>重新整理網頁</button>
      </div>}
      <div className="site-container py-4">
        <details>
          <summary className="cursor-pointer py-2 font-bold text-jade">標準同靈活計劃點分？</summary>
          <VhisSchemeFacts compact />
        </details>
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

      <section className="py-7 sm:py-9">
        <div className="site-container space-y-4">
          <p id="vhis-age-note" className="border-l-4 border-amber/50 bg-amber-wash/40 px-4 py-3 text-sm leading-relaxed text-ink-soft">
            輸入目前實際年齡；所選 <b className="text-ink">{age} 歲</b>嘅續保費可能另按保單生效時年齡分組。以年繳為主，港元／美元按計劃；月繳會另行標明。數字未包括保費徵費、折扣或附加保費，實際保費及投保資格以官方文件為準。
          </p>
          {shown === 0 && (
            <EmptyState title="呢個組合搵唔到認可產品" description="試下移除部分篩選條件。" onReset={resetFilters} />
          )}

          {standardRows.length > 0 && (
            <PlanSection initiallyOpen={/^s\d{5}/.test(q)} title="標準計劃" count={standardRows.length}>
              <div className="flex flex-wrap items-center gap-x-3 border-t px-4 py-2.5 text-sm text-ink-soft">
                <label className="flex items-center gap-2 whitespace-nowrap text-ink">
                  保費排序依據
                  <select value={sex} onChange={event => setSex(event.target.value === "female" ? "female" : "male")}
                    className="min-h-9 rounded-md border bg-white px-2">
                    <option value="male">男性</option>
                    <option value="female">女性</option>
                  </select>
                </label>
                <span>按所選性別嘅新單年繳金額排序（範圍取下限；只限續保、只列月繳、資格或費率待確認及未有數字排尾）。</span>
              </div>
              <ListingTable label="標準計劃名單" age={age} premiumLabel="港元"
                sort={standardSort} onSort={key => setStandardSort(current => nextSort(current, key))}>
                <tbody>
                  {standardRows.map(({ plan, rate }) => (
                    <tr key={plan.cert_no} className="border-t hover:bg-paper-2">
                      <th scope="row" className={CELL}>
                        {plan.status === "active"
                          ? <Link to={findProductForVhis(plan, products)} className="font-bold leading-snug text-ink hover:text-jade hover:underline">{plan.name_zh}</Link>
                          : <span className="font-bold leading-snug text-ink">{plan.name_zh}</span>}
                        {plan.status !== "active" && <div className="mt-1"><StatusBadge status={plan.status} /></div>}
                        <CertificateSourceNote cert={plan.cert_no} age={age} effectiveDate={premiums?.standard[plan.cert_base]?.effective_date} />
                      </th>
                      <td className={cn(CELL, "whitespace-nowrap font-grotesk text-ink-soft")}>{plan.cert_no}</td>
                      <td className={CELL}>
                        <Link to={getInsurerLink(plan.company_zh, plan.company_en, insurers)} className="font-medium text-ink hover:text-jade hover:underline">{plan.company_zh}</Link>
                        <span lang="en" className="mt-0.5 block text-xs text-ink-soft">{plan.company_en}</span>
                      </td>
                      <td className={CELL}>
                        {plan.status === "withdrawn"
                          ? <span className="text-sm text-ink-soft">{historicalNotice(plan)}</span>
                          : <StandardPremiumCell cert={plan.cert_no} certBase={plan.cert_base} rate={rate} premiums={premiums} age={age} effectiveDate={premiums?.standard[plan.cert_base]?.effective_date} />}
                      </td>
                      <DocumentsCell planUrl={plan.plan_doc_url} onOpen={openPremium} age={age}
                        source={{
                          cert: plan.cert_no, name: plan.name_zh, registryUrl: plan.premium_doc_url,
                          historicalNotice: historicalNotice(plan),
                          url: plan.status === "withdrawn" ? plan.premium_doc_url : premiums?.standard[plan.cert_base]?.source_url ?? plan.premium_doc_url,
                        }} />
                    </tr>
                  ))}
                </tbody>
              </ListingTable>
            </PlanSection>
          )}

          {flexiGroups.length > 0 && (
            <PlanSection initiallyOpen={/^f\d{5}/.test(q)} title="靈活計劃" count={filteredFlexi.length}>
              <p className="border-t px-4 py-3 text-sm text-ink-soft">
                展開保險公司查看計劃同級別。年費按新單基本計劃嘅下限排序，港元先、美元後；只限續保、只供附加、月繳、資格或費率待確認及未有數字排尾。公司同計劃按所屬最低認可編號或同幣種最低年繳保費排序。
              </p>
              <ListingTable label="靈活計劃名單" age={age} premiumLabel="港元／美元"
                sort={flexiSort} onSort={key => setFlexiSort(current => nextSort(current, key))}>
                {flexiGroups.map(({ companyZh, company, rows }) => {
                  const expanded = expandedInsurers[companyZh] ?? (/^f\d{5}/.test(q) && flexiGroups.length === 1);
                  return (
                    <tbody key={companyZh} className="border-t">
                      <tr className="bg-paper-2/50">
                        <th scope="rowgroup" colSpan={2} className="p-0">
                          <button type="button" aria-expanded={expanded}
                            onClick={() => setExpandedInsurers(current => ({ ...current, [companyZh]: !expanded }))}
                            className="flex min-h-11 w-full items-center gap-2 px-3 py-2 text-left hover:text-jade sm:px-4">
                            <ChevronDown size={15} aria-hidden="true" className={cn("shrink-0 text-jade", !expanded && "-rotate-90")} />
                            <span>{companyZh}</span>
                            <span className="shrink-0 text-xs font-medium text-ink-soft">{rows.length} 份</span>
                          </button>
                        </th>
                        <td colSpan={3} className={CELL}>
                          <Link lang="en" to={getInsurerLink(companyZh, company, insurers)} className="text-sm text-ink-soft hover:text-jade hover:underline">{company}</Link>
                        </td>
                      </tr>
                      {expanded && rows.map(({ plan, levels }) => (
                        <FlexiPlanRows age={age} key={plan.cert_base} plan={plan} levels={levels} premiums={premiums}
                          onOpen={openPremium} productLink={findProductForVhis(plan, products, true)} />
                      ))}
                    </tbody>
                  );
                })}
              </ListingTable>
            </PlanSection>
          )}
        </div>
      </section>

      <footer className="pb-16 sm:pb-24">
        <div className="site-container">
          <div className="space-y-2 border-t pt-5 text-sm leading-relaxed text-ink-soft">
            <p>
              資料來源：<a href="https://www.vhis.gov.hk" target="_blank" rel="noopener noreferrer" className="font-medium text-jade hover:underline">醫務衞生局自願醫保網站</a>；名單查閱日：{data.fetched_at || "未記錄"}。
              標準保費匯總表{premiums?.source.as_of ? `資料截至 ${premiums.source.as_of}` : "未記錄資料日期"}；各保費表生效日期可能不同，並非名單查閱日。靈活保費由各級別官方表抽取；範圍可涵蓋性別、吸煙習慣、基本計劃／附加契約同年齡。採用最接近生日年齡嘅計劃，實際保費及資格須按出生日期核對。
            </p>
            <div className="flex flex-wrap gap-x-4 gap-y-2">
              {[
                ["standard-plans.csv", "標準計劃名單（CSV）"],
                ["flexi-plans.csv", "靈活計劃名單（CSV）"],
                ["premium-male.xlsx", "男性標準保費（XLSX）"],
                ["premium-female.xlsx", "女性標準保費（XLSX）"],
              ].map(([key, label]) => data.source_urls[key] && (
                <a key={key} href={data.source_urls[key]} target="_blank" rel="noopener noreferrer" className="font-medium text-jade hover:underline">{label}</a>
              ))}
            </div>
            <DataCredits />
          </div>
        </div>
      </footer>
      <VhisPremiumDrawer source={premiumSource} age={age} onClose={() => setPremiumSource(null)}
        restoreFocus={() => premiumTrigger.current?.focus()} />
    </>
  );
}
