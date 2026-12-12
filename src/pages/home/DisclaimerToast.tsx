import { useState } from "react";
import { Info, X } from "lucide-react";
import { Link } from "react-router";

const STORAGE_KEY = "ic-disclaimer-seen";

// Keep the first-visit notice in flow so it can never cover the comparison tray or controls.
export default function DisclaimerToast() {
  const [seen, setSeen] = useState(() => {
    try { return !!localStorage.getItem(STORAGE_KEY); } catch { return false; }
  });
  if (seen) return null;

  function dismiss() {
    setSeen(true);
    try { localStorage.setItem(STORAGE_KEY, "1"); } catch { /* private browsing */ }
  }

  return (
    <aside aria-label="免責聲明" className="bg-paper-2">
      <div className="site-container flex items-center justify-center gap-3 py-2 text-sm leading-relaxed text-ink-soft">
        <Info className="shrink-0" size={18} aria-hidden="true" />
        <p>資料只供參考，保障、保費及條款以保險公司官方文件為準。{" "}
          <Link to="/about#disclaimer" onClick={dismiss} className="whitespace-nowrap font-bold text-jade hover:underline">完整免責聲明</Link>
        </p>
        <button className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-white" type="button" onClick={dismiss} aria-label="關閉免責聲明">
          <X size={18} />
        </button>
      </div>
    </aside>
  );
}
