import { Link } from "react-router";
import { useCategories, useInsuranceData, useInsurers, useProductDirectory } from "@/providers/InsuranceDataProvider";
import { FULL_VERSION_STRING } from "@/lib/version";
import { PHOTO_CREDITS } from "@/lib/landing-photos";

const tools = [
  ["/compare", "比較工具"], ["/favorites", "我的最愛"], ["/insurers", "保險公司名錄"],
  ["/vhis", "自願醫保名單"], ["/guides", "投保指南"], ["/documents", "PDF 中心"],
  ["/data-quality", "資料核查"], ["/about", "關於數據"],
];

export default function Footer() {
  const categories = useCategories();
  const { generatedAt, directory: data } = useInsuranceData();
  const insurers = useInsurers();
  const products = useProductDirectory();
  return (
    <footer className="bg-ink text-sm leading-relaxed text-slate-200">
      <div className="site-container">
        <div className="grid gap-10 py-12 md:grid-cols-[1fr_1.5fr_1fr]">
          <div>
            <Link to="/" className="inline-flex items-center gap-2 text-xl font-bold text-white">
              <img src="/brand/logo-mark-sm.png" alt="" width={36} height={36} />保險明選
            </Link>
            <p className="mt-4">整理香港保險公開資料，<br />提供資料比較，唔提供個人投保建議。</p>
            <Link to="/about#disclosure" className="inline-flex min-h-11 items-center font-bold text-white underline underline-offset-4">收費及利益披露</Link>
            {data && <p className="mt-4">{insurers.length} 間公司，{products.length} 份產品檔案<br />目錄整理日期：{generatedAt}<br />個別核對日期見產品頁。</p>}
          </div>
          <nav aria-label="頁尾保險類別">
            <Link className="font-bold text-white hover:underline" to="/categories">全部保險類別</Link>
            <ul className="mt-3 grid grid-cols-2 gap-x-4">
              {categories.map(c => <li key={c.id}><Link to={"/category/" + c.id} className="block py-1.5 hover:underline">{c.name_zh}</Link></li>)}
            </ul>
          </nav>
          <nav aria-label="頁尾工具">
            <p className="font-bold text-white">工具同資源</p>
            <ul className="mt-3 grid grid-cols-2 gap-x-4">
              {tools.map(([to, title]) => <li key={to}><Link to={to} className="block py-1.5 hover:underline">{title}</Link></li>)}
            </ul>
          </nav>
        </div>
        <div className="border-t border-white/20 py-6">
          <p>本網站資料僅供參考，唔構成投保建議。保障、保費及條款以保險公司官方文件為準。投保前請向持牌保險中介人或保險公司查詢。{" "}
            <Link to="/about#disclaimer" className="text-white underline underline-offset-4">完整免責聲明</Link>
          </p>
          <div className="mt-5 flex flex-wrap justify-between gap-3">
            <details className="max-w-prose"><summary className="cursor-pointer">插畫創作及造型參考</summary>
              <p className="mt-2">香港健康生活主題同離島場景由 AI 創作，寫實風格圖片並非實地拍攝。{PHOTO_CREDITS.join(" ")}</p>
            </details>
            <span>{FULL_VERSION_STRING}</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
