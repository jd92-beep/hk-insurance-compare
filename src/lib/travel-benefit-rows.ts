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
      "medical": { refs: "8a735ca552cb254e", values: [1200000,600000,1200000], note: "70歲以上最高賠償額為所選計劃嘅50%。" },
      "follow-up-medical": { refs: "f5594d2f55eee7e", values: [120000,60000,120000], note: "曾於外地就醫，回港後90天內。中醫、物理及脊椎治療合計 HK$3,000，另有逐次上限；物理及脊椎治療須醫生轉介。" },
      "hospital-cash": { refs: "1378282f2c86fc73", values: [12000,5000,12000], note: "每日 HK$500。同一原因嘅住院現金與強制隔離津貼只可選一項索償。" },
      "admission-deposit": { refs: "d56a24b45ccf3cb8", values: [40000,40000,40000], note: "按金保證，並非現金賠償；須預先獲藍十字核准。" },
      "compassionate-visit": { refs: "7699f196c972a95e", values: [50000,20000,50000], note: "海外連續住院超過3日或身故，合資格親屬探望等費用受條款及總限額規限。" },
      "trauma-counseling": { refs: "df7026364a64fed8", values: [20000,20000,20000], note: "每日一次最高 HK$2,000；診斷創傷後壓力症後，旅程期間或回港後90天內嘅合資格輔導。" },
      "cancellation": { refs: "c4ee7f06e9063f39", values: [50000,15000,80000], note: "須符合指定原因及時限。" },
      "curtailment": { refs: "22764ccd538ab590", values: [50000,30000,80000], note: "指定事故及條件適用，相關分項受共同限額限制。" },
      "trip-delay": { refs: "c730c2ce6c42c667", values: [1500,900,1500], note: "指定原因連續延誤達5小時，每滿5小時 HK$300。現金、延誤開支及因延誤取消，同一原因只可選一項。" },
      "trip-rearrangement": { refs: "ff01511947fa4d69", values: [25000,15000,25000], note: "行程改道上限；額外住宿每日 HK$2,000。當地旅遊團取消、超額訂票、指定服務提供者倒閉另設分項及總限額（第7至8頁）。" },
      "baggage-delay": { refs: "867a776e51dc0821", values: [1000,500,1000], note: "抵達起保地點以外嘅目的地後6小時或以上仍未取得寄艙行李。" },
      "mobile-laptop": { refs: "428b1afa9b48d0bb", values: ["手機 HK$3,000","手機 HK$1,000","手機 HK$3,000"], details: ["電腦 HK$6,000","電腦 HK$4,000","電腦 HK$6,000"], note: "每旅程手機一部，另限手提或平板電腦一部。" },
      "baggage": { refs: "75302c2b471d3912/75ea4a48f2606375", values: [20000,10000,20000], note: "各物品有分項限額。" },
      "money-passport": { refs: "ec04227bc5338246/5ac1e78e7c3f6b7a", values: ["證件 HK$30,000","證件 HK$10,000","證件 HK$30,000"], details: ["錢財 HK$3,000 · 交通住宿每日 HK$2,000","錢財 HK$2,000 · 交通住宿每日 HK$1,000","錢財 HK$3,000 · 交通住宿每日 HK$2,000"], note: "證件項包括補領證件／交通票據及合資格額外交通住宿；錢財另計，10歲以下不適用。" },
      "personal-accident": { refs: "a351f0878abffae6", values: [1200000,600000,1200000], note: "未滿18歲或70歲以上最高為所選計劃嘅50%（第10頁註7）。" },
      "rental-car": { refs: "f70acce36dfa4da3", values: [10000,5000,10000], note: "指定車輛損毀、被盜或意外嘅保險自負額及／或合資格租賃公司收取嘅營業損失。" },
      "liability": { refs: "16f3a876477b3f67", values: [3000000,3000000,3000000], note: "因疏忽導致第三者意外受傷或財物損失嘅法律責任。" },
      "credit-card-debt": { refs: "7c8c5510508609a8", values: [30000,15000,30000], note: "只指旅程期間意外身故時嘅合資格欠款，並非信用卡盜用保障。" },
      "home-contents": { refs: "9aa57bfc72418ebc", values: [30000,5000,30000], details: ["每件／對／套 HK$5,000","每件／對／套 HK$2,000","每件／對／套 HK$5,000"], note: "在港空置住所遭爆竊；金錢不保。" },
    },
  },
  "travel-axa": {
    labels: ["至尊", "至悠", "至樂"],
    layouts: {
      "medical": { refs: "ff01044a6f3a183/112b2751bd33d6d1", labels: ["直銷 · 至尊","直銷 · 至悠","直銷 · 至樂","香港寬頻 · 計劃1","香港寬頻 · 計劃2"],
        values: [1000000,500000,250000,500000,1000000],
        details: ["70歲以上 HK$500,000 · 18歲以下 HK$250,000","70歲以上 HK$250,000 · 18歲以下 HK$125,000","70歲以上 HK$125,000 · 18歲以下 HK$62,500","70歲以上 HK$250,000 · 18歲以下 HK$125,000","70歲以上 HK$500,000 · 18歲以下 HK$250,000"],
        note: "主列為18至70歲每人每程。18歲以下若繳成人保費，按成人限額。其他項目採用直銷版本。" },
      "hospital-cash": { refs: "83366e7cc12de749", values: [5000,3000,3000], note: "每日 HK$500，海外住院須超過24小時；同一事件不得同時索償強制隔離現金（第49、54頁）。" },
      "admission-deposit": { refs: "f865fd96baf6163a", values: [40000,40000,40000], note: "第一節按金保證，並非全年保障另購嘅中國內地住院按金保證卡。" },
      "compassionate-visit": { refs: "9f4548ed9a5b2625", values: [40000,20000,20000], note: "限一人；受保人海外住院，按醫生意見探訪或陪伴嘅合理交通住宿。" },
      "trauma-counseling": { refs: "7f00dd68e1ab62e2", values: [15000,15000,"不保"], note: "每日 HK$1,000，須喺旅程期間因目睹或親歷創傷而需合資格輔導。" },
      "cruise": { refs: "304bf6842c673cce", values: ["加購 HK$25,000","加購 HK$25,000","不適用"], note: "指定取消或提早結束郵輪旅程各自上限。下一港口重登、岸上觀光及衛星電話另有分項。" },
      "outbound-alert": { refs: "8625064686026a1a", values: ["黑100% · 紅50%","黑100% · 紅50%","不保"], note: "第九及第十節合資格不可退回訂金或費用，受各節上限及條件規限。未列黃色警示。" },
      "cancellation": { refs: "bc98234cfb3962f", values: [50000,25000,"不設此保障"], note: "指定期間及原因下，不能取回嘅合資格訂金或費用。黑色或紅色外遊警示另有100%／50%比例及條件。" },
      "curtailment": { refs: "ce53a8c91eecab77", values: [50000,25000,"不保"], note: "指定事故下，按條款賠償不能取回及指定額外旅費。" },
      "trip-delay": { refs: "6902aee437255701", values: [3000,2000,"不設此保障"], details: ["每6小時 HK$300","每6小時 HK$250",""], note: "須因指定原因延誤滿6小時。" },
      "trip-rearrangement": { refs: "826433647baf82e2", values: [10000,5000,"不保"], note: "合資格延誤至少6小時改行程嘅額外經濟客位交通、行程誤點或超額訂票；受第八節分項及總限額限制。" },
      "baggage-delay": { refs: "db780d6651f2d369", values: [1500,1000,"不保"], note: "合資格行李延誤至少6小時，購買應急基本物品嘅上限。" },
      "mobile-laptop": { refs: "d4bc70f58e0c53e1", values: ["手提電腦 HK$5,000","手提電腦 HK$5,000","三類均不保"], details: ["手機或平板 HK$2,000","",""], note: "每程只可索償其中一部，損失自負額20%。" },
      "baggage": { refs: "e5428ae9abed7db5", values: [15000,8000,3000], details: ["手機或平板每件 HK$2,000（只限至尊）","",""], note: "第四節設20%自負額。手提電腦與平板或手機只可索償其中一部。" },
      "money-passport": { refs: "33e9bfb40d19fd0f", values: [6000,4000,2000], details: ["每分項 HK$3,000","每分項 HK$2,000","每分項 HK$1,000"], note: "總限額下分兩項：遺失現金及信用卡盜用；補領證件及額外交通住宿。" },
      "personal-accident": { refs: "ef35bc8d32649907", values: [1000000,500000,250000], note: "18至70歲意外身故或永久完全傷殘。70歲以上減半；未滿18歲意外死亡一般 HK$100,000，繳成人保費者及永久完全傷殘另按表。" },
      "rental-car": { refs: "eaee6d1d2ea04a6a", values: [5000,3000,"不保"], note: "汽車保險自負額及合資格退車費用。" },
      "liability": { refs: "308477758895acbb", values: [3000000,1500000,"不保"], note: "因意外造成第三者受傷或財物損失。" },
      "credit-card-fraud": { refs: "b2c7a21c2aea50fa", values: [3000,2000,1000], note: "與合資格遺失現金共用分項。" },
      "credit-card-debt": { refs: "6123e406fed309be", values: [50000,30000,30000], note: "須同一意外傷害嘅身故賠償已付或應付，未滿18歲不適用（第59頁）。" },
      "home-contents": { refs: "e51b18b9d93d2356", values: [20000,10000,"不保"], note: "離港期間香港空置居所遭火災或爆竊，每件 HK$2,000。" },
    },
  },
  "travel-msig": {
    labels: ["計劃A", "計劃B", "計劃C"],
    layouts: {
      "medical": { refs: "c0a846d1fe45e801", values: [2000000,1000000,500000], note: "70歲以上整項醫療最高賠償額減半（第8頁註1）。回港覆診另有分項。" },
      "follow-up-medical": { refs: "ba285770391b55d8", values: ["意外 HK$2,000,000","意外 HK$1,000,000","意外 HK$500,000"], details: ["疾病 HK$200,000 · 治療 HK$4,000","疾病 HK$100,000 · 治療 HK$3,000","疾病 HK$50,000 · 治療 HK$3,000"], note: "90天內，受醫療共同限額規限。治療指中醫、物理及脊醫，每日及每次 HK$200。" },
      "hospital-cash": { refs: "c3aaee96b0359f99/a75f6154fa13eed5", values: [12000,5000,3000], details: ["COVID-19 HK$5,000 · 每日各 HK$500","COVID-19 HK$5,000 · 每日各 HK$500","COVID-19 HK$3,000 · 每日各 HK$300"], note: "主列係海外住院；另列 COVID-19 海外住院或隔離現金。同一原因只可索償一項。" },
      "admission-deposit": { refs: "3f8ae2255dc2fb3d", values: [40000,40000,40000], note: "須按全球旅遊支援服務條件安排。" },
      "evacuation": { refs: "225c453dd2f8b499/48086955daadc4ef", values: ["既有狀況 HK$50,000","既有狀況 HK$50,000","既有狀況不適用"], details: ["遺體／骨灰 HK$30,000","遺體／骨灰 HK$30,000",""], note: "以上只列既有狀況例外。一般醫護運送、治療後運送返國及遺體／骨灰運返不設上限，受條款約束。" },
      "compassionate-visit": { refs: "8f16e4bdb044f427", values: [50000,40000,20000], details: ["酒店每日 HK$1,500","酒店每日 HK$1,000","酒店每日 HK$1,000"], note: "須因受傷或突發疾病喺原居國家以外連續住院超過5日。來回經濟客位定期航班，酒店最長7日。" },
      "trauma-counseling": { refs: "c0056504cbfa8b62", values: [20000,10000,5000], details: ["每日及每次 HK$2,000","每日及每次 HK$1,000","每日及每次 HK$800"] },
      "cruise": { refs: "bb7da42d1cd0c284", values: ["加購 +HK$30,000","加購 +HK$30,000","不適用"], note: "取消、縮短及更改行程上限嘅額外增幅；另有岸上觀光及衛星電話分項。" },
      "outbound-alert": { refs: "c8df8f658191f7fa", values: ["黑 HK$50,000","黑 HK$25,000","黑 HK$3,500"], details: ["紅 HK$25,000 · 黃 HK$12,500","紅 HK$12,250 · 黃 HK$6,250","紅 HK$1,750 · 黃 HK$875"], note: "合資格旅程及住宿按金上限，紅／黃另有50%／75%自負額（第10頁）。同一原因只可選一級。" },
      "cancellation-cfar": { refs: "2c7032af44ebb6c3", values: [25000,"不適用","不適用"], details: ["自負額50%，首次支付或訂購旅程起計7日內投保。","",""] },
      "cancellation": { refs: "79e3c5e8e3305c11", values: [50000,25000,3500], note: "指定原因取消；任何原因取消屬另一項。" },
      "curtailment": { refs: "2e7c309452f9faba", values: [50000,25000,3500], note: "指定原因縮短行程，受第3節共同限額及索償限制，唔係可疊加嘅獨立上限。" },
      "trip-delay": { refs: "8a32bb98548339df", values: [3000,2000,500], details: ["每滿5小時 HK$300","每滿5小時 HK$250","每滿5小時 HK$250"], note: "離開或抵達中國嘅旅程最高 HK$500。" },
      "trip-rearrangement": { refs: "a1ada7ed9cd6584c", values: [13000,5000,1500], note: "行程更改合資格開支上限。航班改道、超額預訂及錯過轉乘另設分項；同一原因只可就第4.1至4.5節其中一項索償。" },
      "baggage-delay": { refs: "4f31ce009d7c4d46", values: [1000,500,250], note: "托運行李延誤超過6小時，須取得客運公司書面延誤證明，受保單條款限制。" },
      "mobile-laptop": { refs: "3fe54b15ed3af527", values: ["手機 HK$3,000","手機 HK$1,000","不適用"], details: ["電腦 HK$6,000","電腦 HK$2,000",""], note: "手機、手提或平板電腦每類最多1部。家庭計劃未滿18歲受保人不適用手機分項。" },
      "baggage": { refs: "bf7fb4d5937f8233/60c0521f4709c072", values: [20000,15000,5000], details: ["每件 HK$5,000 · 手機 HK$3,000","每件 HK$3,000 · 手機 HK$1,000","每件 HK$3,000 · 手機不適用"], note: "受分項及保單條款限制。家庭計劃未滿18歲受保人不適用手機分項。" },
      "money-passport": { refs: "7c61739b2b2496d8", values: [30000,10000,1000], details: ["現金及旅行支票 HK$3,000 · 住宿每日 HK$2,000","現金及旅行支票 HK$2,000 · 住宿每日 HK$1,000","現金及旅行支票 HK$300 · 住宿每日 HK$500"], note: "主列為合計上限，另設現金及旅行支票、合資格住宿分項。" },
      "personal-accident": { refs: "adec992663e8ca91", values: [1000000,500000,250000], details: ["雙倍人身意外 HK$2,000,000","雙倍人身意外 HK$1,000,000","雙倍人身意外不適用"], note: "18歲以下或70歲以上不適用雙倍賠償；70歲以上基本保障最高額減半。" },
      "rental-car": { refs: "8ad783485ea3f148", values: [10000,5000,2000], details: ["歸還車輛 HK$2,500","歸還車輛 HK$1,500","歸還車輛 HK$1,000"], note: "主列為基本自負額保障；合資格歸還車輛另列，自選升級唔計入基本上限。" },
      "liability": { refs: "f50b28376eaf402a", values: [2500000,2500000,2500000], note: "合資格意外致他人死亡、受傷或財物損失嘅法律責任。" },
      "activities": { refs: "23b333bd63bbaee6", values: ["各 HK$250,000","各 HK$125,000","不適用"], note: "指定業餘活動人身意外及醫療，包括指定滑雪及不超過30米水肺潛水。兩項都只適用於受傷（醫療亦包括患病）時70歲或以下，以保單為準。" },
      "credit-card-fraud": { refs: "4a377258f121447a", values: [3000,2000,"不適用"], note: "發現遺失或盜用後24小時內須報警及通知發卡機構，並且不能從其他途徑獲補償。" },
      "credit-card-debt": { refs: "9045ed38345feaf1", values: [50000,30000,10000], details: ["70歲以上 HK$25,000","70歲以上 HK$15,000","70歲以上 HK$5,000"], note: "主列為18至70歲。未滿18歲不適用（保單第27頁）。" },
      "home-contents": { refs: "3aecb483b0cbf044", values: [30000,10000,"不適用"], note: "因爆竊引致嘅損失或損毀。" },
      "other-特色保障（單次）": { refs: "69d2ccbf8b350ffa", values: [40000,20000,"不適用"], note: "兒童教育補助金：受保人18至70歲意外身故嘅總上限，70歲以上減半，另設每名子女上限。另有行李箱維修上門交收及航班延誤貴賓室服務（航班最少24小時前登記）。" },
    },
  },
};

export function travelBenefitTiers(productId: string, key: string, entries: EvidenceEntry[]): TierBreakdown | null {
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
