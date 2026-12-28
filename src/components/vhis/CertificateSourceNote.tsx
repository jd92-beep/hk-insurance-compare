import { AIA_DEDUCTIBLE_CONFLICT as aia } from "@/lib/vhis-aia-conflicts";
import { Link } from "react-router";
import { useProduct } from "@/providers/InsuranceDataProvider";
import { chubbPolicyReferences } from "@/lib/chubb-policy-notes";

function ChubbSourceNote({ cert }: { cert: string }) {
  const refs = chubbPolicyReferences(useProduct("medical-chubb-life"));
  const supplement = refs?.get(cert);
  const style = "font-semibold text-jade underline";
  if (supplement) return (
    <Link to={supplement} className={style + " mt-1 block text-xs"}>
      公司補充條款：醫院定義（2023-04-01）
    </Link>
  );
  if (cert !== "F00027-01-000-03") return null;
  return <ChubbHomeCareNote refs={refs} />;
}

export function ChubbHomeCareNote({ refs }: { refs?: ReadonlyMap<string, string> }) {
  const homeCare = refs?.get("homeCare"), brochure = refs?.get("brochure");
  const english = refs?.get("homeCareEnglish"), language = refs?.get("languageRule");
  const sampleEnglish = refs?.get("sampleEnglish"), sampleChinese = refs?.get("sampleChinese");
  const style = "font-semibold text-jade underline";
  if (!homeCare || !brochure) return null;
  if (english && language && sampleEnglish && sampleChinese) return <span role="note" className="mt-1 block max-w-72 whitespace-normal text-xs font-normal leading-relaxed text-ink-soft">
    居家看護：<Link to={homeCare} className={style}>政府中文條款</Link>未列年度次數，
    <Link to={english} className={style}>英文條款</Link>及<Link to={brochure} className={style}>小冊</Link>列每年 30 次；
    公司樣本<Link to={sampleChinese} className={style}>中文</Link>、<Link to={sampleEnglish} className={style}>英文</Link>亦有差異。
    <Link to={language} className={style}>語言條款</Link>列中英同等效力及歧義採有利保單持有人解釋；不能推定不限次數，請向公司確認個別保單。
  </span>;
  return <span role="note" className="mt-1 block max-w-72 whitespace-normal text-xs font-normal leading-relaxed text-ink-soft">
    居家看護：<Link to={brochure} className={style}>小冊</Link>列每年 30 次，
    <Link to={homeCare} className={style}>此級中文條款</Link>未列年度次數，須先向公司確認。
  </span>;
}

/** Keep a source discrepancy next to the exact affected level, never series-wide. */
export default function CertificateSourceNote({ cert, age, effectiveDate }: {
  cert: string;
  age?: number;
  effectiveDate?: string | null;
}) {
  if (cert === "S00017-01-000-02" || cert === "F00048-01-001-02") {
    const standard = cert.startsWith("S");
    return (
      <span role="note" className="mt-1 block max-w-72 whitespace-normal text-xs font-normal leading-relaxed text-ink-soft">
        本表採用政府登記版本。2026-12-28 核對時，<a className="font-semibold text-jade underline" target="_blank" rel="noopener noreferrer"
          href={standard ? "https://www.libertyinternational.com/hk-zh/vhis-standard" : "https://www.libertyinternational.com/hk-zh/vhis-flexi"}>
          利寶條款下載頁</a>{standard
          ? "連到尾碼 -000-01，並非本表嘅 -000-02。"
          : "「升級，包括附加醫療保障」連到尾碼 -000-02，不含本表 -001-02 嘅附加醫療。"}
        請對照自己保單編號。
      </span>
    );
  }
  if (cert === "F00046-01-000-02" && effectiveDate === "2026-11-01") return (
    <span role="note" className="mt-1 block max-w-72 whitespace-normal text-xs font-normal leading-relaxed text-ink-soft">
      2026-12-28 核對時，<a className="font-semibold text-jade underline" target="_blank" rel="noopener noreferrer"
        href="https://www.libertyinternational.com/hk-zh/vhis-flexi">利寶中文頁</a>仍連至尊尚舊費表（2021-07-01）。
      本表採用政府及<a className="font-semibold text-jade underline" target="_blank" rel="noopener noreferrer"
        href="https://www.libertyinternational.com/get-document/a77dbf7c-7248-436c-9501-ca0726989c11">公司英文費表</a>一致嘅年費（2026-11-01 生效）。
    </span>
  );
  if (age === 30 && effectiveDate === "2026-11-30" &&
      (cert === "S00042-01-000-02" || /^F00076-0[12]-000-02$/.test(cert))) return (
    <span role="note" className="mt-1 block max-w-72 whitespace-normal text-xs font-normal leading-relaxed text-ink-soft">
      <a className="font-semibold text-jade underline" target="_blank" rel="noopener noreferrer"
        href="https://www.hangseng.com/zh-hk/personal/insurance-mpf/medical-critical-illness/vhis/">恒生比較頁</a>
      嘅 30 歲年費例子較低（2026-12-28 核對）。本表採用 2026-11-30 生效嘅標準保費。
    </span>
  );
  if (cert === "F00027-01-000-03" || /^F0005[56]-/.test(cert)) return <ChubbSourceNote cert={cert} />;
  if (cert === "S00040-01-000-02" || /^F00042-0[123]-000-02$/.test(cert)) return (
    <span role="note" className="mt-1 block max-w-72 whitespace-normal text-xs font-normal leading-relaxed text-ink-soft">
      投保年齡：
      <a className="font-semibold text-jade underline" target="_blank" rel="noopener noreferrer"
        href={"https://www.wli.com.hk/productWellProtectVHIS" + (cert.startsWith("S") ? "S" : "F") + ".jhtml"}>產品頁</a>
      列 18–60 歲，
      <a className="font-semibold text-jade underline" target="_blank" rel="noopener noreferrer"
        href="https://secure2.wli.com.hk/insurance/publish/shopMall/tc/vhisDetail.html?refco=WL-PG">投保平台</a>
      列 15 日至 80 歲（網上須滿 18 歲）。請按渠道確認，費表不代表可投保。
    </span>
  );
  if (cert === "S00015-01-000-02") return (
    <Link to="/vhis?cert=S00044" className="mt-1 block text-xs font-semibold text-jade underline">
      查現行 S00044 條款及保費
    </Link>
  );
  if (cert === "S00030-01-000-02" || /^F00033-0[12]-00[01]-02$/.test(cert)) {
    return <a className="mt-1 block text-xs font-semibold text-jade underline"
      href="https://commercial.allianz.com/content/dam/onemarketing/commercial/commercial/countries/hong-kong/AGCS-Hong-Kong-Cessation-Registration-Status-VHIS-Provider.pdf"
      target="_blank" rel="noopener noreferrer">安聯終止註冊通知</a>;
  }
  if (cert === "S00045-01-000-01") return (
    <a className="mt-1 block text-xs font-semibold text-jade underline"
      href="https://bank.za.group/agreement/html/zh_HK/1002538"
      target="_blank" rel="noopener noreferrer">ZA 停售及續保通知</a>
  );
  if (cert !== aia.cert) return null;
  return (
    <span role="note" className="mt-1 block max-w-72 whitespace-normal text-xs font-normal leading-relaxed text-ink-soft">
      自付費按
      <a href={aia.approved}
        className="font-semibold text-jade underline" target="_blank" rel="noopener noreferrer">認可條款第 44 頁</a>
      列 US$3,125。
      <a href={aia.zh}
        className="font-semibold text-jade underline" target="_blank" rel="noopener noreferrer">AIA 中文網頁</a>
      另列 US$3,150，
      <a href={aia.en}
        className="font-semibold text-jade underline" target="_blank" rel="noopener noreferrer">AIA 英文網頁</a>
      列 US$3,125（{aia.checked} 查閱），投保前請向 AIA 確認。
    </span>
  );
}
