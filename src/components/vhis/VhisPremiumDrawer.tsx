import { officialOnly } from "@/lib/pdf-delivery";
import { officialPdfSource } from "@/lib/pdf-sources";
import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { ExternalLink, FileText } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import PdfToolbar from "@/components/documents/PdfToolbar";
import { sourceHref, sourceTarget } from "@/lib/pdf-evidence";
import { usePremiumProofs } from "@/hooks/use-premium-proofs";
import { entryGroups, premiumAnchor } from "@/lib/vhis-premium-anchors";
import { money } from "@/lib/vhis-premium";
import { StandardRateDifference } from "./StandardRateDifference";
import type { WordingAnchor } from "@/lib/vhis-wording";
import { getLenis } from "@/lib/lenis";

const PdfEvidenceViewer = lazy(() => import("@/components/documents/PdfEvidenceViewer"));
const PREVIEW_BYTE_LIMIT = 16 * 1024 * 1024;

export interface VhisPremiumSource {
  url: string;
  name: string;
  cert: string;
  registryUrl: string;
  historicalNotice?: string;
  /** Set by product examples that specify a printed age rather than the applicant's age. */
  tableAge?: boolean;
  wording?: WordingAnchor;
}

export default function VhisPremiumDrawer({ source, age, onClose, restoreFocus }: {
  source: VhisPremiumSource | null;
  age: number;
  onClose: () => void;
  restoreFocus: () => void;
}) {
  const wording = source?.wording;
  const { pending, proofs } = usePremiumProofs(wording ? undefined : source?.cert);
  const first = source && !wording && source.registryUrl === source.url
    ? premiumAnchor(proofs, source.cert, source.url, age) : null;
  const groups = entryGroups(first ?? undefined).filter(band => age >= band.start);
  const [entryChoice, setEntryChoice] = useState<{ source: VhisPremiumSource; age: number; group: number }>();
  const group = entryChoice && entryChoice.source === source && entryChoice.age === age
    ? entryChoice.group : groups.length;
  const [monthlyChoice, setMonthlyChoice] = useState<{ source: VhisPremiumSource; age: number }>();
  const monthly = (first?.monthly || first?.format === "entry-pairs-age-last") && source
    ? premiumAnchor(proofs, source.cert, source.url, age, undefined, group, true) : null;
  const selectedMonthly = monthly && monthlyChoice?.source === source && monthlyChoice?.age === age;
  const [riderChoice, setRiderChoice] = useState<{ source: VhisPremiumSource; age: number }>();
  const rider = first?.riderAnchor ?? null;
  const selectedRider = rider && riderChoice?.source === source && riderChoice?.age === age;
  const [alternate, setAlternate] = useState<{ source: VhisPremiumSource; age: number }>();
  const nextBirthday = first?.nearestBirthday && source && !source.tableAge
    ? premiumAnchor(proofs, source.cert, source.url, age + 1) : null;
  const alternateAnchor = first?.smokerAnchor ?? nextBirthday;
  const selectedAlternate = alternateAnchor && alternate?.source === source && alternate.age === age;
  const anchor = selectedAlternate ? alternateAnchor : selectedRider ? rider : selectedMonthly ? monthly : group && source
    ? premiumAnchor(proofs, source.cert, source.url, age, undefined, group) : first;
  const conflict = anchor?.conflict;
  const marker = wording ?? anchor;
  const target = sourceTarget(source?.url);
  const registryPreview = target && source?.url === source?.registryUrl && !target.local &&
    new URL(target.url).origin === "https://www.vhis.gov.hk" &&
    /\.pdf$/i.test(new URL(target.url).pathname);
  const proxyUrl = registryPreview && source ? `/api/vhis-premium/${encodeURIComponent(source.cert)}` : null;
  const previewUrl = marker?.localUrl ?? (target?.local ? target.url : officialOnly ? null : proxyUrl);
  const mapped = previewUrl ? officialPdfSource(marker?.page ? `${previewUrl}#page=${marker.page}` : previewUrl) : null;
  const directOfficial = marker?.officialUrl ?? (!target?.local ? source?.url : undefined);
  const href = officialOnly ? (mapped?.url ?? sourceHref(directOfficial, marker?.page)) : sourceHref(anchor?.officialUrl ?? source?.url, marker?.page);
  const officialIsPage = mapped ? mapped.sourcePageOnly : !!href && !/\.pdf(?:#|\?|$)/i.test(href);

  const loadLivePdf = useCallback(async (signal: AbortSignal) => {
    if (!proxyUrl) throw new Error("呢個來源未有站內 PDF 預覽。");
    const response = await fetch(proxyUrl, { signal, mode: "same-origin", credentials: "omit", redirect: "error" });
    if (!response.ok || response.headers.get("content-type")?.split(";")[0] !== "application/pdf" ||
        Number(response.headers.get("content-length")) > PREVIEW_BYTE_LIMIT) {
      throw new Error("暫時未能載入官方保費表。請用上方連結開啟官方原檔。");
    }
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.byteLength > PREVIEW_BYTE_LIMIT || new TextDecoder().decode(bytes.subarray(0, 5)) !== "%PDF-") {
      throw new Error("未能讀取 PDF 格式。請用上方連結開啟官方原檔。");
    }
    return bytes;
  }, [proxyUrl]);

  const open = source !== null;
  useEffect(() => {
    if (!open) return;
    const lenis = getLenis();
    const wasStopped = lenis?.isStopped;
    lenis?.stop();
    return () => { if (!wasStopped) lenis?.start(); };
  }, [open]);

  const actions = href ? (
    <a href={href} target="_blank" rel="noopener noreferrer"
      className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-jade hover:bg-paper-2">
      {officialOnly && officialIsPage ? "開啟官方來源頁" : "開啟官方原檔"} <ExternalLink size={13} aria-hidden="true" />
      <span className="sr-only">（新分頁）</span>
    </a>
  ) : undefined;

  return (
    <Sheet open={open} onOpenChange={next => { if (!next) onClose(); }}>
      <SheetContent side="right" className="z-[90] flex h-full w-full flex-col gap-0 overflow-hidden bg-paper p-0 sm:max-w-3xl lg:max-w-5xl" data-lenis-prevent
        onCloseAutoFocus={event => { event.preventDefault(); restoreFocus(); }}>
        <SheetHeader className="shrink-0 gap-1 border-b px-3 py-2 pr-10 text-left sm:px-4 sm:pr-12">
          <SheetTitle className="flex items-start gap-2 font-serif"><FileText size={18} className="mt-0.5 shrink-0" aria-hidden="true" />{wording ? "條款及保障" : source?.historicalNotice ? "官方保費表（歷史資料）" : "官方保費表"}</SheetTitle>
          <SheetDescription className="text-sm leading-snug text-ink-soft">{source?.name} · {source?.cert}</SheetDescription>
          {source?.historicalNotice && <p className="text-xs leading-relaxed text-amber">{source.historicalNotice}</p>}
          {wording && <p className="text-sm font-semibold text-ink">{wording.caption}</p>}
        </SheetHeader>
        {anchor && (
          <div className="shrink-0 border-b px-4 py-1.5 text-xs leading-relaxed text-ink-soft">
            {source && alternateAnchor && (
              <div className="mb-1 flex items-center gap-1" role="group" aria-label={nextBirthday ? "最接近生日年齡" : "保費表吸煙習慣"}>
                {nextBirthday && "最接近生日"}
                {(nextBirthday ? [age + " 歲", age + 1 + " 歲"] : ["非吸煙者", "吸煙者"]).map((label, i) => (
                  <button key={label} type="button" aria-pressed={Boolean(selectedAlternate) === Boolean(i)}
                    className="min-h-9 rounded-lg border border-line px-3 font-semibold aria-pressed:bg-ink aria-pressed:text-paper"
                    onClick={() => setAlternate(i ? { source, age } : undefined)}>{label}</button>
                ))}
              </div>
            )}
            {source && rider && <div className="mb-1 flex gap-1" role="group" aria-label="保費表保單形式">
              {["基本計劃", "附加契約"].map((label, i) => <button type="button" key={label}
                className="min-h-9 rounded-lg border border-line px-3 font-semibold aria-pressed:bg-ink aria-pressed:text-paper"
                aria-pressed={Boolean(selectedRider) === Boolean(i)}
                onClick={() => setRiderChoice(i ? { source, age } : undefined)}>{label}</button>)}
            </div>}
            {source && monthly && <div className="mb-1 flex gap-1" role="group" aria-label="保費表繳費方式">
              {["年繳", "月繳"].map((label, i) => <button type="button" key={label}
                className="min-h-9 rounded-lg border border-line px-3 font-semibold aria-pressed:bg-ink aria-pressed:text-paper"
                aria-pressed={Boolean(selectedMonthly) === Boolean(i)}
                onClick={() => setMonthlyChoice(i ? { source, age } : undefined)}>{label}</button>)}
            </div>}
            {source && groups.length > 0 && first?.laterEntry && (
              <div role="group" aria-label="保單生效年齡" className="mb-1 flex flex-wrap items-center gap-1">
                生效時年齡
                {[`0–${first.laterEntry.start - 1} 歲`, ...groups.map(b => `${b.start}–${b.lastEntry} 歲`)].map((label, i) =>
                  <button type="button" key={label} aria-pressed={group === i}
                    className="min-h-9 rounded-lg border border-line px-2 font-semibold aria-pressed:bg-ink aria-pressed:text-paper"
                    onClick={() => setEntryChoice({ source, age, group: i })}>{label}</button>)}
                {(group === 0 || first.renewalOnly || age > groups[group - 1].lastEntry) && <strong>只限續保</strong>}
              </div>
            )}
            <p>{(anchor.renewalOnly || (nextBirthday && age > (anchor.lastApplicationAge ?? 99))) && !groups.length && <strong>只限續保 · </strong>}{anchor.format.startsWith("next-birthday-") && `實歲 ${age} 歲 · 下次生日 `}{anchor.ageLabel} 歲{anchor.period === "annual" ? "年繳" : "月繳"}標準保費 · {anchor.effectiveDate ? anchor.effectiveDate + " 起" : "保費表未列生效日"}
              {anchor.format.startsWith("aia-") && anchor.rates && anchor.rates.length > 1 && "；表格分基本計劃及附加契約，並不包括徵費。"}
              {anchor.scope && ` · ${anchor.scope}`}</p>
            {conflict?.ages.includes(age) && <p className="font-semibold text-amber">
              以下為政府表；<a className="underline" target="_blank" rel="noopener noreferrer"
                href={sourceHref(conflict.source, conflict.pages[group]) ?? undefined}>公司表年繳 {money(conflict.annual[group], anchor.currency)}</a>，兩表不符，實際續保費須向公司確認。
            </p>}
            {anchor.rates?.length === 1 && <p className="font-semibold tabular-nums text-ink">
              {anchor.smokingClass && (anchor.smokingClass === "smoker" ? "吸煙者 · " : "非吸煙者 · ")}{anchor.period === "monthly" ? "標準月費" : anchor.format === "aia-renewal" ? "續保年費" : "標準年費"} {anchor.rates[0]}{"monthlyRate" in anchor && anchor.monthlyRate ? ` ／ 月繳 ${anchor.monthlyRate}` : ""}（未計徵費）
            </p>}
            {anchor.rates?.length === 2 && <p className="font-semibold tabular-nums text-ink">
              {anchor.format === "entry-sex-annual-monthly" ? "所選級別年繳：" : anchor.policyForm === "rider" ? "附加契約：" : anchor.policyForm === "basic" ? "基本計劃：" : null}
              {anchor.bySmoking ? <>非吸煙者 {anchor.rates[0]} ／ 吸煙者 {anchor.rates[1]}</> :
                "bySex" in anchor && anchor.bySex
                ? <>{source?.historicalNotice && "舊表："}{"smokerRates" in anchor && "非吸煙者："}男 {anchor.rates[0]} ／ 女 {anchor.rates[1]}</>
                : <>基本計劃 {anchor.rates[0]} ／ 附加契約 {anchor.rates[1]}</>}
            </p>}
            {"monthlyRates" in anchor && Array.isArray(anchor.monthlyRates) && <p className="font-semibold tabular-nums text-ink">
              月繳：男 {anchor.monthlyRates[0]} ／ 女 {anchor.monthlyRates[1]}
            </p>}
            {source && <StandardRateDifference cert={source.cert} age={age} />}
            {"smokerRates" in anchor && Array.isArray(anchor.smokerRates) && <p className="font-semibold tabular-nums text-ink">
              吸煙者：男 {anchor.smokerRates[0]} ／ 女 {anchor.smokerRates[1]}
            </p>}
            {anchor.rates?.length === 4 && <div className="flex flex-wrap gap-x-5 font-semibold tabular-nums text-ink">
              <span>基本計劃{anchor.basicRenewalOnly && "（只供續保）"} 男 {anchor.rates[0]} ／ 女 {anchor.rates[1]}</span>
              <span>附加契約 男 {anchor.rates[2]} ／ 女 {anchor.rates[3]}</span>
            </div>}
          </div>
        )}
        {pending ? <p role="status" className="p-6">核對保費表版本…</p> : previewUrl ? (
          <Suspense fallback={<><PdfToolbar actions={actions} /><p role="status" className="p-6">正在載入 PDF 閱讀器…</p></>}>
            <PdfEvidenceViewer url={previewUrl} page={marker?.page ?? target?.page ?? 1}
              quote={marker?.quote} highlightSegments={marker?.selection} highlightVerified={!!marker} documentMode={!marker}
              loadPdfBytes={!officialOnly && !marker && proxyUrl ? loadLivePdf : undefined} toolbarActions={actions}
              officialOnly={officialOnly} officialUrl={href ?? undefined} sourcePageOnly={officialIsPage} showOfficialLink={!href} />
          </Suspense>
        ) : (
          <>
            {actions && <PdfToolbar actions={actions} />}
            <p role="status" className="p-6 text-ink-soft">
              {href ? "呢個來源未有站內 PDF 預覽。請用上方連結核對官方原檔。" : "未有有效嘅官方來源連結，未能預覽。"}
            </p>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
