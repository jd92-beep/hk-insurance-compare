/** Registry and rate tables agree on the scope of these rates. A contract selector
 * alone is not proof that the same rates are available for new applications. */
const discrepancies = [
  { code: "F00025", revision: "03", url: "https://www.aia.com.hk/zh-hk/tools/modal-pages/our-products/vhis-prime/vhis-prime-download-policy-contract.html" },
  { code: "F00053", revision: "02", url: "https://www.aia.com.hk/en/tools/modal-pages/vhis-privilege-download-policy-contract.html" },
  { code: "F00054", revision: "02", url: "https://www.aia.com.hk/zh-hk/tools/modal-pages/our-products/vhis-privilege-plus/vhis-privilege-plus-download-policy-contract.html" },
];

export default function RenewalSourceNote({ certs }: { certs: string[] }) {
  const sources = discrepancies.filter(({ code, revision }) =>
    certs.some(cert => cert === code || Array.from({ length: 6 }, (_, i) => code + "-0" + (i+1) + "-000-" + revision).includes(cert)));
  if (!sources.length) return null;
  return (
    <span role="note" className="mt-1 block w-full whitespace-normal text-xs font-normal leading-relaxed text-ink-soft">
      <a href="https://www.vhis.gov.hk/public/data/flexi-plans.csv" className="font-semibold text-jade underline"
        target="_blank" rel="noopener noreferrer">政府名冊</a>及保費表第 3 頁列明只供續保。AIA 契約下載頁
      {sources.map(({ code, url }) => <a key={code} href={url} target="_blank" rel="noopener noreferrer"
        className="mx-1 font-semibold text-jade underline">{code}</a>)}
      另標示適用於新申請（2026-12-19 查閱）。新單資格須向 AIA 確認，以上並非新單報價。
    </span>
  );
}
