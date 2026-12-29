import { AIA_RENEWAL_CONFLICT as renewal, AIA_DEDUCTIBLE_CONFLICT as deductible } from "./vhis-aia-conflicts.ts";
import type { Product } from "../types/insurance";
import { canOfferComparison, isReferenceOnlyProduct } from "./product-availability.ts";
import { premiumExamples, sampleAmount, sampleColumns, sampleTimeContext, sampleTitle } from "./premium-sample.ts";
import { publicSourceLink } from "./public-source-link.ts";
import { premiumSourceLinks, trialOfferReferences } from "./premium-source-links.ts";
import { illustrationParts, premiumLines } from "./premium-lines.ts";
import { evidenceHref, sourceTarget } from "./pdf-evidence.ts";
import { hideUnavailablePremium, recordStateLabel } from "./record-state-label.ts";
import { productEvidence, type ClauseSource } from "../components/product/citation/clause-source.ts";

interface BriefOptions { origin:string; snapshotDate:string; exportedAt:string; version:string }
/** One table cell/heading, never executable HTML, a new Markdown block or a forged link. */
export function briefText(value: unknown): string {
  if(typeof value!=="string"||!value.trim())return "未提供";
  return value.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;")
    .replace(/\r\n|[\r\n]/g," ⏎ ")
    .split("").filter(ch=>ch.charCodeAt(0)>=32||ch==="\t").join("")
    .replace(/\t/g," ").replace(/[\\`*_[\]{}()#!|~]/g,"\\$&");
}
// A brief may leave the development machine. Never export a private mirror,
// even when the maintainer generated the file from the private viewer.
function portableSource(value: unknown, page?: number | null) {
  if (typeof value !== "string") return null;
  const target = sourceTarget(value);
  if (!target) return null;
  const rawPage = new URLSearchParams(value.split("#")[1] ?? "").get("page");
  const validPage = typeof page === "number" && Number.isSafeInteger(page) && page > 0 && page <= 100000;
  if (validPage && rawPage && Number(rawPage) !== page) return null;
  const source = publicSourceLink(value, validPage ? page : undefined, true);
  if (!source || !sourceTarget(source.url) || source.url.startsWith("/")) return null;
  const href = new URL(source.url).href.replace(/[()<>"'`|]/g, ch =>
    "%" + ch.charCodeAt(0).toString(16).toUpperCase());
  return { href, pageOnly: source.sourcePageOnly, historical: source.historical };
}

function referencePremium(p: Product, value: string | undefined, base: string) {
  if (!value) return briefText(value);
  return premiumLines(p, value).map(line => {
    const links = illustrationParts(p, line).filter(part => part.href).map(part =>
      `[核對示例 ${briefText(part.text)}](${new URL(part.href!, base).href})`);
    return [briefText(line), ...links].join(" · ");
  }).join("  \n");
}

function pageLabel(row: Product["coverage"][number]): string {
  const direct=typeof row.page==="number"&&Number.isSafeInteger(row.page)&&row.page>0&&row.page<=100000?row.page:null;
  const raw=typeof row.source_url==="string"?new URLSearchParams(row.source_url.split("#")[1]??"").get("page"):null;
  const fragment=raw&&/^[1-9]\d*$/.test(raw)&&Number(raw)<=100000?Number(raw):null;
  if(direct&&fragment&&direct!==fragment)return `頁碼不一致：欄位${direct}／連結${fragment}，需覆核`;
  return direct?`${row.source_url?.startsWith('/docs/')?'PDF實體頁':'原文標示頁'} ${direct}`:fragment?`連結標示頁 ${fragment}（欄位未提供）`:"頁碼未提供，未推定第1頁";
}

/** A portable public-data review brief, not an equivalent-benefit ranking or policy copy. */
export function comparisonBrief(products: Product[], options: BriefOptions): {filename:string;content:string} {
  const origin=new URL(options.origin);
  if(!["https:","http:"].includes(origin.protocol)||origin.username||origin.password)throw Error("Invalid export origin");
  if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(options.exportedAt)||!Number.isFinite(Date.parse(options.exportedAt))||new Date(options.exportedAt).toISOString()!==options.exportedAt)throw Error("Invalid export timestamp");
  if(!products.length||products.length>3||new Set(products.map(p=>p.id)).size!==products.length||products.some(p=>typeof p.id!=="string"||!/^[A-Za-z0-9][A-Za-z0-9_-]{0,159}$/.test(p.id)))throw Error("Choose 1–3 distinct products");
  const base=origin.origin;
  const compare=new URL("/compare",base);compare.searchParams.set("ids",products.map(p=>p.id).join(","));
  const lines=["# 保險比較核對摘要","",`資料快照：${briefText(options.snapshotDate)}`,`匯出時間（UTC）：${options.exportedAt}`,`網站版本：${briefText(options.version)}`,"",
    "**本檔不是報價、投保建議、核保結果或保單原文。未核實官方最新適用版本。**",
    "以下是網站摘要及來源入口；來源存在、文字吻合或文件雜湊一致，均不等於保障主張或版本已獲確認。病房、地區、計劃級別、自負額、期間及例外必須分開核對。優惠有效期並未由此匯出功能驗證。",
    "",`[重新開啟目前產品比較](${compare.href})`,""];
  if (products.some(p => !canOfferComparison(p)))
    lines.push("**含身份待核或重複記錄，只供翻查舊資料，唔代表可投保。**", "");
  if(new Set(products.map(p=>p.category)).size>1)lines.push("**注意：所選產品屬不同保險類別，不可按同一保額或保費直接排名。**","");
  for(const [index,p] of products.entries()){
    const { entries: allEntries, clauses } = productEvidence(p);
    const entries = new Map(allEntries.filter(e => e.kind === "coverage").map(e => [e.index, e]));
    const status = recordStateLabel(p);
    const referenceOnly = isReferenceOnlyProduct(p);
    const hidePrice = hideUnavailablePremium(p) || referenceOnly;
    const extraLinks = (refs?: { href: string }[]) => (refs ?? []).map((ref, i) =>
      ` · [補充原文 ${i + 1}](${new URL(ref.href, base).href})`).join("");
    const clauseLine = (text: string, source: ClauseSource) =>
      "- " + briefText(text) + (source.exact
        ? ` · [原文核對](${new URL(source.href, base).href})` + extraLinks(source.related)
        : " · 原文待核");
    lines.push(`## ${index+1}. ${briefText(p.product_name_zh||p.product_name)}`,"",`公司：${briefText(p.insurer_zh)} / ${briefText(p.insurer)}`,`產品ID：${briefText(p.id)}`,`類別：${briefText(p.category)}`,`計劃層級（網站列示）：${briefText((p.plan_tiers??[]).join(" / "))}`,"",
      `[產品頁](${new URL(`/product/${encodeURIComponent(p.id)}`,base).href}) · [產品PDF中心](${new URL(`/documents?product=${encodeURIComponent(p.id)}`,base).href})`,"",
      ...(status ? ["資料狀態：" + briefText(status), ""] : []),
      ...(p.source_document_version ? ["文件版本：" + briefText(p.source_document_version), ""] : []),
      ...(p.id === "medical-aia" ? [
        `**友邦自願醫保舊款新單資格待確認：** [政府名冊](${renewal.registry})及保費表第 3 頁列 ${renewal.sources.map(s => s.code).join("、")} 只供續保；AIA 契約下載頁分別標示適用於新申請（${renewal.checked} 查閱）。新單資格須向 AIA 確認，以上並非新單報價。`,
        renewal.sources.map(s => `[${s.code} AIA 契約下載頁](${s.url})`).join(" · "), "",
        `**${deductible.cert} 自付費差異：** [認可條款第 44 頁](${deductible.approved})及[AIA 英文頁](${deductible.en})列指定項目每保單年度 US$3,125，[AIA 中文頁](${deductible.zh})列 US$3,150（${deductible.checked} 查閱）。這是自付費，不是保費，請向 AIA 確認。`, "",
      ] : []),
      ...(referenceOnly ? ["歷史記錄：唔提供新投保費；保障及條款只供對照舊資料。"] : hidePrice ? ["未有可核實嘅新投保費。"] : [
        `網站保費參考文字（非即時同條件報價）：${referencePremium(p, p.premium_range, base)}`, `保費備註：${referencePremium(p, p.premium_notes, base)}`,
      ]), "",
    );
    for (const sample of hidePrice ? [] : premiumExamples(p, undefined, new Date(options.exportedAt))) {
      lines.push(sampleTitle(sample) + "（" + sample.checked + "，非即時報價）：" + briefText(sample.scenario), "");
      lines.push(briefText(sampleTimeContext(sample)), "");
      if (sample.trialOffer) {
        const refs = sample.trialOffer.evidence ? trialOfferReferences(p, sample) : [];
        lines.push("優惠資料來源：" + briefText(sample.trialOffer.source),
          ...refs.map(e => `[優惠條款第 ${e.page} 頁](${new URL(evidenceHref(p.id, e), base).href})`), "");
      }
      const columns = sampleColumns(sample);
      const sourceFor = premiumSourceLinks(p, sample);
      for (const r of sample.rows) {
        const price = r.noAge === undefined
          ? columns.map(key => key.slice(3) + "歲 " + sampleAmount(sample, r[key])).join("／")
          : sampleAmount(sample, r.noAge) + (sample.method === "form-default" ? "（預設畫面）" : "");
        const tariffLinks = columns.map(key => {
          const ref = sourceFor(r, key);
          if (!ref) return "";
          const when = key === "noAge" ? "" : key.slice(3) + "歲";
          return ` · [核對${when}第${ref.page}頁](${new URL(ref.href, base).href})`;
        }).join("");
        lines.push("- " + briefText(r.plan) + "：" + price + tariffLinks +
          (r.tableOffer ? "（優惠至 " + r.tableOffer.validUntil + "，香港時間）來源：" + briefText(r.tableOffer.source) : "") +
          (r.source && r.source !== sample.source ? "，來源：" + briefText(r.source) : ""));
      }
      lines.push("", briefText(sample.conditions), "來源：" + briefText(sample.source), "");
    }
    lines.push("### 保障資料（網站摘要）","","| 項目 | 列示限額／條件 | 引用頁碼 | 核對入口 |","|---|---|---|---|");
    if(!p.coverage.length)lines.push("| 未提供保障摘要 | 未提供 | 頁碼未提供 | 未提供安全可用來源 |");
    for(const [i,row] of p.coverage.entries()){
      const entry = entries.get(i);
      const source = portableSource(row.source_url, row.page);
      const reference = source
        ? `[${source.historical ? "官方歷史原檔" : source.pageOnly ? "來源頁（版本另核）" : referenceOnly ? "歷史來源（版本另核）" : "原來源"}](${source.href})`
        : "未有可直接核對的公開原檔";
      const link = entry
        ? `[PDF中心／來源核對](${new URL(evidenceHref(p.id, entry), base).href}) · ${reference}`
        : "未提供安全可用來源";
      lines.push(`| ${briefText(row.item)} | ${briefText(row.limit)} | ${briefText(pageLabel(row))} | ${link}${extraLinks(clauses.supplements.get(i))} |`);
    }
    lines.push("","### 重要條款（網站摘要）","");
    lines.push(...(p.key_terms?.length?p.key_terms.map((t,i)=>clauseLine(t, clauses.key_terms[i])):["未提供；不代表沒有條件。"]));
    lines.push("","### 不保事項（網站摘要，非完整保單）","");
    lines.push(...(p.exclusions?.length?p.exclusions.map((t,i)=>clauseLine(t, clauses.exclusions[i])):["未提供；不代表全部受保。"]));
    lines.push("","### 其他來源入口","");
    const sources = new Map<string, string>();
    for (const value of p.source_urls ?? []) {
      const source = portableSource(value);
      if (!source) continue;
      if (source.historical) sources.set(source.href, "（官方歷史原檔）");
      else if (source.pageOnly) sources.set(source.href, "（來源頁，非原檔）");
      else if (!sources.has(source.href)) sources.set(source.href, "（權威及適用版本待核對）");
    }
    lines.push(...(sources.size ? [...sources].map(([url, label], i) =>
      `- [來源 ${i + 1}${label}](${url})`) :
      ["未提供安全可用來源。"]), "");
  }
  lines.push("## 投保前仍需覆核","","- 核對同一產品、計劃級別及適用地區；不要把不同來源文件的限額拼成一份保障。","- 打開來源頁及相關不保事項；缺頁碼或前後不一致時不可當成已定位。","- 向保險公司取得適用條件及當前報價；此檔案不更新、沒有報價有效期承諾。","");
  // Bound the downloadable text for up to three complete products. A single
  // large VHIS schedule with reviewed source URLs already exceeds 1M chars.
  const content = lines.join("\n");
  if (content.length > 4_000_000) throw Error("Comparison brief exceeds export size limit");
  return {filename:`insurance-comparison-${options.exportedAt.slice(0,10)}.md`,content};
}
