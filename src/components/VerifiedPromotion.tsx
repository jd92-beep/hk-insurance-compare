import { Copy, ExternalLink } from "lucide-react";
import type { Product } from "@/types/insurance";
import { promoDisplay } from "@/lib/premium-display";
import { evidenceEntries, evidenceHref } from "@/lib/pdf-evidence";
import { publicSourceLink } from "@/lib/public-source-link";
import { usePolicyCalendar } from "@/hooks/use-policy-calendar";
import { copyTextToClipboard, toastPromoCopy } from "@/lib/ui-feedback";

/** Dated campaign terms only. No unverified strike-through prices or 'best deal' claims. */
export default function VerifiedPromotion({ product }: { product: Product }) {
  const today = usePolicyCalendar();
  const promo = today ? promoDisplay(product, new Date(`${today}T12:00:00+08:00`)) : null;
  if (!promo?.present) return null;
  const proofs = evidenceEntries(product).filter(e => e.kind === "citation" &&
    e.review && product.citations?.[e.index]?.claim_field === "promo" &&
    e.review.source.split("#")[0] === promo.sourceUrl?.split("#")[0]);
  // The tier table, deadlines and eligibility clauses may be on different pages.
  const proof = proofs[0];
  return <div className="min-w-0 break-words rounded-xl border border-amber/30 bg-amber/5 p-3 text-sm leading-relaxed" onClick={(event) => event.stopPropagation()}>
    <p className="font-bold text-ink">{promo.badgeLabel}</p>
    <p className="text-ink-soft">至 {promo.validUntil}（香港時間）</p>
    <details className="mt-1">
      <summary className="min-h-11 cursor-pointer content-center font-semibold text-jade">優惠條件及來源</summary>
      <div className="space-y-1.5 text-ink-soft">
        {promo.note?.split(/(?<=。)(?=\S)/u).map((line, i) => <p key={i}>{line}</p>)}
      </div>
      <div className="mt-2 flex flex-wrap gap-3">
        {promo.code && <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-line bg-paper px-3 font-semibold text-ink" onClick={() => {
          const code = promo.code!;
          void copyTextToClipboard(code).then((ok) => toastPromoCopy(ok, code));
        }}><Copy size={14} aria-hidden="true" />複製 {promo.code}</button>}
        {proofs.length > 1 ? (
          <details className="w-full min-w-0">
            <summary className="min-h-11 cursor-pointer content-center font-semibold text-jade">優惠來源紀錄（{proofs.length} 項）</summary>
            <ul className="divide-y divide-line">
              {proofs.map(entry => (
                <li key={entry.index}>
                  <a className="flex min-h-11 items-start gap-2 py-2 text-jade underline" href={evidenceHref(product.id, entry)} target="_blank" rel="noopener noreferrer">
                    <span className="shrink-0 font-semibold">p.{entry.page}</span>
                    <span className="min-w-0">{entry.item}<span className="sr-only">（新分頁）</span></span>
                    <ExternalLink className="mt-1 shrink-0" size={14} aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </details>
        ) : (
          <a className="inline-flex min-h-11 items-center gap-1 font-semibold text-jade underline" href={proof ? evidenceHref(product.id, proof) : publicSourceLink(promo.sourceUrl)?.url ?? `/documents?product=${encodeURIComponent(product.id)}`} target="_blank" rel="noopener noreferrer">優惠來源紀錄<span className="sr-only">（新分頁）</span><ExternalLink size={14} aria-hidden="true" /></a>
        )}
      </div>
    </details>
  </div>;
}
