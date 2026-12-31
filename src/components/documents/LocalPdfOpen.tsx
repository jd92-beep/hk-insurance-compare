import { useState } from "react";
import { officialPdfHref } from "@/lib/local-pdf-source";

export default function LocalPdfOpen({ page, fragments, verified, heading, reviewedHeading, officialUrl, sourcePageOnly, comparisonCopy, issuerReference, showOfficialLink, canVerify, onSelect }: {
  page: number;
  fragments: readonly string[];
  verified: boolean;
  heading?: string;
  reviewedHeading?: string;
  officialUrl?: string;
  sourcePageOnly?: boolean;
  issuerReference?: { url: string; checked: string } | null;
  comparisonCopy?: { url: string; checked: string } | null;
  showOfficialLink?: boolean;
  canVerify: boolean;
  onSelect: (file: File, keep: boolean) => void;
}) {
  const [keep, setKeep] = useState(false);
  const href = officialPdfHref(officialUrl, page, sourcePageOnly);
  const publisher = comparisonCopy && new URL(comparisonCopy.url).hostname;
  const isMoneyHero = publisher === "mhgprod.blob.core.windows.net";
  return <div className="min-h-0 flex-1 overflow-auto" data-lenis-prevent><section className="m-4 rounded-xl border border-line bg-paper-2 p-4 text-sm text-ink" aria-label="使用本機 PDF 核對">
    <h3 className="font-bold">使用本機 PDF 核對</h3>
    {issuerReference ? <>
      <p className="mt-2">已按官網文件逐頁核對呢段文字（{issuerReference.checked}）。留存對照檔暫時無法下載，官網檔案未確認完全相同。</p>
      <a className="inline-flex min-h-11 items-center font-bold text-jade underline" href={issuerReference.url}
        target="_blank" rel="noopener noreferrer">開啟官網對照文件第 {page} 頁（新分頁）</a>
      <p>只會喺本機檔案與留存版本指紋相同時標示原文。檔案不會上傳。</p>
    </> : comparisonCopy ? <>
      <p className="mt-2 break-words">{isMoneyHero
        ? "保險公司網頁列出保障額。下方保障表由 MoneyHero 存放，並非官方網站或完整保單"
        : `下方係 ${publisher} 存放嘅第三方對照檔，並非保險公司官網。頁碼只適用於呢份文件，唔代表現行條款`}（核對：{comparisonCopy.checked}）。</p>
      <a className="inline-flex min-h-11 items-center font-bold text-jade underline" href={comparisonCopy.url}
        target="_blank" rel="noopener noreferrer">開啟{isMoneyHero ? " MoneyHero 保障表" : "第三方對照檔"}第 {page} 頁（新分頁）</a>
      <p>下載後在此選取檔案，版本指紋相符才會標示原文。檔案不會上傳。</p>
    </> : <p className="mt-2">如官方來源仍提供相同版本，請自行下載 PDF 再選擇檔案；版本指紋相同後會顯示第 {page} 頁{verified ? "並定位已核對的原文" : "；未核對的摘錄不會自動高亮"}。版本不同時無法定位。</p>}
    {showOfficialLink !== false && (href ? <a className="mt-2 inline-flex min-h-11 items-center font-bold text-jade underline" href={href} target="_blank" rel="noopener noreferrer">開啟官方來源（新分頁）</a> : <p className="mt-2 text-ink-soft">暫未提供可用的官方來源連結。</p>)}
    {heading && <p className="mt-2 break-words">保障項目：{heading}</p>}
    {verified && reviewedHeading && <p className="mt-2 break-words">已收錄文件標題（並非 PDF 畫面）：{reviewedHeading}</p>}
    {fragments.length > 0 && <div className="mt-3" data-local-pdf-excerpt>
      <p className="font-semibold">{verified ? "已收錄原文摘錄" : "原文摘錄（尚待核對）"}</p>
      <blockquote className="mt-1 max-h-40 overflow-auto whitespace-pre-line break-words border-l-2 border-jade pl-3 leading-relaxed">
        {fragments.map((fragment, index) => <span key={index}>{index > 0 && " … "}{verified ? <mark className="rounded-sm bg-yellow-100 text-ink">{fragment}</mark> : fragment}</span>)}
      </blockquote>
      <p className="mt-1 text-ink-soft">以上係收錄時嘅文字，並非 PDF 畫面高亮。文字間距經整理，表格欄位同註腳位置請參照原頁。</p>
    </div>}
    {canVerify && <label className="mt-2 flex min-h-11 cursor-pointer items-center gap-2">
      <input type="checkbox" checked={keep} onChange={e => setKeep(e.target.checked)} />
      今個分頁記住呢份檔案，再撳同一份文件嘅條文時自動打開
    </label>}
    <label className="mt-1 flex w-fit min-h-11 items-center rounded-lg border border-line bg-paper px-4 font-bold text-jade focus-within:ring-2 focus-within:ring-jade has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50">
      選擇本機 PDF
      <input type="file" accept="application/pdf,.pdf" className="sr-only" disabled={!canVerify} onChange={event => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = "";
        if (file) onSelect(file, keep);
      }} />
    </label>
    {!canVerify && <p className="mt-2 text-ink-soft">此文件未有可核對的版本指紋，暫未能使用本機檔案定位。</p>}
    <p className="mt-2 text-ink-soft">檔案只在此瀏覽器的記憶體處理，不會由本站上載；{keep ? "只記住最後一份核對成功嘅檔案，重新載入或關閉分頁即清除。" : "離開閱讀器後需重新選擇。"}請勿選用載有個人資料的保單。</p>
  </section></div>;
}
