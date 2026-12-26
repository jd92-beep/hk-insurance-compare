/** Context from the regulator, not an extract from this product's contract. */
export default function CoolingOffNote() {
  return <aside aria-label="冷靜期一般指引" className="mt-3 rounded-lg border border-line bg-paper-2 px-3 py-3 text-sm leading-relaxed text-ink-soft">
    <p className="font-bold text-ink">冷靜期一般指引（並非此保單條文）</p>
    <p className="mt-1">保監局指引 29：就指引適用嘅新訂人壽保單，保單或冷靜期通知書交付予保單持有人或其指定代表，以較早者計，翌日起計 21 個曆日；如第 21 日唔係工作日，期間包括下一個工作日。</p>
    <p className="mt-1">指引不適用於按現有保單行使轉換權或為現有保單加入附加保障；個別合約權利須另核對。請核對適用範圍及最新指引。</p>
    <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
      <a className="font-semibold text-jade underline" href="https://www.ia.org.hk/tc/legislative_framework/files/GL29.pdf#page=6" target="_blank" rel="noopener noreferrer">保監局指引 29 第 4 節：適用範圍（外部 PDF）</a>
      <a className="font-semibold text-jade underline" href="https://www.ia.org.hk/tc/legislative_framework/files/GL29.pdf#page=7" target="_blank" rel="noopener noreferrer">保監局指引 29 第 5 節：冷靜期（外部 PDF）</a>
    </p>
  </aside>;
}
