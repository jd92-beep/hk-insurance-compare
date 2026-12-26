import { AIA_RENEWAL_CONFLICT as conflict } from "@/lib/vhis-aia-conflicts";

export default function RenewalSourceNote({ certs }: { certs: string[] }) {
  const sources = conflict.sources.filter(({ code, revision }) =>
    certs.some(cert => cert === code || Array.from({ length: 6 }, (_, i) => code + "-0" + (i+1) + "-000-" + revision).includes(cert)));
  if (!sources.length) return null;
  return (
    <span role="note" className="mt-1 block w-full whitespace-normal text-xs font-normal leading-relaxed text-ink-soft">
      <a href={conflict.registry} className="font-semibold text-jade underline"
        target="_blank" rel="noopener noreferrer">政府名冊</a>及保費表第 3 頁列明只供續保。AIA 契約下載頁
      {sources.map(({ code, url }) => <a key={code} href={url} target="_blank" rel="noopener noreferrer"
        className="mx-1 font-semibold text-jade underline">{code}</a>)}
      另標示適用於新申請（{conflict.checked} 查閱）。新單資格須向 AIA 確認，以上並非新單報價。
    </span>
  );
}
