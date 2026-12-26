import { useEffect, useState } from "react";
import type { PremiumProofs } from "@/lib/vhis-premium-anchors";

const proofFiles = import.meta.glob<PremiumProofs>("../lib/generated/vhis-anchors/*.json", { import: "default" });

export function usePremiumProofs(cert?: string) {
  const base = cert?.split("-")[0];
  const load = base ? proofFiles[`../lib/generated/vhis-anchors/${base}.json`] : undefined;
  const [result, setResult] = useState<{ base: string; proofs?: PremiumProofs }>();
  useEffect(() => {
    if (!base || !load) return;
    let active = true;
    load().then(proofs => { if (active) setResult({ base, proofs }); })
      .catch(() => { if (active) setResult({ base }); });
    return () => { active = false; };
  }, [base, load]);
  return { pending: Boolean(load && base !== result?.base), proofs: base === result?.base ? result?.proofs : undefined };
}
