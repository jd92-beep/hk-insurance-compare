import { useEffect, useState } from "react";
import release from "virtual:catalogue-release";
import { BUILD_NUMBER } from "@/lib/version";

/** Recheck long-lived tabs on return, not on every render. The marker is an
 * update hint only: it cannot replace the pins compiled into the running app. */
export default function ReleaseNotice() {
  const [changed, setChanged] = useState(false);
  useEffect(() => {
    if (!import.meta.env.PROD || changed) return;
    let lastCheck = Date.now();
    let checking = false;
    const controller = new AbortController();
    const check = async (event: Event) => {
      if (checking || document.hidden) return;
      const restored = event.type === "pageshow" && (event as PageTransitionEvent).persisted;
      if (!restored && Date.now() - lastCheck < 5 * 60 * 1000) return;
      checking = true;
      lastCheck = Date.now();
      try {
        const result = await fetch("/release.json", {
          cache: "no-store", mode: "same-origin", redirect: "error", signal: controller.signal,
        });
        if (!result.ok || !result.headers.get("content-type")?.startsWith("application/json")) return;
        const marker = await result.json();
        if (!controller.signal.aborted && /^\d{8}\.\d+$/.test(marker.build) && /^[a-f0-9]{64}$/.test(marker.catalogue) &&
            (marker.build !== BUILD_NUMBER || marker.catalogue !== release.sourceSha256)) setChanged(true);
      } catch { /* Offline is not evidence of a new release. */ }
      finally { checking = false; }
    };
    window.addEventListener("pageshow", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      controller.abort();
      window.removeEventListener("pageshow", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [changed]);
  if (!changed) return null;
  return <div role="status" className="sticky top-16 z-30 border-b border-line bg-amber-wash text-ink">
    <div className="site-container flex flex-wrap items-center justify-between gap-x-3 py-1 text-sm">
      <span>網站版本已更新。呢個分頁仍顯示之前嘅資料，請重新整理再核對保障同保費。</span>
      <button type="button" className="min-h-11 font-bold text-jade underline"
        onClick={() => window.location.reload()}>重新整理網頁</button>
    </div>
  </div>;
}
