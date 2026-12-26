import { useRef, useState } from "react";
import { wordingAnchor } from "@/lib/vhis-wording";
import VhisPremiumDrawer, { type VhisPremiumSource } from "@/components/vhis/VhisPremiumDrawer";

// The representative price can be for level 04 even when level 01 is the
// first benefit on the product page. Bind both links to the same certificate.
export default function PricedVhisEvidence({ cert, name, tariff, policy }: {
  cert: string;
  name: string;
  tariff: string;
  policy?: string;
}) {
  const age = 30;
  const wording = policy ? wordingAnchor(cert, policy, undefined, age) : null;
  const [source, setSource] = useState<VhisPremiumSource | null>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const action = "min-h-11 font-bold text-jade underline underline-offset-4";
  return (
    <div className="mt-2 border-t border-dashed border-line pt-2 text-sm leading-relaxed text-ink-soft"
      data-priced-certificate={cert} onClick={e => e.stopPropagation()}>
      <p>{wording?.caption ?? "未有可配對此認可級別嘅保障摘要。"}</p>
      <div className="flex flex-wrap gap-x-4">
        <button className={action} type="button" aria-haspopup="dialog"
          onClick={e => {
            trigger.current = e.currentTarget;
            setSource({ cert, name, url: tariff, registryUrl: tariff, tableAge: true });
          }}>核對保費</button>
        {wording && <button className={action} type="button" aria-haspopup="dialog"
          onClick={e => {
            trigger.current = e.currentTarget;
            setSource({ cert, name, url: wording.officialUrl, registryUrl: tariff, wording });
          }}>核對保障</button>}
      </div>
      <VhisPremiumDrawer source={source} age={age} onClose={() => setSource(null)}
        restoreFocus={() => trigger.current?.focus()} />
    </div>
  );
}
