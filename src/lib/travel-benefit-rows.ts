import type { EvidenceEntry } from "./pdf-evidence.ts";

export interface TierBreakdown {
  rows: { label: string; value: string; detail?: string }[];
  notes: string[];
}

type Layout = {
  refs: string;
  values: (number | string)[];
  details?: string[];
  note?: string;
  labels?: string[];
};

// These are transpositions of specific reviewed clauses, not new catalogue values.
// Pin each to its source entries (including order, amounts, tier scope and PDF version).
// On a change, revert to the source text unless an explicit-name parser can read it.
// Conditions attached to one level belong in details[], never in the general note.
const plans: Record<string, { labels: string[]; layouts: Record<string, Layout> }> = {
  "travel-blue-cross": {
    labels: ["尊尚", "智選", "郵輪"],
    layouts: {
      "cruise": { refs: "cf6fd8254f17cd4d", values: ["不適用","不適用","取消或阻礙 HK$50,000"], details: ["","","岸上觀光取消 HK$10,000 · 衛星電話 HK$3,000"], note: "只限郵輪計劃（單次及全年）。取消或阻礙須符合前往港口嘅指定交通延誤連續至少8小時致未能登船等條件；各項另有觸發及互斥限制。" },
      "medical": { refs: "63e71ec3a30d9fec", values: [1200000,600000,1200000], note: "起保地點以外合資格傷病，房膳及治療分項另有限額；按受保期起始日計，超過70歲最高賠償額為所選計劃嘅50%。私家病房額外收費及傷病起180日後費用等不保。" },
      "follow-up-medical": { refs: "4303e835434a7328", values: [120000,60000,120000], note: "以香港為最終目的地，旅程期間曾首次就醫，回港後90天內。中醫、物理及脊椎治療合計 HK$3,000，另有逐次上限；物理及脊椎治療須醫生轉介。" },
      "hospital-cash": { refs: "c5ebe24cbd5bade9", values: [12000,5000,12000], note: "須第1.1項可賠、連續住院至少24小時，每整日 HK$500。疫區等有除外。同一原因嘅住院現金與強制隔離津貼只可選一項索償。" },
      "admission-deposit": { refs: "9a0a2c36d9bca0cb", values: [40000,40000,40000], note: "須預先獲藍十字核准。按金會抵扣應付醫療賠償，未抵銷部分須償還，並非現金賠償。" },
      "compassionate-visit": { refs: "4e80e7388db9b3d7", values: [50000,20000,50000], note: "嚴重傷病需返回起保地點嘅額外交通住宿，或外地連續住院超過3日或身故嘅合資格探望及照料費用。限兩名直屬家人，或一名直屬家人前往及一名同行夥伴留下。交通限經濟客位。" },
      "trauma-counseling": { refs: "b1ef5a075e208ac6", values: [20000,20000,20000], note: "每日一次最高 HK$2,000；因目擊或遭遇指定事故診斷創傷後壓力症後，旅程期間或回港後90天內嘅合資格輔導。" },
      "cancellation": { refs: "f34eb25c24147eee", values: [50000,15000,80000], note: "合資格且未用、不可退回嘅費用。指定重病等限出發前90日內，惡劣天氣等限7日內。COVID-19 須確診致身故或嚴重疾病，非確診即賠。取消須即時通知供應商。第6項一經索償，同程不再提供其他保障。" },
      "curtailment": { refs: "7747941454eb492c", values: [50000,30000,80000], note: "指定原因，與其他第7項分項受共同限額限制。縮短或改道同因擇一，亦符合第8項則取較高賠償。COVID-19 確診致身故或嚴重疾病按條款可賠縮短，改道不賠。" },
      "trip-delay": { refs: "6cf48a85f13d3a3b", values: [1500,900,1500], note: "指定原因連續延誤達5小時，每滿5小時 HK$300。現金、開支（6小時起）及取消（10小時起）同因只賠一項。與第7項同因取高。原因生效前已存在或已公布等不保，官網特別安排亦列明 COVID-19 延誤損失不賠。" },
      "trip-rearrangement": { refs: "417f5ed49f8f1989", values: ["改道 HK$25,000","改道 HK$15,000","改道 HK$25,000"], details: ["當地團取消 HK$5,000 · 超額訂票 HK$10,000 · 指定服務商倒閉 HK$2,000","當地團取消 HK$2,500 · 超額訂票 HK$2,500 · 指定服務商倒閉 HK$2,000","當地團取消 HK$5,000 · 超額訂票 HK$10,000 · 指定服務商倒閉 HK$2,000"], note: "主額為改道上限，額外住宿每日 HK$2,000；各分項與縮短旅程共用第7項總限額。各自另有資格及時限，官網特別安排列明 COVID-19 改道損失不賠。" },
      "baggage-delay": { refs: "2f6f3bc7c297f90a", values: [1000,500,1000], note: "抵達起保地點以外目的地後6小時內仍未取回被誤送或延誤嘅寄艙行李。第10項可賠、海關扣留或充公、返抵起保地點或抵達最終目的地後發生嘅損失等不保。" },
      "mobile-laptop": { refs: "d28f823b5ddb775a", values: ["手機 HK$3,000","手機 HK$1,000","手機 HK$3,000"], details: ["電腦 HK$6,000","電腦 HK$4,000","電腦 HK$6,000"], note: "共用第10項總額。每程限一部手機，另限手提或平板電腦一部。手機遺失須交列明 IMEI 等資料嘅收據正本，維修限官方授權服務中心。購入逾60個月嘅手機按折舊後合資格修理或替換費與最高 HK$500 津貼取低。" },
      "baggage": { refs: "b7094e13d73740d2/967005b7cf2c4bde", values: [20000,10000,20000], note: "第10項總額，另有分項及折舊。須交列明購買日期及價值嘅收據正本，發現損失後24小時內向當地警方報案。運送期間遺失或損毀，須於發現後24小時內即時書面通知承運商並獲確認，航班事故另須航空公司報告。" },
      "money-passport": { refs: "16922369a69e77a7/16f5f3730eceb2af", values: ["證件 HK$30,000","證件 HK$10,000","證件 HK$30,000"], details: ["錢財 HK$3,000 · 交通住宿每日 HK$2,000","錢財 HK$2,000 · 交通住宿每日 HK$1,000","錢財 HK$3,000 · 交通住宿每日 HK$2,000"], note: "證件項包括補領證件／交通票據及合資格額外交通住宿；錢財另計，未滿10歲不適用。兩項均須發現後24小時內或可行情況下盡快向當地警方報案，另有補領及報失要求。" },
      "personal-accident": { refs: "2568582b033e47ea", values: [1200000,600000,1200000], note: "意外起12個月內指定身故或永久傷殘按百分表計，按受保期起始日計，未滿18歲或超過70歲最高為所選計劃嘅50%（第10頁註7）。" },
      "rental-car": { refs: "4bd9dcb93e9651ac", values: [10000,5000,10000], note: "只限合資格私家車或汽車屋，記名駕駛者須有相關保險及駕照，意外或停泊時損毀／被盜嘅保險自負額及／或持牌租車公司收取嘅營業損失，每程一次。行車意外時須由受保人駕駛，商用車、摩托車及9座或以上車輛等不保。" },
      "liability": { refs: "50e8c72ff1d0444d", values: [3000000,3000000,3000000], note: "因疏忽導致第三者意外受傷或財物損失嘅法律責任。須即時書面通知，認責或和解須先獲書面同意，對家人、同行夥伴或駕車等責任有除外。" },
      "credit-card-debt": { refs: "705418b2d9244315", values: [30000,15000,30000], note: "只限意外直接引致身故並獲賠時，旅程中簽賬購物欠款；不包括利息、財政費用或信用卡盜用。" },
      "home-contents": { refs: "21b1bd86b03fc748", values: [30000,5000,30000], details: ["每件／對／套 HK$5,000","每件／對／套 HK$2,000","每件／對／套 HK$5,000"], note: "在港空置主要住所遭爆竊須有暴力進入痕跡，發現或回家起（較早者）24小時內報警並取得報告；金錢及出發前已連續空置超過30日等不保。" },
    },
  },
};

// The direct and HKBN policy wordings have different tables and exclusions.
// Read each row from its reviewed channel, never from a product-wide price.
// The suffix may itself contain semicolons; preserve the entire condition.
function channelTravelSchedules(entries: EvidenceEntry[]): TierBreakdown | null {
  if (!entries.length) return null;
  const rows: TierBreakdown["rows"] = [];
  const notes: string[] = [];
  const seen = new Set<string>();
  for (const entry of entries) {
    const scope = entry.item.split("｜")[0];
    const direct = scope === "直銷";
    const file = direct ? "axa-smarttraveller-plus-direct-n-h901-stv0324d-v1" : "axa-hkbn-smarttraveller-plus-w-h936-stv1124-v1";
    if (!entry.review || seen.has(scope) || (!direct && scope !== "香港寬頻渠道")
        || entry.url.split("#")[0] !== "/docs/brochures/" + file + ".pdf") return null;
    seen.add(scope);
    const names = direct ? ["至尊", "至悠", "至樂"] : ["計劃1", "計劃2"];
    const channel = direct ? "直銷" : "香港寬頻";
    const parts = entry.limit.trim().split("；適用條件：");
    if (parts.length !== 2 || !parts[1]) return null;
    const tiers = parts[0].split("；");
    if (tiers.length !== names.length) return null;
    for (const [i, tier] of tiers.entries()) {
      const match = tier.match(/^([^：]+)：([^（）]+?)(?:（(.+)）)?$/);
      if (!match || match[1] !== names[i]) return null;
      rows.push({ label: channel + " · " + match[1], value: match[2], detail: match[3] });
    }
    notes.push(channel + "：" + parts[1]);
  }
  return { rows, notes };
}

// Transpose the names, sublimits and scope printed in the reviewed entries.
// A different number of levels, unknown scope or missing clause must fall back
// to the comparison's ordinary text handling; never borrow a neighbouring rate.
function namedTravelSchedules(entries: EvidenceEntry[]): TierBreakdown | null {
  if (!entries.length) return null;
  const rows: TierBreakdown["rows"] = [];
  const notes: string[] = [];
  const scopes = new Set<string>();
  for (const entry of entries) {
    const scope = entry.item.match(/（(單次|全年)）$/)?.[1];
    if (!entry.review || !scope || scopes.has(scope)) return null;
    scopes.add(scope);
    const parts = entry.limit.trim().split("；");
    const note = parts.pop();
    if (parts.length !== 3 || !note?.startsWith("適用條件：" + scope + "，")) return null;
    for (const [i, part] of parts.entries()) {
      const match = part.match(/^(計劃[ABC])：([^（）]+?)(?:（(.+)）)?$/);
      if (!match || match[1] !== "計劃" + "ABC"[i]) return null;
      const label = entries.length > 1 ? scope + " · " + match[1] : match[1];
      rows.push({ label, value: match[2], detail: match[3] });
    }
    notes.push(scope + "：" + note.slice(("適用條件：" + scope + "，").length));
  }
  return { rows, notes };
}

// A baggage claim and help locating a lost bag are different benefits.
// Match them by trip scope AND level instead of flattening all four entries
// into a paragraph or treating the service as a second cash limit.
function baggageWithAssistance(entries: EvidenceEntry[]): TierBreakdown | null {
  const cover = entries.filter(e => /^行李及個人財物（(單次|全年)）$/.test(e.item));
  const service = entries.filter(e => /^行李尋回與行政轉介（(單次|全年)）$/.test(e.item));
  if (cover.length !== 2 || service.length !== 2 || entries.length !== 4) return null;
  const limits = namedTravelSchedules(cover);
  const help = namedTravelSchedules(service);
  if (!limits || !help) return null;
  const rows: TierBreakdown["rows"] = [];
  for (const row of limits.rows) {
    const match = help.rows.find(other => other.label === row.label);
    if (!match || match.detail || match.value !== "服務包括在內") return null;
    rows.push({ ...row, detail: [row.detail, "行李尋回與行政轉介：" + match.value].filter(Boolean).join("；") });
  }
  return { rows, notes: [...limits.notes, ...help.notes.map(note => "行李尋回與行政轉介 · " + note)] };
}

export function travelBenefitTiers(productId: string, key: string, entries: EvidenceEntry[]): TierBreakdown | null {
  if (productId === "travel-axa") return channelTravelSchedules(entries);
  if (productId === "travel-msig") {
    return namedTravelSchedules(entries) ?? (key === "baggage" ? baggageWithAssistance(entries) : null);
  }
  const product = plans[productId];
  const layout = product?.layouts[key];
  if (!layout || !entries.some(e => e.review)) return null;
  if (entries.map(e => e.reviewKey ?? e.fingerprint).join("/") !== layout.refs) return null;
  const labels = layout.labels ?? product.labels;
  return {
    rows: labels.map((label,i) => {
      const value = layout.values[i];
      return { label, value: typeof value === "number" ? "HK$" + value.toLocaleString("en-US") : value, detail: layout.details?.[i] };
    }),
    notes: layout.note ? [layout.note] : [],
  };
}
