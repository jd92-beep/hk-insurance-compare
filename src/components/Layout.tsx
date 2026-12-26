import { useReducedMotion } from "@/hooks/use-reduced-motion";
import PageErrorBoundary from "@/components/PageErrorBoundary";
import ReleaseNotice from "@/components/ReleaseNotice";
import { useInsuranceData } from "@/providers/InsuranceDataProvider";
import { Suspense, lazy, useEffect, useLayoutEffect, useState } from "react";
import { useLocation, useOutlet } from "react-router";
import { MotionConfig } from "framer-motion";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import CompareTray from "@/components/CompareTray";
import RoutePrefetch from "@/components/RoutePrefetch";
import { useCompare } from "@/providers/CompareProvider";
/** Search UI is idle-loaded; Cmd+K handler lives in SearchProvider. */
const SearchPalette = lazy(() => import("@/components/SearchPalette"));

type IdleHandle = number;
function scheduleIdle(cb: () => void): IdleHandle {
  if (typeof window.requestIdleCallback === "function") {
    return window.requestIdleCallback(() => cb(), { timeout: 1200 });
  }
  return window.setTimeout(cb, 200) as unknown as IdleHandle;
}
function cancelIdle(handle: IdleHandle): void {
  if (typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(handle);
  else window.clearTimeout(handle);
}

export default function Layout() {
  const location = useLocation();
  const reduced = useReducedMotion();
  const { directory: data, error, retry } = useInsuranceData();
  const outlet = useOutlet();
  const { items } = useCompare();
  const [paletteReady, setPaletteReady] = useState(false);
  const trayVisible = items.length > 0 && location.pathname !== "/compare";

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  useEffect(() => {
    const idle = scheduleIdle(() => setPaletteReady(true));
    return () => cancelIdle(idle);
  }, []);

  useEffect(() => {
    const path = location.pathname;
    const title = path.startsWith("/product/") ? data?.products.find(p => p.id === path.split("/")[2])?.product_name_zh
      : path.startsWith("/category/") ? data?.categories.find(c => c.id === path.split("/")[2])?.name_zh
      : path.startsWith("/insurers/") ? (() => {
          let key = path.slice("/insurers/".length);
          try { key = decodeURIComponent(key); } catch { /* keep raw */ }
          return data?.products.find(p => p.insurer === key)?.insurer_zh ?? key;
        })()
      : ({ "/": "香港保險比較", "/categories": "保險類別", "/travel/start": "幫我揀旅遊保險", "/favorites": "我的最愛", "/compare": "並排比較", "/documents": "PDF 中心", "/data-quality": "資料核查", "/insurers": "保險公司", "/guides": "投保指南", "/vhis": "自願醫保", "/about": "關於本站" } as Record<string,string>)[path];
    document.title = `${title || "保險資料"}｜保險明選`;
    document.documentElement.lang = "zh-Hant-HK";
  }, [location.pathname, data]);

  return <MotionConfig reducedMotion={reduced ? "always" : "never"}><div className="flex min-h-[100dvh] flex-col">
    <a href="#main-content" className="sr-only z-[100] rounded-full bg-paper p-4 focus:not-sr-only focus:fixed focus:left-4 focus:top-4">跳到主要內容</a>
    <Navbar key={location.pathname} />
    <ReleaseNotice />
    {error && <div role="alert" className="site-container relative z-10 mb-16 flex flex-wrap items-center gap-3 border-b border-amber py-3 text-sm"><span>{error}</span><button className="btn-ghost min-h-11" onClick={retry}>重試</button><button className="btn-ghost min-h-11" onClick={() => window.location.reload()}>重新整理網頁</button></div>}
    <main id="main-content" tabIndex={-1} className="relative min-w-0 flex-1 outline-none">
      <PageErrorBoundary key={location.pathname}>
        <Suspense fallback={<div role="status" className="site-container min-h-[50vh] py-20">正在載入頁面…</div>}>
          {outlet}
        </Suspense>
      </PageErrorBoundary>
    </main>
    <Footer />{trayVisible && <div aria-hidden="true" className="h-[104px]" />}<CompareTray />
    {paletteReady && (
      <Suspense fallback={null}>
        <SearchPalette />
      </Suspense>
    )}
    <RoutePrefetch />
  </div></MotionConfig>;
}
