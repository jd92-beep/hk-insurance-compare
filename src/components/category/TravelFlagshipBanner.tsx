import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plane,
  Sparkles,
  Calculator,
  Lightbulb,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { cn } from "@/lib/utils";

const EASE_OUT_EXPO = [0.22, 1, 0.36, 1] as const;

interface TravelFlagshipBannerProps {
  productCount: number;
  premiumCount: number;
  onSelectProduct?: (productId: string) => void;
}

export default function TravelFlagshipBanner({
  productCount,
  premiumCount,
}: TravelFlagshipBannerProps) {
  const [showCalculator, setShowCalculator] = useState(false);

  const [tripsPerYear, setTripsPerYear] = useState(3);
  const [singleQuote, setSingleQuote] = useState("");
  const [annualQuote, setAnnualQuote] = useState("");
  const hasQuotes = singleQuote.trim() !== "" && annualQuote.trim() !== "" &&
    Number.isFinite(Number(singleQuote)) && Number.isFinite(Number(annualQuote)) &&
    Number(singleQuote) >= 0 && Number(annualQuote) >= 0;
  const singleTotal = Number(singleQuote) * tripsPerYear;
  const annualTotal = Number(annualQuote);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <motion.div
      className="mt-7 overflow-hidden rounded-[14px] border border-sky-500/30 bg-gradient-to-r from-[#0C1E3A] via-[#122B52] to-[#1A3B6E] p-6 text-white shadow-xl max-md:p-5"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, ease: EASE_OUT_EXPO, delay: 0.6 }}
    >
      {/* 頂部 Header */}
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sky-400/20 text-sky-300 ring-1 ring-sky-400/40">
            <Plane size={22} className="rotate-[-20deg]" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1 rounded bg-sky-400/20 px-2.5 py-0.5 font-grotesk text-[11px] font-black tracking-wider text-sky-300 ring-1 ring-sky-400/40">
                <Sparkles size={12} />
                TOP CATEGORY · 旗艦首選
              </span>
              <span className="font-serif text-[16px] font-bold text-white sm:text-[18px]">
                全港 {productCount} 大主流旅遊保險深度對比（{premiumCount} 款公開定價）
              </span>
            </div>
            <p className="mt-1.5 max-w-[46em] text-[13px] leading-relaxed text-sky-100/80">
              可按旅遊醫療、行李、活動及取消等需要比較；各計劃條款和文件版本仍須核實。
            </p>
          </div>
        </div>

        {/* 快捷操作按鈕組 */}
        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowCalculator(!showCalculator)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[13px] font-bold shadow-sm transition-all",
              showCalculator
                ? "bg-amber-400 text-amber-950 hover:bg-amber-300"
                : "bg-white/15 text-white hover:bg-white/25 ring-1 ring-white/25"
            )}
          >
            <Calculator size={14} />
            <span>單次 vs 全年報價計算</span>
            {showCalculator ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>

          <button
            type="button"
            onClick={() => scrollToSection("tips-section")}
            className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1.5 text-[13px] font-medium text-white ring-1 ring-white/20 transition-all hover:bg-white/20"
          >
            <Lightbulb size={14} className="text-amber-300" />
            <span>6 大避坑指南</span>
          </button>
        </div>
      </div>

      {/* 5 大特色快速標籤 */}
      <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-sky-400/20 pt-4 text-[12px]">
        <span className="font-bold text-sky-300">熱門考量：</span>
        <span className="inline-flex items-center gap-1 rounded-full bg-sky-950/60 px-3 py-1 text-sky-100 ring-1 ring-sky-400/30">
          🎿 滑雪・潛水業餘運動
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-sky-950/60 px-3 py-1 text-sky-100 ring-1 ring-sky-400/30">
          🚗 租車自負額限額
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-sky-950/60 px-3 py-1 text-sky-100 ring-1 ring-sky-400/30">
          📱 手機電腦保障條件
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-sky-950/60 px-3 py-1 text-sky-100 ring-1 ring-sky-400/30">
          🤷 任何原因取消 (CFAR)
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-sky-950/60 px-3 py-1 text-sky-100 ring-1 ring-sky-400/30">
          👵 長者小童保障限制
        </span>
      </div>

      <AnimatePresence>
        {showCalculator && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <div className="mt-5 rounded-[12px] border border-sky-400/30 bg-[#07152B]/90 p-5 max-md:p-4">
              <h3 className="font-sans text-[15px] font-bold text-white">按你取得的報價計算</h3>
              <p className="mt-2 text-sm text-sky-100">輸入同一受保人及保障條件的報價。此計算假設每次單程保費相同，只比較金額；保障、單次旅程期限、地域及不保事項可能不同。</p>
              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
                <label className="text-sm text-sky-100">一年旅程次數
                  <input type="number" min="1" max="100" step="1" value={tripsPerYear} onChange={e => setTripsPerYear(Math.max(1, Math.min(100, Math.trunc(Number(e.target.value) || 1))))} className="mt-1 block w-full rounded bg-white p-2 text-ink" />
                </label>
                <label className="text-sm text-sky-100">每次旅程報價（HK$）
                  <input type="number" min="0" step="any" value={singleQuote} onChange={e => setSingleQuote(e.target.value)} className="mt-1 block w-full rounded bg-white p-2 text-ink" />
                </label>
                <label className="text-sm text-sky-100">全年計劃報價（HK$）
                  <input type="number" min="0" step="any" value={annualQuote} onChange={e => setAnnualQuote(e.target.value)} className="mt-1 block w-full rounded bg-white p-2 text-ink" />
                </label>
              </div>
              <p className="mt-4 text-sm font-bold text-white" aria-live="polite">{hasQuotes ? `單次報價合計 HK$${singleTotal.toLocaleString()}；全年報價 HK$${annualTotal.toLocaleString()}。差額 HK$${Math.abs(singleTotal - annualTotal).toLocaleString()}。` : "輸入兩個有效報價後顯示計算結果。"}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
