/**
 * 投保指南頁內容數據（design/guides.md S2–S4）。
 * 指南重點基於香港保險常見條款知識，配合本站 9 大類別。
 */

export interface GuideTip {
  /** 重點標題（紅色 § 後面嗰句） */
  title: string;
  /** 一句解釋 */
  detail: string;
}

export interface GuideEntry {
  /** 類別 id（對應 /category/{id} 同錨點 #{id}） */
  id: string;
  /** 指南標題用嘅短名，例如「家居保險點揀」 */
  shortName: string;
  tips: GuideTip[];
}

export const GUIDES: GuideEntry[] = [
  {
    id: "travel",
    shortName: "旅遊保險",
    tips: [
      {
        title: "海外醫療額與長者保額陷阱",
        detail: "醫療費用因目的地及治療而異；對照醫療、緊急運送及年齡分組限額，確認長者及小童有否不同上限。",
      },
      {
        title: "自駕遊租車自負額與日本 NOC 避坑",
        detail: "核對租車自負額保障範圍、上限及除外責任；日本租車營業損失（NOC）是否受保須逐份確認。發生事故時按當地規定及租車公司、保險公司的指引處理。",
      },
      {
        title: "行李財物折舊與手機獨立限額",
        detail: "核對手機及電腦有否受保、單件上限和折舊；索償通知、報警時限及購買證明要求因保單而異。",
      },
      {
        title: "業餘高危運動（滑雪/深潛）受保界限",
        detail: "滑雪、潛水及其他活動的承保與否、深度限制和領隊資格因計劃而異；須核實自選保障及除外責任。",
      },
      {
        title: "航班延誤門檻與已知風險不保",
        detail: "留意延誤計算方式、起賠時間、上限及已知事件條款；是否受保要看購買時間、事件及保單細則。",
      },
      {
        title: "單次 vs 全年計劃（Annual Plan）臨界點",
        detail: "以實際行程和受保人資料取得單次及全年報價，連同每次旅程日數、保障地域和生效日期一併比較。",
      },
    ],
  },
  {
    id: "home",
    shortName: "家居保險",
    tips: [
      {
        title: "樓齡同面積限制",
        detail: "唔少計劃只保樓齡 40–55 年以下、設單位面積上限，舊樓業主投保前要先核實資格。",
      },
      {
        title: "財物保額點計",
        detail: "按全屋財物總值定保額；電腦、首飾等貴重物品通常設單件分項上限，超額要申報。",
      },
      {
        title: "第三者責任額",
        detail: "第三者責任保障可能涉及漏水或物件墮下等事故；須確認法律責任、受保範圍、限額及不保事項。",
      },
      {
        title: "自負額（墊底費）",
        detail: "水浸、山泥傾瀉等個別項目墊底費可以好高，保費平唔代表賠得多，要逐項對照。",
      },
    ],
  },
  {
    id: "life",
    shortName: "人壽保險",
    tips: [
      {
        title: "保額同保費",
        detail: "定期壽險保費受保額、年齡、性別和核保等因素影響；保額應按家庭責任、資產及需要考慮。",
      },
      {
        title: "投保年齡限制",
        detail: "大部分定期壽險接受 18–65 歲投保，越遲買保費越貴，部分計劃設最高保障年齡。",
      },
      {
        title: "續保條款",
        detail: "揀有「保證續保」嘅計劃，期滿後唔使重新核保都可以續；否則身體轉差可能買唔返。",
      },
      {
        title: "吸煙界定",
        detail: "吸煙者保費可以貴五成以上；各公司對「吸煙」定義唔同（有啲計電子煙），如實申報最重要。",
      },
    ],
  },
  {
    id: "critical-illness",
    shortName: "危疾保險",
    tips: [
      {
        title: "疾病定義逐條睇",
        detail: "「癌症」邊啲期數賠、心臟病點界定，各公司條款可以差好遠——格價之餘要格條款。",
      },
      {
        title: "多重賠償",
        detail: "部分計劃癌症、心臟病、中風可賠多過一次，留意間隔期要求同額外賠償係咪同一筆保額。",
      },
      {
        title: "等候期",
        detail: "保單生效後 60–90 日內確診危疾一般唔賠，比較時留意邊間等候期最短。",
      },
      {
        title: "早期危疾保障",
        detail: "早期危疾（如原位癌）通常預支保額 20–30%，有啲計劃賠完唔扣減主要保額，分別好大。",
      },
    ],
  },
  {
    id: "accident",
    shortName: "意外保險",
    tips: [
      {
        title: "傷殘賠償表",
        detail: "永久傷殘按賠償表百分比計（如喪失一肢賠幾多 %），同額保費下賠償表可以差好遠。",
      },
      {
        title: "意外醫療額",
        detail: "跌打、物理治療包唔包？中醫有冇分項上限？呢啲係香港人意外索償最常見項目。",
      },
      {
        title: "職業限制",
        detail: "地盤、紀律部隊等高危職業可能加 loading 或唔受保，投保前要核實職業類別。",
      },
      {
        title: "全球保障",
        detail: "經常外遊或返大灣區工作，要留意保障地域同海外受傷嘅賠償條款。",
      },
    ],
  },
  {
    id: "medical",
    shortName: "醫療保險（自願醫保）",
    tips: [
      {
        title: "標準 vs 靈活計劃",
        detail: "標準計劃須符合自願醫保最低要求；靈活計劃保障及條款各異，應按指定版本逐項對照。",
      },
      {
        title: "自付費（墊底費）",
        detail: "靈活計劃常見 HK$0–50,000 自付費選項，有公司醫保嘅人可以揀高自付費慳保費。",
      },
      {
        title: "病房級別",
        detail: "同一計劃，住半私家定私家房，賠償額同保費都唔同；留意有冇「住房級別調整」條款。",
      },
      {
        title: "官方保費表",
        detail: "查看認可計劃保費表的適用日期、年齡及繳費期，並向保險公司確認個人報價。",
      },
    ],
  },
  {
    id: "high-end-medical",
    shortName: "高端醫療保險",
    tips: [
      {
        title: "全數賠償無細項上限",
        detail: "部分高端醫保對合資格開支提供全數賠償；仍可能有年度、終身或個別項目上限、自付費及其他條件。",
      },
      {
        title: "自付費（墊底費）策略",
        detail: "自付費選項及對保費的影響因計劃而異；核對公司醫保可否抵扣，以及自行承擔的風險。",
      },
      {
        title: "全球免找數出院直付",
        detail: "留意直付網絡、預先批核及適用條件；未受保或超出限額的費用可能仍須自行支付。",
      },
      {
        title: "保障地域與病房等級",
        detail: "確認保障地域係亞洲定環球，並留意是否涵蓋指定私家單人房型，避免住房降級調整賠償。",
      },
    ],
  },
  {
    id: "top-up-medical",
    shortName: "Top-up 醫療保險",
    tips: [
      {
        title: "填補公司醫保 Shortfall",
        detail: "部分附加醫保可在其他醫保賠付後補償合資格開支；須確認自付費、優先次序及賠償限額。",
      },
      {
        title: "免核保加入門檻",
        detail: "部分優質 Top-up 計劃只要你受保於指定團體醫保，即可免驗身、免繁複健康申報順利投保。",
      },
      {
        title: "離職保證轉保權（Conversion）",
        detail: "認清轉工、失業或退休時，係咪可以毋須重新核保直接轉換為個人醫保，避免出現斷保真空期。",
      },
      {
        title: "抵扣自付費機制",
        detail: "核對公司醫保賠款可否抵扣自付費；餘額及不受保開支仍可能須自行支付。",
      },
    ],
  },
  {
    id: "motor",
    shortName: "汽車保險",
    tips: [
      {
        title: "三保 vs 全保",
        detail: "三保只保第三者責任（法例最低要求）；全保加保自己架車。車齡高、車值低可以考慮三保。",
      },
      {
        title: "NCD 無索償折扣",
        detail: "連續冇索償每年累積折扣，最高可達六折；轉公司記得問可唔可以轉移 NCD。",
      },
      {
        title: "墊底費",
        detail: "年輕司機、P 牌、泊車損毀等成日有額外墊底費，報價時要問清每項 excess 係幾多。",
      },
      {
        title: "駕駛者限制",
        detail: "部分計劃只保記名司機或設年齡下限，屋企人會揸車嘅話要睇清承保範圍。",
      },
    ],
  },
  {
    id: "domestic-helper",
    shortName: "家傭保險",
    tips: [
      {
        title: "法定僱主責任",
        detail: "法例規定僱主必須投購僱員補償保險（勞工保險），呢個係底線，唔可以慳。",
      },
      {
        title: "醫療同門診保障",
        detail: "家傭睇醫生嘅費用僱主要有心理準備包，門診次數上限同每次賠額逐份比。",
      },
      {
        title: "遣散費保障",
        detail: "部分計劃包遣散費、長期服務金同重新請人嘅費用，長期聘請嘅話值得留意。",
      },
      {
        title: "誠信保障",
        detail: "家傭盜竊或欺詐造成嘅損失，有啲計劃設誠信保障賠償，金額同條款差異大。",
      },
    ],
  },
  {
    id: "pet",
    shortName: "寵物保險",
    tips: [
      {
        title: "醫療賠償比例",
        detail: "獸醫費通常按 50–90% 共同保險比例賠，加埋每年上限，實際賠幾多要計清楚。",
      },
      {
        title: "先天同已有疾病",
        detail: "先天性疾病同投保前已有病症一般唔賠，買之前睇清不保事項同申報要求。",
      },
      {
        title: "投保年齡",
        detail: "多數計劃要求寵物 6 個月至 8 歲內投保，年紀大嘅貓狗選擇會少好多，趁早買。",
      },
      {
        title: "第三者責任",
        detail: "狗隻咬傷人或搞爛人哋嘢，責任保障可以兜底；養大型犬嘅話呢項特別重要。",
      },
    ],
  },
];

export type GlossaryTag = "錢" | "賠償" | "時間";

export interface GlossaryTerm {
  term: string;
  /** 英文／同義詞（紅色 Grotesk 小字） */
  en: string;
  definition: string;
  /** 例句（hover／點擊展開顯示） */
  example: string;
  tag: GlossaryTag;
}

export const GLOSSARY_FILTERS: Array<{ label: string; value: GlossaryTag | "全部" }> = [
  { label: "全部", value: "全部" },
  { label: "錢", value: "錢" },
  { label: "賠償", value: "賠償" },
  { label: "時間", value: "時間" },
];

export const GLOSSARY: GlossaryTerm[] = [
  {
    term: "保費",
    en: "Premium",
    definition: "你畀保險公司嘅錢。可以年繳、月繳，繳費期越長總額通常越高。",
    example: "「份醫保年繳保費 HK$3,600，月繳就每月 HK$310。」",
    tag: "錢",
  },
  {
    term: "保額 / 賠償上限",
    en: "Sum Insured / Benefit Limit",
    definition: "出事時保險公司最多賠幾多。分總額同分項上限，貴重物品成日有獨立上限。",
    example: "「家居財物保額 HK$500,000，但單件首飾上限得 HK$10,000。」",
    tag: "賠償",
  },
  {
    term: "自負額 / 墊底費",
    en: "Deductible / Excess",
    definition: "索償時你要先自己孭嘅部分。墊底費越高，保費一般越平。",
    example: "「水浸索償墊底費 HK$5,000，即係首 HK$5,000 要自己孭。」",
    tag: "錢",
  },
  {
    term: "等候期",
    en: "Waiting Period",
    definition: "保單生效後一段時間內，指定保障唔賠（常見於危疾、醫療）。",
    example: "「危疾保等候期 90 日，期間確診唔賠。」",
    tag: "時間",
  },
  {
    term: "不保事項",
    en: "Exclusions",
    definition: "保單列明唔賠嘅情況，例如先天性疾病、高危活動。投保前必讀。",
    example: "「條款列明滑雪受傷屬不保事項，要買附加保障先包。」",
    tag: "賠償",
  },
  {
    term: "自付費（自願醫保）",
    en: "Deductible, VHIS",
    definition: "自願醫保靈活計劃常見：每年自付 HK$0–50,000 不等，自付費越高保費越平。",
    example: "「揀 HK$16,000 自付費，保費平過零自付費版本成截。」",
    tag: "錢",
  },
  {
    term: "NCD 無索償折扣",
    en: "No-Claim Discount",
    definition: "汽車保險術語：連續年份冇索償，續保保費逐年打折。",
    example: "「連續 5 年冇索償，NCD 去到 60%，續保平好多。」",
    tag: "錢",
  },
  {
    term: "第三者責任",
    en: "Third-Party Liability",
    definition: "你令他人受傷或財物損失時嘅法律賠償責任，家居、汽車、寵物保險都常見。",
    example: "「漏水浸到樓下，第三者責任保障幫你賠維修費。」",
    tag: "賠償",
  },
  {
    term: "冷靜期",
    en: "Cooling-off Period",
    definition: "長期保單（人壽、危疾）簽發後一段時間內取消可全數退款（扣除市值調整）。",
    example: "「人壽保單冷靜期 21 日內取消，可以全數退款。」",
    tag: "時間",
  },
  {
    term: "即時報價",
    en: "Instant Quote",
    definition: "部分公司唔公開統一保費表，要輸入個人資料先報價。本站會如實標示，唔會估。",
    example: "「汽車保險多數要即時報價，輸入車齡同駕駛年資先有價。」",
    tag: "錢",
  },
];

export interface FaqItem {
  q: string;
  a: string;
}

export interface ClaimResourceBlock {
  id: string;
  title: string;
  points: string[];
}

export interface ClaimResourceLink {
  org: string;
  label: string;
  href: string;
}

export interface ClaimResources {
  intro: string;
  notAdvisor: string;
  disclaimer: string;
  blocks: ClaimResourceBlock[];
  officialLinks: ClaimResourceLink[];
}

/**
 * 投保／索償教育資源（education, NOT advice）。
 * 只連結官方教育／投訴入口；唔提供投保建議、唔保證賠償、唔報任何成功率。
 */
export const CLAIM_RESOURCES: ClaimResources = {
  intro:
    "一般教育資訊，幫你認得常見字眼。賠唔賠、賠幾多，以保單條款同公司處理結果為準。",
  notAdvisor: "本網站唔係中介人，唔提供投保建議。",
  disclaimer:
    "只做資料整理同比較，唔賣保險、唔做轉介。文件要求因公司而異，以保單為準；本站唔保證賠償，唔估算個案結果。",
  blocks: [
    {
      id: "before-buying",
      title: "投保前核對",
      points: [
        "不保事項：邊啲情況列明唔賠，逐項睇。",
        "等候期：生效後幾耐先有保障。",
        "自負額（墊底費）：你要先自己承擔幾多。",
        "計劃層級：唔同級別保額同條款可以差好遠。",
        "官方文件：冊子、保費表、條款留低先有得對。",
      ],
    },
    {
      id: "claim-prep",
      title: "索償常見要準備",
      points: [
        "收據：門診、住院、藥費原始單據要齊。",
        "報告：醫療報告／診斷證明按公司要求提供。",
        "通知時限：幾時通知同交文件，以保單為準。",
        "索償表：資料同醫療文件一致，避免來回補件。",
        "本站唔保證賠償：文件齊唔等於一定賠，結果以保單同批核為準。",
      ],
    },
  ],
  officialLinks: [
    {
      org: "IFEC",
      label: "投資者及理財教育委員會（理財教育資料）",
      href: "https://www.ifec.org.hk",
    },
    {
      org: "IA",
      label: "保監局教育專區（education.ia.org.hk）",
      href: "https://education.ia.org.hk",
    },
    {
      org: "ICB",
      label: "保險投訴局（Insurance Complaints Bureau）",
      href: "https://www.icb.org.hk",
    },
    {
      org: "VHIS",
      label: "自願醫保官方網站（vhis.gov.hk）",
      href: "https://www.vhis.gov.hk",
    },
  ],
};

export const FAQS: FaqItem[] = [
  {
    q: "本站嘅數據可唔可以信？",
    a: "整理自官方網站同 PDF，盡量附來源連結；快照唔等於現行條款，投保前以官方最新文件為準。",
  },
  {
    q: "點解有啲產品冇保費？",
    a: "有公司只提供即時報價；本站唔估算，會標示「官網即時報價」。",
  },
  {
    q: "本站會唔會賣保險或轉介？",
    a: "唔會。只做資料整理同比較，唔收保費、唔做轉介、唔持牌。",
  },
  {
    q: "發現資料有誤點算？",
    a: "去「關於數據」睇更正方法，或經產品頁官方來源向公司核實。",
  },
  {
    q: "「摘要命中」係咩意思？",
    a: "只表示摘要關鍵字對到條件，唔係核保結果或適合保證；要打開原文同不保事項再決定。",
  },
];
