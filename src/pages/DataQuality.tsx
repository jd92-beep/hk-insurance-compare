import { officialOnly } from "@/lib/pdf-delivery";
import HarbourBanner from "@/components/HarbourBanner";
import Breadcrumbs from "@/components/Breadcrumbs";
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { usePolicySet } from "@/hooks/use-policy-set";
import { evidenceEntries, evidenceHref } from "@/lib/pdf-evidence";
import { auditStatusLabel, hasRecordedScan } from "@/lib/data-audit-display";
import { readPinnedJson } from "@/lib/catalogue-loader";
import release from "virtual:catalogue-release";
interface Entry { kind: string; index: number; item: string; source: string; page: number | null; status: string; flags: string[] }
interface Row { id: string; category: string; name: string; counts: Record<string, number>; reused_quote_claims: number; entries: Entry[] }
interface Audit { audited_at: string; source_dataset_sha256: string; summary: { products: number; categories: number; pdfs: number }; products: Row[] }
export default function DataQuality() {
  const [audit, setAudit] = useState<Audit | null>(null), [error, setError] = useState("");
  const [params, setParams] = useSearchParams(); const query = params.get("product") ?? "";
  useEffect(() => {
    const controller = new AbortController();
    readPinnedJson<Audit>(release.files["evidence-audit"], controller.signal)
      .then(data => { if (data.source_dataset_sha256 !== release.sourceSha256 || !Array.isArray(data.products) || !data.summary) throw new Error(); setAudit(data); })
      .catch(e => { if (e.name !== "AbortError") setError("未能載入審核清單；請重新整理或使用產品頁的來源連結。"); });
    return () => controller.abort();
  }, []);
  const rows = useMemo(() => audit?.products.filter(p => `${p.id} ${p.name} ${p.category}`.toLowerCase().includes(query.trim().toLowerCase())) ?? [], [audit, query]);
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
    {audit && <p role="status" className="my-4 text-sm text-ink-soft">{rows.length} 個結果。搵唔到逐字摘錄可能係翻譯／改寫問題，唔可直接推斷保障錯誤。未提供來源的項目屬待核資料，不應視為已證實保障。</p>}
    <div className="divide-y border-y">
      {rows.map(row => <AuditProduct key={row.id + ":" + (query === row.id)} row={row} initialOpen={query === row.id} />)}
    </div>
    {audit && <details className="mt-6 text-xs text-ink-soft"><summary className="cursor-pointer py-3">重現此核查</summary><p className="break-all">資料 SHA-256：{audit.source_dataset_sha256}</p><code>python scripts/audit_evidence.py --as-of {audit.audited_at}</code></details>}
    </div>
  </>;
}

/** More than 37,000 entries. Don't mount every table, or request every
 * insurer's evidence, when a visitor has not expanded a single policy. */
function AuditProduct({ row, initialOpen }: { row: Row; initialOpen: boolean }) {
  const [open, setOpen] = useState(initialOpen);
  return <details open={open} onToggle={e => setOpen(e.currentTarget.open)} className="py-4">
    <summary className="min-h-12 cursor-pointer leading-relaxed">
      <strong>{row.name}</strong>
      <span className="ml-3 text-sm text-ink-soft">{row.id} · {row.entries.length} 項 · 文字重複：{row.reused_quote_claims} · 文字比對不代表版本最新</span>
    </summary>
    {open && <AuditEntries row={row} />}
  </details>;
}

const BATCH = 100;
function AuditEntries({ row }: { row: Row }) {
  const { data, error, loading, retry } = usePolicySet([row.id]);
  const product = data?.products.find(p => p.id === row.id);
  const [filter, setFilter] = useState("");
  const [visible, setVisible] = useState(BATCH);
  const needle = filter.trim().toLowerCase();
  const entries = useMemo(() => needle ? row.entries.filter(entry =>
    (entry.item + " " + auditStatusLabel(entry.status)).toLowerCase().includes(needle)) : row.entries, [row, needle]);
  const evidence = useMemo(() => new Map(product ? evidenceEntries(product).map(entry =>
    [entry.kind + ":" + entry.index, entry]) : []), [product]);
  return <>
    <div className="mt-3 flex flex-wrap items-center gap-4 text-sm">
      <Link className="inline-flex min-h-11 items-center text-jade underline" to={`/product/${row.id}`}>產品摘要</Link>
      <Link className="inline-flex min-h-11 items-center text-jade underline" to={`/documents?product=${encodeURIComponent(row.id)}`}>PDF 中心</Link>
      {row.entries.length > BATCH && <label className="flex flex-wrap items-center gap-2">
        搜尋核查項目
        <input type="search" value={filter} className="min-h-11 w-full rounded-lg border border-line px-3 text-base sm:w-56"
          onChange={e => { setFilter(e.target.value); setVisible(BATCH); }} />
      </label>}
    </div>
    {loading && <p role="status" className="my-3 text-sm">核對原文定位…</p>}
    {error && <p role="alert" className="my-3 text-sm">{error} <button type="button" className="btn-ghost min-h-11" onClick={retry}>重試</button></p>}
    <div className="overflow-x-auto" data-lenis-prevent>
      <table className="w-full min-w-[540px] text-left text-sm">
        <caption className="sr-only">{row.name} 逐項引用核查</caption>
        <thead><tr className="bg-paper-2">{["項目", "實際 PDF 頁", "機械檢查結果"].map(label =>
          <th scope="col" className="p-3" key={label}>{label}</th>)}</tr></thead>
        <tbody>{entries.slice(0, visible).map(e => {
          const link = evidence.get(e.kind + ":" + e.index);
          const linked = link?.review && link.url === e.source && link.page === e.page && link.item === e.item;
          return <tr key={e.kind + ":" + e.index} className="border-b">
            <td className="max-w-md p-3">{e.item || e.kind}</td>
            <td className="p-3">{linked && link
              ? <Link to={evidenceHref(row.id, link)} className="inline-flex min-h-11 items-center whitespace-nowrap font-bold text-jade underline" aria-label={`核對${e.item || e.kind}原文，第 ${e.page} 頁`}>第 {e.page} 頁</Link>
              : e.page ?? "未提供"}</td>
            <td className="p-3">{auditStatusLabel(e.status)}
              {hasRecordedScan(e, link) && <span className="mt-1 block text-ink-soft">已記錄人手定位頁面位置；不等於保障或現行版本已獲保證。</span>}
              {e.flags.length > 0 && <span className="mt-1 block text-red">多項保障有相同文字，請核對級別及適用範圍</span>}
            </td>
          </tr>;
        })}</tbody>
      </table>
    </div>
    <div className="flex flex-wrap items-center gap-4 pt-3 text-sm">
      <span role="status">顯示 {Math.min(visible, entries.length)} / {entries.length} 項</span>
      {visible < entries.length && <button type="button" className="btn-ghost min-h-11"
        onClick={() => setVisible(n => n + BATCH)}>再顯示 {Math.min(BATCH, entries.length - visible)} 項</button>}
    </div>
  </>;
}
