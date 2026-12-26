import { officialOnly } from "@/lib/pdf-delivery";
import HarbourBanner from "@/components/HarbourBanner";
import Breadcrumbs from "@/components/Breadcrumbs";
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { useProducts } from "@/providers/InsuranceDataProvider";
import { evidenceEntries } from "@/lib/pdf-evidence";
import { auditStatusLabel, hasRecordedScan } from "@/lib/data-audit-display";
interface Entry { kind: string; index: number; item: string; source: string; page: number | null; status: string; flags: string[] }
interface Row { id: string; category: string; name: string; counts: Record<string, number>; reused_quote_claims: number; entries: Entry[] }
interface Audit { audited_at: string; source_dataset_sha256: string; summary: { products: number; categories: number; pdfs: number }; products: Row[] }
export default function DataQuality() {
  const [audit, setAudit] = useState<Audit | null>(null), [error, setError] = useState("");
  const [params, setParams] = useSearchParams(); const query = params.get("product") ?? "";
  const products = useProducts();
  useEffect(() => {
    const controller = new AbortController();
    fetch("/data/evidence-audit.json", { signal: controller.signal }).then(r => { if (!r.ok) throw new Error(); return r.json(); })
      .then(data => { if (!Array.isArray(data.products) || !data.summary) throw new Error(); setAudit(data); })
      .catch(e => { if (e.name !== "AbortError") setError("未能載入審核清單；請重新整理或使用產品頁的來源連結。"); });
    return () => controller.abort();
  }, []);
  const rows = useMemo(() => audit?.products.filter(p => `${p.id} ${p.name} ${p.category}`.toLowerCase().includes(query.trim().toLowerCase())) ?? [], [audit, query]);
  const scanReviews = useMemo(() => {
    const result = new Set<string>();
    const byId = new Map(products.map(product => [product.id, product]));
    for (const row of rows) {
      if (!row.entries.some(entry => entry.status === "no-text" || entry.status === "not-found")) continue;
      const product = byId.get(row.id);
      if (!product) continue;
      const entries = new Map(evidenceEntries(product).map(entry => [`${entry.kind}:${entry.index}`, entry]));
      for (const entry of row.entries) if (hasRecordedScan(entry, entries.get(`${entry.kind}:${entry.index}`))) result.add(`${row.id}:${entry.kind}:${entry.index}`);
    }
    return result;
  }, [products, rows]);
  const totals = useMemo(() => {
    const statusCounts: Record<string, number> = {};
    let reused = 0, entries = 0;
    for (const row of audit?.products ?? []) {
      reused += row.reused_quote_claims || 0;
      for (const e of row.entries ?? []) {
        entries += 1;
        statusCounts[e.status] = (statusCounts[e.status] ?? 0) + 1;
      }
    }
    return { statusCounts, reused, entries };
  }, [audit]);
  return <>
    <HarbourBanner scene="quality" compact>
      <Breadcrumbs items={[{ label: "首頁", to: "/" }, { label: "資料核查" }]} />
      <h1>邊啲資料仲要核對？</h1>
      <p>{officialOnly ? "逐款列出核對時文件頁碼、摘錄吻合同重用情況。自動核查唔等於解讀保障，亦唔保證版本最新。" : "逐款列出 PDF 鏡像、頁碼、摘錄吻合同重用情況。自動核查唔等於解讀保障，亦唔保證版本最新。"}</p>
    </HarbourBanner>
    <div className="site-container pb-12 pt-4">
    {audit && <div className="mt-4 space-y-3">
      <p className="rounded-xl border bg-paper-2 p-4 text-sm">{audit.summary.products} 款產品 · {audit.summary.categories} 類 · {audit.summary.pdfs} 份 PDF · 核查日 {audit.audited_at}（唔係條款生效日期）</p>
      <div className="rounded-xl border bg-paper-2 p-4 text-sm">
        <p className="font-semibold text-ink">機械狀態分佈（{totals.entries} 條 coverage／citation 檢查）</p>
        <ul className="mt-2 grid gap-1 sm:grid-cols-2">
          {Object.entries(totals.statusCounts).sort((a, b) => b[1] - a[1]).map(([status, count]) => (
            <li key={status} className="flex justify-between gap-3">
              <span className="text-ink-soft">{auditStatusLabel(status)}</span>
              <span className="font-grotesk font-bold text-ink">{count}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-ink-soft">文字重複：{totals.reused} 項，包括不同認可編號或文件使用相同條文。搵到文字唔代表保額成立；搵唔到亦唔等於保障錯誤。</p>
      </div>
    </div>}
    <label htmlFor="audit-search" className="mb-2 mt-7 block font-semibold">搜尋產品名稱、ID 或類別</label>
    <input id="audit-search" value={query} onChange={e => setParams(e.target.value ? { product: e.target.value } : {}, { replace: true })} className="min-h-12 w-full max-w-xl rounded-lg border bg-paper px-4" />
    {!audit && !error && <p role="status" className="py-6">正在載入逐項清單…</p>}{error && <p role="alert" className="py-6 text-red">{error}</p>}
    <p role="status" className="my-4 text-sm text-ink-soft">{rows.length} 個結果。搵唔到逐字摘錄可能係翻譯／改寫問題，唔可直接推斷保障錯誤。未提供來源的項目屬待核資料，不應視為已證實保障。</p>
    <div className="divide-y border-y">{rows.map(row => <details key={row.id} open={query === row.id} className="py-4">
      <summary className="min-h-12 cursor-pointer leading-relaxed"><strong>{row.name}</strong><span className="ml-3 text-sm text-ink-soft">{row.id} · 版本時效不由文字比對判定 · 文字重複：{row.reused_quote_claims}</span></summary>
      <div className="mt-3 flex flex-wrap gap-4 text-sm"><Link className="min-h-11 text-jade underline" to={`/product/${row.id}`}>產品摘要</Link><Link className="min-h-11 text-jade underline" to={`/documents?product=${encodeURIComponent(row.id)}`}>PDF 中心</Link></div>
      <div className="overflow-x-auto" data-lenis-prevent><table className="w-full min-w-[540px] text-left text-sm"><caption className="sr-only">{row.name} 逐項引用核查</caption><thead><tr className="bg-paper-2"><th className="p-3">項目</th><th className="p-3">實際 PDF 頁</th><th className="p-3">機械檢查結果</th></tr></thead><tbody>{row.entries.map(e => <tr key={`${e.kind}-${e.index}`} className="border-b"><td className="max-w-md p-3">{e.item || e.kind}</td><td className="p-3">{e.page ?? "未提供"}</td><td className="p-3">{auditStatusLabel(e.status)}{scanReviews.has(`${row.id}:${e.kind}:${e.index}`) && <span className="mt-1 block text-ink-soft">已記錄人手定位頁面位置；不等於保障或現行版本已獲保證。</span>}{e.flags.length > 0 && <span className="mt-1 block text-red">多項保障有相同文字，請核對級別及適用範圍</span>}</td></tr>)}</tbody></table></div>
    </details>)}</div>
    {audit && <details className="mt-6 text-xs text-ink-soft"><summary className="cursor-pointer py-3">重現此核查</summary><p className="break-all">資料 SHA-256：{audit.source_dataset_sha256}</p><code>python scripts/audit_evidence.py --as-of {audit.audited_at}</code></details>}
    </div>
  </>;
}
