import { useState } from "react";
import type { Product } from "@/types/insurance";
import type { EvidenceEntry } from "@/lib/pdf-evidence";
import { externalPageCue } from "@/lib/external-page-cue";

export default function ExternalPageCue({ entry, availability }: { entry?: EvidenceEntry; availability?: Product["record_status"] }) {
  const [status, setStatus] = useState("");
  const cue = externalPageCue(entry);
  if (!entry) return null;
  // A page-less source only has a saved text extract. Never suggest the live
  // page is unchanged, that a PDF was opened, or that the extract is a quote for sale.
  if (!cue && entry.kind !== "source" && entry.url.startsWith("https://") && entry.page === null && entry.quote.trim()) {
    const historic = availability === "archived" || availability === "discontinued";
    return (
      <section data-external-extract className="mx-auto w-full max-w-xl rounded-xl border border-line bg-paper-2 p-4 text-left text-sm">
        <h3 className="font-bold text-ink">{historic ? "歷史資料摘錄" : "收錄資料摘錄"}</h3>
        <blockquote className="my-3 select-text break-words border-l-2 border-jade pl-3 font-medium text-ink">{entry.quote}</blockquote>
        <p className="text-ink-soft">{historic ? "只供查閱舊資料，唔代表現行條款或報價。" : "來源內容可能已經更改，請按計劃同版本核對。"}</p>
      </section>
    );
  }
  if (!cue) return null;
  const { heading } = cue;
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setStatus("已複製");
    } catch {
      setStatus("請選取上面字句複製");
    }
  }
  return (
    <section data-external-cue className="mx-auto w-full max-w-xl rounded-xl border border-line bg-paper-2 p-4 text-left text-sm">
      <h3 className="font-bold text-ink">原文位置 · 第 {entry.page} 頁</h3>
      <p className="mt-1 text-ink-soft">按 {cue.asOf} 收錄嘅官方文件文字核對。打開原檔後，可搜尋以下字句：</p>
      {cue.occurrence && <p className="mt-2 font-semibold text-ink">本頁有重複字句，請核對第 {cue.occurrence} 處。</p>}
      {cue.treatmentTable && <p className="mt-2 font-semibold text-ink">
        項目後依次係註腳編號、每日次數、每次上限同每年上限。數字分屬唔同欄位。
      </p>}
      <blockquote className="my-3 select-all break-words border-l-2 border-jade pl-3 font-medium text-ink">{cue.phrase}</blockquote>
      <button type="button" className="min-h-10 rounded-lg border border-line bg-paper px-3 font-bold text-jade"
        onClick={() => copy(cue.phrase)}>複製搜尋字句</button>
      {heading && <div className="mt-2">
        <p className="text-ink-soft">如果 PDF 分欄令搜尋搵唔到，試下只搵項目名稱。</p>
        <button type="button" className="min-h-10 select-all break-words font-bold text-jade underline"
          onClick={() => copy(heading)}>複製項目名稱：{heading}</button>
      </div>}
      <span role="status" className="ml-2 text-ink-soft">{status}</span>
    </section>
  );
}
