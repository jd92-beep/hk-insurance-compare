import source from "@/lib/vhis-attribution.json";

const links = [
  [source.plans, "認可產品名單"],
  [source.rates, "標準保費數據集"],
  [source.terms, "資料一線通使用條款"],
  [source.notice, "自願醫保重要告示"],
];

export default function DataCredits() {
  return (
    <div className="mt-4 space-y-2 text-sm leading-relaxed text-ink-soft">
      <p>{source.credit}本站嘅整理同計算唔代表政府或保險公司認可。</p>
      <div className="flex flex-wrap gap-x-4 gap-y-2">
        {links.map(([url, name]) => (
          <a key={url} href={url} target="_blank" rel="noopener noreferrer" className="font-semibold text-jade underline underline-offset-4">{name}</a>
        ))}
      </div>
    </div>
  );
}
