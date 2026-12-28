import CertificateSourceNote from "@/components/vhis/CertificateSourceNote";
import { useRef, useState } from "react";
import { useVhisRegistry } from "@/hooks/use-vhis-registry";
import { usePremiumProofs } from "@/hooks/use-premium-proofs";
import { entryGroupAt, premiumAnchor } from "@/lib/vhis-premium-anchors";
import { DEFAULT_AGE } from "@/lib/vhis-premium";
import VhisPremiumDrawer, { type VhisPremiumSource } from "./VhisPremiumDrawer";

/** Never infer a sex, a basic premium or an add-on price from the extrema of a range. */
export default function ReviewedPlanRates({ cert }: { cert: string }) {
  const { data } = useVhisRegistry();
  const { proofs } = usePremiumProofs(cert);
  const [source, setSource] = useState<VhisPremiumSource | null>(null);
  const [selectedAge, setSelectedAge] = useState<number>(DEFAULT_AGE);
  const trigger = useRef<HTMLButtonElement | null>(null);
  if (!data || !proofs) return null;
  const standard = data.standard_plans.find(row => row.cert_base === cert);
  const flexi = data.flexi_products.find(row => row.cert_base === cert);
  const levels = standard ? [standard] : flexi?.levels ?? [];
  // Switch only as a complete set. A missing row is not a zero price and
  // a different age must never inherit the previous rate's PDF marker.
  const eligible = levels.filter(level => level.status === "active" ||
    (level.status === "renewal-only" && proofs[level.cert_no]?.renewalOnly));
  const canSwitch = eligible.every(level =>
    [DEFAULT_AGE, 60].every(age => {
      const proof = premiumAnchor(proofs, level.cert_no, level.premium_doc_url, age, undefined,
        entryGroupAt(proofs[level.cert_no], age));
      return !!proof?.rates?.length;
    }));
  const age = canSwitch ? selectedAge : DEFAULT_AGE;
  const rows = eligible.flatMap(level => {
    const anchor = premiumAnchor(proofs, level.cert_no, level.premium_doc_url, age, undefined,
      entryGroupAt(proofs[level.cert_no], age));
    if (!anchor?.rates) return [];
    const prices = anchor.smokerAnchor?.rates ? [...anchor.rates, ...anchor.smokerAnchor.rates]
      : anchor.riderAnchor ? [...anchor.rates, ...anchor.riderAnchor.rates] : anchor.rates;
    return [{ level, anchor, prices,
      title: "level_zh" in level ? level.level_zh || level.level_en : level.name_zh }];
  });
  if (!rows.length) return null;
  const bySex = rows.some(row => row.prices.length === 4);
  const nextBirthday = rows.every(({ anchor }) => anchor.format.startsWith("next-birthday-"));
  const nearestBirthday = rows.every(({ anchor }) => anchor.nearestBirthday);
  const renewalSmoking = rows.every(({ anchor }) => anchor.format === "renewal-smoking-pages");
  const smoking = renewalSmoking || rows.every(({ anchor }) => anchor.bySmoking || anchor.smokerAnchor);
  const attainedInstalments = rows.every(({ anchor }) => anchor.format === "attained-annual-monthly");
  const attainedSmoking = rows.every(({ anchor }) => anchor.format === "attained-smoking-periods");
  const attainedAge = attainedSmoking || attainedInstalments || rows.every(({ anchor }) =>
    anchor.attainedAge || anchor.format.startsWith("attained-sun-") || anchor.format === "attained-sex-annual-monthly" ||
    anchor.format === "entry-sex-annual-monthly");
  const tableLength = canSwitch && (nearestBirthday || renewalSmoking || attainedAge || nextBirthday)
    ? Math.min(...rows.map(({ level }) => proofs[level.cert_no].rows.length)) : 0;
  const openEnded = rows.every(({ anchor }) => anchor.format === "attained-sun-triples");
  const ageText = (value: number) => String(value) + (openEnded && value === tableLength - 1 ? "+" : "");
  const maleFemale = !bySex && rows.every(({ anchor }) => "bySex" in anchor && anchor.bySex);
  const singleRate = rows.every(row => row.prices.length === 1);
  const period = rows.every(r => r.anchor.period === "annual") ? "年繳"
    : rows.every(r => r.anchor.period === "monthly") ? "月繳" : "";
  const headings = smoking ? ["非吸煙者", "吸煙者"] : singleRate ? [attainedInstalments ? "標準保費" : period + "保費"] : maleFemale ? ["男性", "女性"]
    : bySex ? ["基本計劃（男／女）", "附加契約（男／女）"] : ["基本計劃", "附加契約"];
  const notes = [...new Set(rows.map(row => row.anchor.scope).filter(Boolean))];

  return (
    <div className="mt-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-bold" aria-live="polite">{nextBirthday ? "實歲" : nearestBirthday ? "最接近生日年齡" : "保費表"} {ageText(age)} 歲{period}標準保費
          {nextBirthday && `（下次生日 ${age + 1} 歲）`}
          {(nearestBirthday || attainedAge || nextBirthday) && rows.every(({ anchor }) => anchor.renewalOnly) && "（只供續保）"}</p>
        {canSwitch && <div role="group" aria-label="保費表年齡" className="flex max-w-full flex-wrap items-center rounded-lg border border-line bg-paper p-1">
          {[DEFAULT_AGE, 60].map(value => <button type="button" key={value}
            className="min-h-10 rounded-md px-3 text-sm font-semibold text-ink aria-pressed:bg-ink aria-pressed:text-paper"
            aria-pressed={age === value} onClick={() => setSelectedAge(value)}>{value} 歲</button>)}
          {tableLength > 0 && <select aria-label={nearestBirthday ? "選擇保費表最接近生日年齡" : attainedAge || nextBirthday ? "選擇保費表實際年齡" : "選擇續保實際年齡"}
            className="min-h-10 rounded-md border-l border-line bg-paper px-2 text-sm" value={age}
            onChange={e => setSelectedAge(Number(e.target.value))}>
            {Array.from({ length: tableLength }, (_, value) =>
              <option key={value} value={value}>{ageText(value)} 歲</option>)}
          </select>}
        </div>}
      </div>
      <div role="region" aria-label="分級別及保單形式的標準保費" tabIndex={0}
        className="mt-2 overflow-x-auto rounded-lg border border-line bg-paper">
        <table className="w-full min-w-max border-collapse text-left text-sm">
          <thead className="bg-paper-2"><tr>
            {["級別／認可編號", ...headings, "保費表"].map(name =>
              <th key={name} scope="col" className="p-3">{name}</th>)}
          </tr></thead>
          <tbody>{rows.map(({ level, anchor, prices, title }) => (
            <tr key={level.cert_no} className="border-t border-line">
              <th scope="row" className="px-3 py-2">
                {!period && <strong className="mr-1">{anchor.period === "annual" ? "年繳" : "月繳"}</strong>}
                {level.status === "renewal-only" && <strong className="block text-xs text-amber">只供現有保單續保</strong>}
                {title}<span className="block text-xs font-normal text-ink-soft">{level.cert_no}</span>
                {anchor.policyForm === "rider" && <span className="block text-xs text-ink-soft">只列附加契約保費</span>}
                <CertificateSourceNote cert={level.cert_no} age={anchor.period === "annual" ? age : undefined} effectiveDate={anchor.effectiveDate} />
              </th>
              {attainedSmoking && prices.length === 1 ? <>
                <td className="px-3 py-2 tabular-nums">{prices[0]}</td>
                <td className="px-3 py-2 text-ink-soft">公司表未列</td>
              </> : renewalSmoking && !anchor.smokerAnchor ? <>
                <td className="px-3 py-2 tabular-nums">年繳 {prices[0]}<span className="block text-xs text-ink-soft">月繳 {anchor.monthlyRate}</span></td>
                <td className="px-3 py-2 text-ink-soft">原表未列</td>
              </> : prices.length === 1 ? <td className="px-3 py-2 tabular-nums" colSpan={headings.length}>
                {anchor.monthlyRate ? <>年繳 {prices[0]}<span className="block text-xs text-ink-soft">月繳 {anchor.monthlyRate}</span></> : prices[0]}
              </td> :
                bySex && prices.length === 2 && "bySex" in anchor && anchor.bySex ?
                anchor.policyForm ? (["basic", "rider"] as const).map(form =>
                  <td key={form} className="px-3 py-2 tabular-nums">{form === anchor.policyForm ?
                    <><span className="block">男 {prices[0]}</span><span className="block">女 {prices[1]}</span></>
                    : <span className="text-ink-soft">此表未列</span>}</td>) :
                  <td colSpan={2} className="px-3 py-2 tabular-nums">未分保單形式：男 {prices[0]} ／ 女 {prices[1]}</td>
                : prices.length === 2 ? prices.map((value, i) => <td key={i} className="px-3 py-2 tabular-nums">
                {anchor.smokerAnchor ? <>
                  <span className="block">年繳 {value}</span>
                  <span className="block text-xs text-ink-soft">月繳 {i ? anchor.smokerAnchor.monthlyRate : anchor.monthlyRate}</span>
                </> : "smokerRates" in anchor ? <>
                  <span className="block">非吸煙者 {value}</span>
                  {Array.isArray(anchor.smokerRates) && <span className="block">吸煙者 {anchor.smokerRates[i]}</span>}
                </> : "monthlyRates" in anchor && Array.isArray(anchor.monthlyRates) ? <>
                  <span className="block">年繳 {value}</span>
                  <span className="block text-xs text-ink-soft">月繳 {anchor.monthlyRates[i]}</span>
                </> : value}
              </td>) : [0, 2].map(i => <td key={i} className="px-3 py-2 tabular-nums">
                {i === 0 && anchor.basicRenewalOnly && <strong className="block text-xs text-amber">基本計劃只供續保</strong>}
                <span className="block">男 {prices[i]}</span><span className="block">女 {prices[i+1]}</span>
              </td>)}
              <td className="px-3 py-2">
                <button type="button" aria-haspopup="dialog" className="min-h-11 font-bold text-jade underline"
                  onClick={event => {
                    trigger.current = event.currentTarget;
                    setSource({ cert: level.cert_no, name: flexi ? `${flexi.name_zh} · ${title}` : title,
                      url: anchor.officialUrl, registryUrl: level.premium_doc_url, tableAge: true });
                  }}>官方表</button>
                <span className="block text-xs text-ink-soft">{anchor.effectiveDate ? anchor.effectiveDate + " 起" : "保費表未列生效日"}</span>
              </td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-ink-soft">
        {notes.join(" ")}
        {rows.every(r => r.anchor.format === "entry-sex-annual-monthly") && age >= 65 ?
          "此處列保單生效時 65–80 歲一組，較早投保請在官方表切換到 0–64 歲組查續保費。" :
          rows.some(r => r.anchor.laterEntry && r.level.status === "active") && "現售級別按所選年齡新投保列示，續保請按原保單生效時年齡查官方表。"}
        {rows.some(r => r.anchor.laterEntry && r.level.status === "renewal-only") && "停售級別只列現有保單續保費，請按保單生效時年齡查官方表。"}
        {rows.some(r => r.anchor.policyForm === "rider" || r.anchor.riderAnchor || r.prices.length === 4 || (r.prices.length === 2 && !r.anchor.bySex && !smoking)) && "附加契約須配搭合資格基本保單，表內未計該基本保單保費。"}
        以上為標準保費，不包括徵費、折扣或個別核保調整。
      </p>
      <VhisPremiumDrawer source={source} age={age} onClose={() => setSource(null)}
        restoreFocus={() => trigger.current?.focus()} />
    </div>
  );
}
