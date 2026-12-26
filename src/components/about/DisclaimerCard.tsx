import { motion } from "framer-motion";
import { useInsuranceData } from "@/providers/InsuranceDataProvider";

const EASE_OUT_EXPO = [0.22, 1, 0.36, 1] as [number, number, number, number];

const CLAUSES = [
  "保費、保障同條款摘要只供比較。分銷商資料、第三方託管文件同歷史版本唔代表保險公司現行報價。",
  "快照日期以頁面為準；公司可隨時更新，本站唔保證即時、完整或準確。一切以官方最新文件及正式保單為準。",
  "本站提供資料整理及比較，唔提供個人投保建議。投保前請向持牌保險中介人或保險公司查詢，並細閱條款。",
  "保費例子只適用於列明嘅條件，唔係個人報價；相關渠道是否提供即時報價須另行確認。優惠須有來源、條件及有效日期先顯示。",
  "實際承保、保費及索償結果以適用保單及保險公司決定為準。",
];

/**
 * 完整免責聲明（about.md S4，#disclaimer 錨點——全站 DisclaimerBand 連結目標）：
 * amber-wash 大提示卡，左 6px amber 邊。
 */
export default function DisclaimerCard() {
  const { generatedAt } = useInsuranceData();

  return (
    <section id="disclaimer" className="scroll-mt-28 py-20 md:py-24">
      <div className="site-container">
        <motion.div
          initial={{ opacity: 0, y: 32 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-18% 0px" }}
          transition={{ duration: 0.7, ease: EASE_OUT_EXPO }}
          className="mx-auto max-w-[760px] rounded-[16px] border-l-[6px] border-amber bg-amber-wash p-8 md:p-12"
        >
          <h2 className="h3-style text-ink">免責聲明</h2>
          <div className="mt-6 flex flex-col gap-5">
            {CLAUSES.map((clause, i) => (
              <motion.p
                key={clause.slice(0, 12)}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-10% 0px" }}
                transition={{ duration: 0.5, delay: 0.15 + i * 0.06, ease: EASE_OUT_EXPO }}
                className="flex gap-3 text-[16px] leading-[1.8] text-ink"
              >
                <span className="mt-1 shrink-0 font-grotesk text-[13px] font-bold text-amber">
                  {String(i + 1).padStart(2, "0")}
                </span>
                {clause}
              </motion.p>
            ))}
          </div>
          <div
            className="mt-8 flex flex-wrap items-center gap-3 border-t pt-5"
            style={{ borderColor: "rgba(217,142,4,.28)" }}
          >
            <span className="chip bg-amber text-paper">目錄整理日期：{generatedAt}</span>
            <span className="text-small text-ink-soft">
              資料來源：政府、保險公司、分銷商及第三方公開資料
            </span>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
