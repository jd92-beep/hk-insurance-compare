import type { Product } from "@/types/insurance";
import { sharedCertifications } from "./shared-certification";

export default function SharedCertificationNotice({ products }: { products: readonly Product[] }) {
  const overlaps = sharedCertifications(products);
  if (!overlaps.length) return null;
  return <aside role="note" aria-label="認可產品重疊提示" className="my-4 rounded-xl border border-amber/30 bg-amber-wash px-4 py-3 text-sm leading-relaxed text-ink">
    <p className="font-bold">部分認可產品在多個檔案出現</p>
    <ul className="mt-1 space-y-1">
      {overlaps.map(({ code, products: matches }) => <li key={code}>
        <strong>{code}</strong>：{matches.map(p => p.name).join("；")}
      </li>)}
    </ul>
    <p className="mt-1">以上只指出相同認可編號，唔代表額外獨立保障；其他計劃、版本、級別及保費仍須分別核對。</p>
  </aside>;
}
