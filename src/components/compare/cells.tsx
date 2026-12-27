import { publicSourceLink } from "@/lib/public-source-link";
import { hideUnavailablePremium } from "@/lib/record-state-label";
import { useState } from "react";
import { ExternalLink, FileText } from "lucide-react";
import { motion } from "framer-motion";
import { Link } from "react-router";
import type { Product } from "@/types/insurance";
import EvidenceChip from "@/components/EvidenceChip";
import { GlossaryText, GlossaryMoreLink } from "@/components/guides/GlossaryTerm";
import ExclusionThemes from "@/components/product/ExclusionThemes";
import ClauseSourceLink from "@/components/product/citation/ClauseSourceLink";
import type { ClauseSource } from "@/components/product/citation/clause-source";
import { isReferenceOnlyProduct, purchaseUrl } from "@/lib/product-availability";
import { explicitBenefitTiers } from "@/lib/explicit-benefit-tiers";
import { repeatsTravelSample } from "@/lib/travel-plan-rows";
import PremiumText from "@/components/premium/PremiumText";
import { cn } from "@/lib/utils";
import { mentionsLifeCoolingOff } from "@/lib/cooling-off";
import CoolingOffNote from "@/components/common/CoolingOffNote";

/** 來源欄位狀態（非核實）：欄位齊唔等於保單內容已核實 */
export function EvidenceStatusCell({ product, generatedAt }: { product: Product; generatedAt?: string }) {
  return <EvidenceChip product={product} generatedAt={generatedAt} />;
}

/** Keep a term's heading when the named tier schedule is in parentheses. */
function TermText({ product, text }: { product: Product; text: string }) {
  const group = text.match(/^([^（）]+)（(計劃[A-Z](?:[/／][A-Z]){1,5}：HK\$[0-9,/／]+)）$/);
  const limit = group ? group[2].replace(/[/／](?=[A-Z])/g, "／計劃") : text;
  const tiers = explicitBenefitTiers(product, limit);
  if (!tiers) return <GlossaryText text={text} interactive />;
  return <div className="min-w-0 flex-1">
    {group && <GlossaryText text={group[1]} interactive />}
    <dl className="divide-y divide-line">
      {tiers.rows.map(row => <div key={row.label} className="flex flex-wrap items-baseline justify-between gap-x-1 py-1">
        <dt>{row.label}</dt><dd className="ml-auto text-right font-semibold tabular-nums text-ink">{row.value}</dd>
        {row.detail && <dd className="basis-full text-right text-sm">{row.detail}</dd>}
      </div>)}
    </dl>
    {tiers.notes.map((note,i) => <p key={i} className="mt-1 text-sm">{note}</p>)}
  </div>;
}

/** Only show pricing here if it adds information to the selected sample. */
export function PremiumRangeCell({ product }: { product: Product }) {
  if (hideUnavailablePremium(product)) return <span className="text-base text-ink-soft">未有可核實嘅新投保費</span>;
  if (repeatsTravelSample(product)) return <span className="text-sm text-ink-soft">見上方各級參考保費</span>;
  return <PremiumText product={product} className="break-words text-base leading-relaxed text-ink" text={product.premium_range || '未提供參考保費'} />;
}

/** 保費備註（small） */
export function PremiumNotesCell({ product }: { product: Product }) {
  if (hideUnavailablePremium(product)) return <span className="text-base text-ink-soft">保費及現售資格待核</span>;
  if (!product.premium_notes) return <span className="text-base text-ink-soft">另向保險公司查詢保費條件</span>;
  return <PremiumText product={product} className="text-base leading-relaxed text-ink-soft" text={product.premium_notes} />;
}

/** 公開保費狀態：快照欄位，唔係即時報價保證 */
export function PremiumStatusCell({ product }: { product: Product }) {
  if (hideUnavailablePremium(product)) return <span className="chip bg-paper-3 font-bold text-ink-soft">保費待核</span>;
  if (isReferenceOnlyProduct(product)) {
    return <span className="chip bg-paper-3 font-bold text-ink-soft">歸檔參考</span>;
  }
  if (product.premium_available) {
    return <span className="chip bg-jade-wash font-bold text-jade" title="快照標示有公開保費欄位；本站唔提供即時報價">快照有公開保費文字</span>;
  }
  return <span className="chip bg-amber-wash font-bold text-amber">{purchaseUrl(product) ? "往官網核對保費" : "保費未核實"}</span>;
}

/** 超過呢個長度嘅 limit 預設 clamp 3 行，撳「展開全文」睇晒 */
const LONG_LIMIT_CHARS = 110;

/**
 * 保障項目 limit 儲存格。
 * highlight=true → jade 底 chip 包裹（最優高亮，附 tooltip）。
 * 長文（多層級限額串聯可過百字）預設 clamp 3 行 + 展開／收合，
 * 保持行高一致、左右欄易掃讀。
 */
export function CoverageLimitCell({
  limit,
  highlight,
}: {
  limit: string | undefined;
  highlight: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  if (!limit) return <span className="text-base text-ink-soft">未核到對應條款</span>;
  const isLong = limit.length > LONG_LIMIT_CHARS;
  const text = (
    <span className={cn("break-words", isLong && !expanded && "line-clamp-3")}>
      {limit}
    </span>
  );
  return (
    <span className="flex flex-col items-start gap-1">
      {highlight ? (
        <motion.span
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.3, ease: [0.34, 1.56, 0.64, 1] }}
          className="inline-flex rounded-[8px] bg-jade-wash px-2.5 py-1 text-[14px] font-medium leading-[1.55] text-jade"
          title="同一明示計算單位的摘要數值比較；仍需核對原文、級別及例外"
        >
          {text}
        </motion.span>
      ) : (
        <span className="text-base leading-relaxed text-ink">{text}</span>
      )}
      {isLong && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="min-h-11 rounded px-2 text-base font-bold text-red transition-colors hover:text-red-deep hover:underline"
        >
          {expanded ? "收合" : "展開全文"}
        </button>
      )}
    </span>
  );
}

/** 計劃層級 TierChips（可換行，全部列出） */
export function PlanTiersCell({ product }: { product: Product }) {
  const tiers = product.plan_tiers ?? [];
  if (tiers.length === 0) return <span className="text-base text-ink-soft">未核到分級資料</span>;
  return (
    <div>
      <div className="flex flex-wrap gap-1.5">
        {tiers.map((t) => (
          <span key={t} className="chip bg-paper-3 text-ink-soft">
            {t}
          </span>
        ))}
      </div>
      {tiers.length > 1 && (
        <Link to={`/product/${product.id}#pd-tiers`}
          className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-jade underline">
          查看同一產品嘅各級計劃
        </Link>
      )}
    </div>
  );
}

/** 主要條款：預設顯示首 2 條 +「展開全部 N 條」（每欄獨立開合） */
export function KeyTermsCell({ product, sources }: { product: Product; sources: ClauseSource[] }) {
  const [expanded, setExpanded] = useState(false);
  const terms = product.key_terms ?? [];
  if (terms.length === 0) return <span className="text-base text-ink-soft">主要條款待核</span>;
  const shown = expanded ? terms : terms.slice(0, 2);
  const noteIndex = shown.findIndex(text => mentionsLifeCoolingOff(product.category, text));
  return (
    <div className="flex flex-col gap-2">
      <ul className="flex flex-col gap-1.5 text-base leading-relaxed text-ink-soft">
        {shown.map((t, i) => (
          <li key={i}>
            <div className="flex gap-2">
              <span className="mt-[8px] h-1 w-1 shrink-0 rounded-full bg-ink-faint" />
              <div className="min-w-0 flex-1 break-words">
                <TermText product={product} text={t} />
                <ClauseSourceLink source={sources[i]} claim={t} />
              </div>
            </div>
            {i === noteIndex && <CoolingOffNote />}
          </li>
        ))}
      </ul>
      {terms.length > 2 && (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
          className="min-h-11 w-fit text-base font-bold text-red transition-colors hover:text-red-deep hover:underline"
        >
          {expanded ? "收合" : `展開全部 ${terms.length} 條`}
        </button>
      )}
      <GlossaryMoreLink className="w-fit" />
    </div>
  );
}

/** 不保事項列表（small） */
export function ExclusionsCell({ product, sources }: { product: Product; sources: ClauseSource[] }) {
  const list = product.exclusions ?? [];
  if (list.length === 0) return <span className="text-base text-ink-soft">未核到不保清單，請查保單</span>;
  return (
    <div className="flex flex-col gap-2">
      <ul className="flex flex-col gap-1.5 text-base leading-relaxed text-ink-soft">
        {list.map((e, i) => (
          <li key={i} className="flex gap-2">
            <span className="mt-[8px] h-1 w-1 shrink-0 rounded-full bg-amber" />
            <div className="min-w-0 flex-1 break-words">
              <GlossaryText text={e} interactive />
              <ClauseSourceLink source={sources[i]} claim={e} />
            </div>
          </li>
        ))}
      </ul>
      <GlossaryMoreLink className="w-fit" />
    </div>
  );
}

/** 不保主題字面檢索儲存格：命中≠已證實不保；冇命中≠受保 */
export function ExclusionThemesCell({ product }: { product: Product }) {
  return (
    <ExclusionThemes compact exclusions={product.exclusions ?? []} />
  );
}

/** 官方文件 chips */
export function DocumentsCell({ product }: { product: Product }) {
  const docs = product.documents_found ?? [];
  if (docs.length === 0) return <span className="text-base text-ink-soft">未收錄文件名稱</span>;
  return (
    <div className="flex flex-wrap gap-1.5">
      {docs.map((d) => (
        <span key={d} className="chip border bg-paper text-ink-soft" style={{ borderColor: "var(--line)" }}>
          <FileText size={12} className="text-ink-faint" />
          {d}
        </span>
      ))}
    </div>
  );
}

function domainOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** 官方來源連結列（jade「官方」chip + 域名，新分頁） */
export function SourceLinksCell({ product }: { product: Product }) {
  const urls = [...new Set(product.source_urls ?? [])];
  if (urls.length === 0) return <span className="text-base text-ink-soft">未收錄來源連結</span>;
  return (
    <ul className="flex flex-col gap-2">
      {urls.map((url) => {
        const source = publicSourceLink(url);
        if (!source) return <li key={url}><Link className="text-jade underline" to={`/documents?product=${encodeURIComponent(product.id)}`}>查產品文件記錄</Link></li>;
        return <li key={url}>
          <a
            href={source.url}
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex min-h-11 max-w-full items-center gap-2 text-base"
          >
            <span className="chip shrink-0 bg-jade-wash font-bold text-jade">來源</span>
            <span className="truncate font-grotesk text-[12.5px] text-ink-soft transition-colors group-hover:text-jade group-hover:underline">
              {source.historical ? "官方歷史原檔 · " : source.sourcePageOnly ? "官方來源頁 · " : ""}{domainOf(source.url)}
            </span>
            <ExternalLink size={12} className="shrink-0 text-ink-faint transition-colors group-hover:text-jade" />
          </a>
        </li>;
      })}
    </ul>
  );
}
