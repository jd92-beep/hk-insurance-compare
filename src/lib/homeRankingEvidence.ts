import type { HomeEvidenceProfile, HomeEvidenceRow, HomeScenarioId } from "./homeRanking";

const docs = "/docs/brochures/";
const axa = `${docs}home-axa-hk.pdf`;
const blue = `${docs}blue-cross-hk-homesafe-plus-brochure-20251204.pdf`;
const hsbc = `${docs}hsbc-hk-residencesurance-policy.pdf`;
const boc = `${docs}bochk-premier-home-comprehensive-policy.pdf`;
const dah = `${docs}dahsing-wmd_gi_homesure.pdf`;
const msig = `${docs}msig-ihome_insurance_brochure_jul_2026.pdf`;
const pru = `${docs}prudential-hk-pruchoice-home-brochure.pdf`;
const chubb = `${docs}chubb-mhg-brochure-2022-revamp.pdf`;
const liberty = `${docs}liberty-hk-home-protector-plus-brochure.pdf`;
const avo = `${docs}avo-home-hom-o-benefits-zh.pdf`;
const avoTenant = "https://www.heyavo.com/v0/products/HOM/document?name=benefit_schedule_en&plan=HOM-T";
const avoLandlord = "https://www.heyavo.com/v0/products/HOM/document?name=benefit_schedule_en&plan=HOM-L";
const qbe = `${docs}qbe-hk-home-insurance-policy-wording-mil.pdf`;
const fwd = `${docs}home-fwd-published-hk.pdf`;
const odPolicy = `${docs}odhk-homev8.pdf`;
const odWeb = "https://www.onedegree.hk/zh-hk/home-insurance";
const zurichPolicy = `${docs}info-zhm-dir-002-04-2023.pdf`; // The PDF itself is ZHM-DIR-002-07-2025.
const qbeWeb = "https://www.qbe.com/hk/zh-hk/personal-insurance/home-insurance";
const zurichWeb = "https://www.zurich.com.hk/zh-hk/products/home/breezy-home-insurance-plan-householder";

function pdf(id: string, text: string, source: string, page: number, value?: number, optional?: true): HomeEvidenceRow {
  return { id, text, source, page, value, optional };
}
function web(id: string, text: string, source: string, value?: number, optional?: true): HomeEvidenceRow {
  return { id, text, source, value, optional };
}

const axaHome = [
  pdf("contents", "以建築面積2,001–2,500呎公寓為例：每保單年度 HK$1,600,000；一般財物每件 HK$150,000。較細公寓保額可能較低。", axa, 7, 1_600_000),
  pdf("liability", "基本第三者法律責任每保單年度 HK$10,000,000；唔計另付保費升級。", axa, 18, 10_000_000),
  pdf("lodging", "Plan B 受保財物意外令住所唔住得，住宿每日 HK$1,500、每保單年度最高 HK$90,000；風雨庇護另計。", axa, 17, 1_500),
];
const blueHome = [
  pdf("contents", "每宗事故及每個受保期 HK$3,000,000，普通家居物品每件／組最高 HK$200,000；電子產品及貴重物品有獨立限額。", blue, 4, 3_000_000),
  pdf("liability", "基本公眾責任 HK$20,000,000；不計自選升級。", blue, 9, 20_000_000),
  pdf("lodging", "每一居所每日 HK$6,000；住宿及膳食等共用 HK$120,000。須屬指定受保事故。", blue, 7, 6_000),
];
const hsbcHome = [
  pdf("contents", "HK$2,000,000；受保人或家人安裝嘅裝置等，每件 HK$200,000；其他裝置及貴重物品另有限額。", hsbc, 23, 2_000_000),
  pdf("liability", "個人法律責任 HK$20,000,000；樓齡超過40年嘅水損索償另有墊底費。", hsbc, 24, 20_000_000),
  pdf("lodging", "財物意外損毀引致，每日 HK$2,000、上限 HK$60,000；指定停電、停水或不能進入另有上限。", hsbc, 23, 2_000),
];
const dahHome = [
  pdf("contents", "每年 HK$1,200,000；一般家居財物每件／每組 HK$120,000。", dah, 2, 1_200_000),
  pdf("liability", "業主或住客法律責任每年 HK$12,000,000。", dah, 3, 12_000_000),
  pdf("lodging", "每年 HK$60,000，每日 HK$2,000；須符合不宜居住等條件。", dah, 2, 2_000),
];
const msigHome = [
  pdf("contents", "每年 HK$1,000,000，普通家居財物每件／套／系列 HK$100,000。", msig, 4, 1_000_000),
  pdf("liability", "每年 HK$8,000,000；包括列明家人、家傭或業主公用地方責任，屬共用限額。", msig, 5, 8_000_000),
  pdf("lodging", "每年上限 HK$50,000；人住臨時居所每日 HK$1,500。寵物寄宿另有每日限額。", msig, 4, 1_500),
];
const bocHome = [
  pdf("contents", "計劃3 每宗事故 HK$1,200,000；一般財物每件 HK$100,000。", boc, 20, 1_200_000),
  pdf("liability", "業主或住客法律責任每宗事故及每年 HK$10,000,000。", boc, 22, 10_000_000),
  pdf("lodging", "受保意外令住所唔住得，每宗事故 HK$60,000，每日 HK$2,000。", boc, 20, 2_000),
];
const zurichHome = [
  web("contents", "綜合計劃建築面積1,501平方呎或以上，家居財物 HK$1,250,000；唔合併自選增加保額。", zurichWeb, 1_250_000),
  pdf("liability", "綜合計劃法律責任每宗意外及每個保險期合計 HK$10,000,000。", zurichPolicy, 19, 10_000_000),
  pdf("lodging", "臨時住宿及膳食每宗意外合計 HK$50,000，並非每日上限。", zurichPolicy, 18),
];
const odHome = [
  web("contents", "尊尚計劃家居財物最高 HK$1,200,000；個別項目再設限額。", odWeb, 1_200_000),
  web("liability", "尊尚計劃第三者責任最高 HK$15,000,000。", odWeb, 15_000_000),
  pdf("lodging", "受保意外令住所不適宜居住，可賠本人、家人或寵物合理臨時住宿費。每日同口徑限額未核到。", odPolicy, 7),
];
const qbeHome = [
  pdf("contents", "家居財物按承保表所選限額，無統一定額作比較。", qbe, 7),
  web("liability", "官網列基本第三者責任最高 HK$10,000,000，實際額度以承保表為準。", qbeWeb, 10_000_000),
  pdf("lodging", "臨時住宿須因合資格事故令住所不適宜居住，限額以承保表為準。", qbe, 9),
];
const prudentialHome = [
  pdf("contents", "家居財物每年 HK$1,500,000；部分物品另有分項限額。", pru, 5, 1_500_000),
  pdf("liability", "第三者法律責任每年 HK$15,000,000；包括列明住戶及業主責任。", pru, 6, 15_000_000),
  pdf("lodging", "因意外損毀而不宜居住，每年 HK$90,000、每日 HK$3,000。", pru, 2, 3_000),
];
const chubbHome = [
  pdf("contents", "家居物品 HK$1,000,000，每件或每套最高 HK$100,000。", chubb, 4, 1_000_000),
  pdf("liability", "個人責任 HK$10,000,000。", chubb, 4, 10_000_000),
  pdf("lodging", "額外住宿開支最高 HK$20,000；未證實同一口徑每日上限。", chubb, 4),
];
const libertyHome = [
  pdf("contents", "家居物品每年 HK$1,500,000；每件 HK$100,000。", liberty, 3, 1_500_000),
  pdf("liability", "個人責任每年 HK$5,000,000。", liberty, 3, 5_000_000),
  pdf("lodging", "受保事故令住所不宜居住，每年 HK$65,000、每日 HK$1,500。", liberty, 3, 1_500),
];
const taipingHistoric = `${docs}china-taiping-icbc-domestic-care-2021-leaflet.pdf`;

export const HOME_REFERENCE_EVIDENCE: Readonly<Record<string, HomeEvidenceProfile>> = {
  "home-fwd": {
    plan: "易安心家居保 · 保特承保小冊子",
    referenceOnly: true,
    rows: [pdf("渠道舊版", "只供參考；未核到同渠道嘅現行保單。", fwd, 1)],
  },
  "home-china-taiping": {
    plan: "居安心 · 工銀亞洲舊分銷冊子",
    referenceOnly: true,
    rows: [pdf("歷史文件", "2021年工銀亞洲渠道只供參考；未核到相符嘅現行保單及限額。", taipingHistoric, 1)],
  },
};

export const HOME_EVIDENCE: Readonly<Record<string, Partial<Record<HomeScenarioId, HomeEvidenceProfile>>>> = {
  "home-blue-cross": {
    tenant: { plan: "家居至專寶+ · 計劃1（租客／住戶）", rows: [
      ...blueHome, pdf("tenant", "公眾責任列明租客責任，係基本公眾責任項目，唔係另加 HK$20,000,000。", blue, 9, 1),
    ] },
    owner: { plan: "家居至專寶+ · 計劃1（自住）", rows: blueHome },
    pet: { plan: "家居至專寶+ · 計劃1（住戶）", rows: [
      pdf("pet-liability", "屬基本公眾責任保障範圍，與其他公眾責任項目共用 HK$20,000,000。", blue, 9, 1),
      pdf("pet-boarding", "受保事故下犬貓臨時住宿，每一居所每日 HK$6,000，與受保人臨時居所／膳食共用總額。", blue, 7, 1),
      pdf("pet-death-theft", "火災、搶劫或爆竊引致寵物身故，每隻 HK$2,500；唔等於寵物本身被盜亦受保。", blue, 7, 1),
    ] },
    helper: { plan: "家居至專寶+ · 計劃1（住戶）", rows: [
      pdf("helper-property", "火災、搶劫或爆竊引致屋內家傭個人物品損失，最高 HK$5,000，每件／組 HK$1,000。", blue, 6, 5_000),
      pdf("helper-comp", "保障表列家庭傭工僱主責任為基本公眾責任分項；未核到列明僱員補償，唔將兩者當成同一項。", blue, 9),
    ] },
    landlord: { plan: "家居至專寶+ · 計劃5（出租業主，未加購）", rows: [
      pdf("rent-loss", "財物受保意外令住宅唔住得，租金損失最高 HK$240,000，最多6個月，每月 HK$40,000；參照前3個月平均租金。", blue, 8, 240_000),
      pdf("default", "需取得有關欠租嘅法院判決，判決後1個月仍未收到欠租；與其他租金損失原因共用限額。", blue, 8, 1),
      pdf("damage", "租客直接及蓄意造成家居物品損失，最高 HK$500,000。", blue, 6, 500_000),
      pdf("liability", "基本公眾責任 HK$10,000,000，涵蓋業主責任及公用地方業主責任；不計自選升級。", blue, 9, 10_000_000),
    ] },
    leaks: { plan: "家居至專寶+ · 計劃1（非矮房）", rows: [
      pdf("excess", "樓齡45年或以下非矮房，家居物品水浸損毀無自負額；同樓齡矮房則為 HK$1,000 或評定損失10%（較高者）。", blue, 11, 0),
      pdf("鄰居財物損毀", "公眾責任項下，樓齡45年或以下第三者財物水浸損毀亦無自負額；仍須符合責任條款。", blue, 11),
    ] },
  },
  "home-hsbc": {
    tenant: { plan: "家居超卓萬全保 · 計劃4（租客）", rows: [
      ...hsbcHome, pdf("tenant", "列明業主固定裝置及設備嘅財物保障，最高 HK$2,000,000，每件 HK$200,000；唔係租客法律責任，唔同家居財物限額相加。", hsbc, 23, 1),
    ] },
    owner: { plan: "家居超卓萬全保 · 計劃4（自住）", rows: hsbcHome },
    pet: { plan: "家居超卓萬全保 · 計劃4（自住）", rows: [
      pdf("pet-liability", "第3節嘅一般法律責任將寵物列為牲畜除外條款嘅例外，但未另訂寵物主人責任；實際須符合一般條件，唔當獨立保障計分。", hsbc, 10),
    ] },
    helper: { plan: "家居超卓萬全保 · 計劃4（自住）＋自選家庭僱工", rows: [
      pdf("helper-property", "自選家庭僱工保障內，家傭個人財物每宗最高 HK$10,000，自負 HK$500。", hsbc, 25, 10_000, true),
      pdf("helper-comp", "僱員補償每次事故 HK$100,000,000，必須在承保表列明。", hsbc, 25, 1, true),
      pdf("helper-medical", "自選家庭僱工保障列住院醫療上限 HK$5,000；住院原因及條件見同一保單第13頁。", hsbc, 25, 1, true),
    ] },
    landlord: { plan: "家居超卓萬全保 · 計劃B（出租業主）", rows: [
      pdf("rent-loss", "財物意外損毀令住宅不適宜居住，最高 HK$75,000，每月 HK$25,000、最多3個月；先扣首兩星期租金。", hsbc, 24, 75_000),
      pdf("default", "另列欠租上限 HK$25,000；取得判決後1個月仍未收到欠款。", hsbc, 24, 1),
      pdf("liability", "個人法律責任 HK$20,000,000；按保單規定出租用途。", hsbc, 24, 20_000_000),
    ] },
    leaks: { plan: "家居超卓萬全保 · 計劃4（自住）", rows: [
      pdf("excess", "樓齡0–40年，家居財物水損每宗自負 HK$1,000；樓齡41–60年為 HK$10,000，較舊按承保表。", hsbc, 24, 1_000),
    ] },
  },
  "home-msig": {
    tenant: { plan: "iHome · 計劃A（租客）", rows: [
      ...msigHome, pdf("tenant", "租客法律責任係家居財物保障嘅分項，最高為總額10%（計劃A 即 HK$100,000），唔係一般第三者責任限額。", msig, 4, 1),
    ] },
    owner: { plan: "iHome · 計劃A（自住）", rows: msigHome },
    pet: { plan: "iHome · 計劃A（自住）", rows: [
      pdf("pet-boarding", "因意外損毀令住所唔住得，寵物寄宿每日 HK$3,000；屬臨時居所／租金損失 HK$50,000 共用項目。", msig, 4, 1),
    ] },
    helper: { plan: "iHome · 計劃A（自住）＋自選家傭保障A", rows: [
      pdf("helper-property", "家傭物品每年 HK$5,000；屬家居財物限額之內。", msig, 4, 5_000),
      pdf("helper-comp", "僱員賠償每次事故 HK$100,000,000。", msig, 6, 1, true),
      pdf("helper-medical", "家傭保障A包括住院醫療費用，每年 HK$5,000。", msig, 6, 1, true),
    ] },
    landlord: { plan: "iHome · 計劃A", rows: [
      pdf("rent-loss", "冊子列臨時居所／租金損失共用每年 HK$50,000；要確認出租身分同對應承保表。", msig, 4),
    ] },
    leaks: { plan: "iHome · 計劃A（多層大廈）", rows: [
      pdf("excess", "樓齡30年或以下家居財物水損自負 HK$1,000 或索償額5%（較高者）；例子為 HK$1,000。", msig, 9, 1_000),
      pdf("滲水及第三者", "小冊子列受保範圍伸延至滲水引起嘅人身傷害或財物損失，仍須按保單條款及責任基礎。", msig, 10),
    ] },
  },
  "home-boc-group-insurance": {
    tenant: { plan: "周全家居綜合險 · 計劃3（住客）", rows: [
      ...bocHome,
      web("租客適用性", "中銀香港列明租客可獲法律責任保障；未核到等同業主裝置財物保障或對租出樓宇獨立責任嘅條款。", "https://www.bochk.com/tc/insurance/family/premier.html"),
    ] },
    owner: { plan: "周全家居綜合險 · 計劃3（自住）", rows: bocHome },
    pet: { plan: "周全家居綜合險 · 計劃3（自住）", rows: [
      pdf("pet-liability", "寵物於住所或大廈公用地方導致第三者身體損傷，每宗事故／每年 HK$50,000；屬法律責任分項。", boc, 22, 1),
    ] },
    helper: { plan: "周全家居綜合險 · 計劃3（自住）＋自選家傭", rows: [
      pdf("helper-property", "住所被爆竊令家傭個人物品損失，每年 HK$15,000，每件／套 HK$4,500，自負 HK$500。", boc, 21, 15_000),
      pdf("helper-comp", "第4章僱員補償每宗事故 HK$100,000,000。", boc, 22, 1, true),
    ] },
    landlord: { plan: "周全家居綜合險 · 計劃3（出租業主）", rows: [
      pdf("rent-loss", "受保意外令住宅唔住得，每宗事故租金損失 HK$60,000。", boc, 20, 60_000),
      pdf("damage", "租客蓄意破壞家居財物，每宗 HK$50,000，每件／套 HK$5,000。", boc, 21, 50_000),
      pdf("liability", "受保住所業主責任及指定大廈公眾地方責任，最多 HK$10,000,000。", boc, 22, 10_000_000),
    ] },
    leaks: { plan: "周全家居綜合險 · 計劃3（自住）", rows: [
      pdf("excess", "爆水管等指定事故；家居財物水損自負 HK$500 或損失10%（較高者），例子為 HK$1,000。", boc, 20, 1_000),
      web("日久失修及滲漏", "爆水管唔等同日久失修或滲漏；官網將後兩者列作主要不保。", "https://www.bochk.com/tc/insurance/family/premier.html"),
    ] },
  },
  "home-dah-sing": {
    tenant: { plan: "樂加家 · 計劃C（租客）", rows: [
      ...dahHome, pdf("tenant", "保障表有列租客責任；唔應把一般責任額當作獨立業主裝置財物上限。", dah, 3, 1),
    ] },
    owner: { plan: "樂加家 · 計劃C（自住）", rows: dahHome },
    pet: { plan: "樂加家 · 計劃C＋自選寵物醫療", rows: [
      pdf("pet-medical", "受保貓狗門診最高每年 HK$3,500、每次 HK$300；X光及化驗每年 HK$2,000、每次 HK$1,000。須符合年齡、晶片及登記要求。", dah, 4, 1, true),
    ] },
    landlord: { plan: "樂加家 · 計劃C（出租業主）", rows: [
      pdf("rent-loss", "受保意外令住所唔住得，最高每年 HK$60,000、每日 HK$2,000。", dah, 2, 60_000),
      pdf("damage", "租客蓄意破壞家居財物，每年 HK$60,000，每件／組 HK$6,000；唔計樓宇額外保障。", dah, 2, 60_000),
      pdf("liability", "業主或住客每年 HK$12,000,000；個別責任按保單。", dah, 3, 12_000_000),
    ] },
    leaks: { plan: "樂加家 · 計劃C（自住）", rows: [
      pdf("excess", "樓齡0–30年，家居財物水損自負 HK$1,000 或最終賠償金額10%（較高者），例子為 HK$1,000。", dah, 4, 1_000),
    ] },
  },
  "home-onedegree": {
    tenant: { plan: "尊尚計劃（租住佔用人）", rows: odHome },
    owner: { plan: "尊尚計劃（自住）", rows: odHome },
    pet: { plan: "尊尚計劃（住戶）＋自選寵物責任及損毀", rows: [
      pdf("pet-boarding", "因合資格意外令住所不能居住，可包括合理寵物臨時住宿。", odPolicy, 7, 1),
      web("pet-liability", "寵物主人第三者責任納入尊尚計劃 HK$15,000,000 共同限額，唔係額外 HK$15,000,000。", odWeb, 1, true),
      pdf("pet-damage", "只限佔用人及列明財物；自負損失10%，唔當寵物醫療。", odPolicy, 20, 1, true),
    ] },
    landlord: { plan: "尊尚計劃（出租業主）＋自選出租保障", rows: [
      web("rent-loss", "受保財物事故嘅租金損失，每月最高 HK$20,000、最多6個月（即最高 HK$120,000）；按條款扣減按金。", odWeb, 120_000, true),
      pdf("default", "欠租須於合理時間採取法律行動，並取得法院收樓令；租金損失期須至少一整月。", odPolicy, 15, 1, true),
      pdf("damage", "受保家居財物須列入租約，並須租客被定罪；官網列每件 HK$20,000、每年 HK$200,000。", odPolicy, 16, 200_000, true),
      web("liability", "尊尚計劃第三者責任最高 HK$15,000,000；出租時只保業主保單持有人。", odWeb, 15_000_000),
      web("出租保障限額表", "每月租金損失及每件租客破壞限額見官網出租保障一欄；細節見保單第15至16頁。", odWeb),
    ] },
    leaks: { plan: "尊尚計劃（自住）", rows: [
      web("突發漏水", "官網列明漏水等家居意外可進入家居財物保障；自負額同承保表而定，唔將維修支援當成全額賠償。", odWeb),
    ] },
  },
  "home-avo": {
    tenant: { plan: "HOM-T 租客 · 自選財物 HK$1,500,000／法律責任 HK$10,000,000", rows: [
      pdf("contents", "租客版家居財物保額可選 HK$600,000 至 HK$1,500,000；以最高可選基本保額示範，另有每件限額。", avoTenant, 1, 1_500_000),
      pdf("lodging", "租客版基本臨時居所每保單年度 HK$45,000、每日 HK$1,000。", avoTenant, 1, 1_000),
      pdf("liability", "租客版基本法律責任可選 HK$5,000,000 至 HK$10,000,000；以最高可選基本保額示範，唔計自選全球責任。", avoTenant, 2, 10_000_000),
      pdf("tenant", "租客責任列為基本項目，唔係另加一份法律責任總額。", avoTenant, 2, 1),
    ] },
    owner: { plan: "HOM-O 自住 · 自選財物 HK$1,500,000／法律責任 HK$10,000,000", rows: [
      pdf("contents", "以自住可選保額中 HK$1,500,000 示範；每件上限按所選額度。", avo, 1, 1_500_000),
      pdf("liability", "以自住可選保額中 HK$10,000,000 示範；自選全球性法律責任另計。", avo, 2, 10_000_000),
      pdf("lodging", "自住基本臨時居所每年 HK$45,000、每日 HK$1,000。", avo, 1, 1_000),
    ] },
    pet: { plan: "HOM-O 自住＋「毛孩保障」", rows: [
      pdf("pet-liability", "指定寵物主人法律責任分項 HK$500,000。", avo, 2, 1, true),
      pdf("pet-death-theft", "受保意外引致寵物身故每隻 HK$5,000、每保單年度 HK$10,000。", avo, 2, 1, true),
      pdf("pet-boarding", "每保單年度 HK$30,000、每日 HK$1,000；須符合家居不宜居住等條件。", avo, 1, 1, true),
    ] },
    helper: { plan: "HOM-O 自住＋「家傭＋」", rows: [
      pdf("helper-property", "「家傭＋」保個人物件每年 HK$4,000，每件／組／套 HK$1,000。呢個唔係僱員補償。", avo, 2, 4_000, true),
      pdf("家傭全球性個人法律責任", "自選分項上限 HK$500,000，唔等於家傭工傷嘅僱員補償。", avo, 2, undefined, true),
    ] },
    landlord: { plan: "HOM-L 業主（出租） · 自選法律責任 HK$10,000,000", rows: [
      pdf("liability", "出租版業主及公用地方責任共用 HK$5,000,000 至 HK$10,000,000 每保單年度基本限額；以最高可選額示範。", avoLandlord, 1, 10_000_000),
      pdf("租金損失（樓宇自選組合）", "自選樓宇項目有租金損失，最高 HK$60,000 或三個月租金，以較低為準；唔計入家居財物事故租金損失。", avoLandlord, 1, undefined, true),
    ] },
  },
  "home-prudential": {
    owner: { plan: "保誠精選「家居寶」 · 卓爾之家（自住）", rows: prudentialHome },
    tenant: { plan: "保誠精選「家居寶」 · 卓爾之家（租客）", rows: [
      ...prudentialHome,
      pdf("tenant", "家居財物涵蓋租客負責或自行添置嘅指定室內裝修及固定裝置，唔係獨立租客法律責任。", pru, 2, 1),
    ] },
    pet: { plan: "保誠精選「家居寶」 · 卓爾之家（自住）", rows: [
      pdf("pet-liability", "家居寵物主人法律責任屬第三者責任；與其他類別責任共用限額。", pru, 3, 1),
    ] },
    helper: { plan: "保誠精選「家居寶」 · 卓爾之家（自住）", rows: [
      pdf("helper-property", "家傭物件納入家居財物保障；未見家傭財物嘅獨立總額，唔當一般家居財物總額計分。", pru, 2),
      pdf("家傭引致第三者損害", "保障僱主就家傭做家務期間疏忽對第三者造成損害嘅指定責任；唔等於僱員補償。", pru, 3),
    ] },
    landlord: { plan: "本站收錄嘅係「家居寶」", referenceOnly: true, rows: [
      web("另外嘅出租業主產品", "保誠另有「業主寶」；唔會將另一張保單嘅租金損失及業主責任計入此產品。", "https://www.prudential.com.hk/tc/products/home-and-pet/pruchoice-home-landlord/"),
    ] },
    leaks: { plan: "保誠精選「家居寶」 · 卓爾之家（自住）", rows: [
      pdf("excess", "一般家居財物水濕自負 HK$250 或損失10%（較高者），例子為 HK$1,000。油漆及牆紙另有自負額。", pru, 3, 1_000),
      pdf("鄰居水濕（不論過失）", "指定由住所引致鄰居財物意外水濕，即使無過失仍可核對合理維修費，每年 HK$8,000。", pru, 3),
    ] },
  },
  "home-chubb": {
    owner: { plan: "我的家居保險 · 計劃C（不計自選保額）", rows: chubbHome },
    tenant: { plan: "我的家居保險 · 計劃C（租客）", rows: [
      ...chubbHome,
      pdf("tenant", "小冊子明確列明適用於租客；未核到業主裝置財物或租客對業主責任嘅指定保障。", chubb, 2),
    ] },
    pet: { plan: "我的家居保險 · 計劃C", rows: [
      pdf("動物引致損失", "小冊子將家居或野生動物引致嘅損失列入主要不保，唔等於所有寵物相關保障均不保。", chubb, 5),
    ] },
    helper: { plan: "我的家居保險 · 計劃C", rows: [
      pdf("helper-property", "家傭家居物品最高 HK$6,000；屬第一部分家居物品。", chubb, 4, 6_000),
    ] },
    landlord: { plan: "我的家居保險 · 計劃C＋自選建築物保障", rows: [
      pdf("樓宇事故租金損失", "受保建築物因受保事故不宜居住時，租金損失最高 HK$50,000；唔當作家居財物事故租金損失。", chubb, 4, undefined, true),
    ] },
    leaks: { plan: "我的家居保險 · 計劃C（高樓）", rows: [
      pdf("excess", "高樓家居物品固定管道漏水等，自負 HK$1,500 或評定損失10%（較高者），例子為 HK$1,500。矮房 HK$2,000 起。", chubb, 5, 1_500),
    ] },
  },
  "home-liberty": {
    owner: { plan: "Home Protector Plus · Plan 3（自住）", rows: libertyHome },
    tenant: { plan: "Home Protector Plus · Plan 3（租客）", rows: [
      ...libertyHome,
      web("tenant", "官網列明第三者責任適用於租客；未核到租客對業主責任或業主裝置嘅獨立條款。", "https://www.libertyinternational.com/hk-en/home-protector-plus"),
    ] },
    helper: { plan: "Home Protector Plus · Plan 3＋自選家傭 Plan B", rows: [
      pdf("helper-comp", "自選 Plan B 列僱員補償，小冊子無列同口徑銀碼。", liberty, 4, 1, true),
      pdf("helper-property", "自選 Plan B 家傭個人物品每年 HK$10,000、每件 HK$2,500。", liberty, 4, 10_000, true),
      pdf("helper-medical", "自選 Plan B 住院及手術費每日 HK$300、每次手術 HK$12,000、每年 HK$20,000；每次住院自負 HK$300。", liberty, 4, 1, true),
    ] },
  },
  "home-zurich": {
    tenant: { plan: "自在家居 · 綜合計劃（租客，建築面積1,501呎或以上）", rows: [
      ...zurichHome,
      pdf("tenant", "列明租客對所住樓宇受損嘅法律責任；純因租約訂明先要負嘅責任除外。", zurichPolicy, 11, 1),
    ] },
    leaks: { plan: "自在家居 · 綜合計劃（自住）", rows: [
      pdf("excess", "家居財物因水濕造成嘅受保損毀，每次自負 HK$1,000。唔用其他事故嘅 HK$500。", zurichPolicy, 20, 1_000),
    ] },
    owner: { plan: "自在家居 · 綜合計劃（自住，建築面積1,501呎或以上）", rows: zurichHome },
    pet: { plan: "自在家居 · 綜合計劃（住戶）", rows: [
      pdf("pet-liability", "基本法律責任列明同住寵物於香港意外造成他人受傷或財物損毀嘅責任；唔等於寵物醫療。", zurichPolicy, 11, 1),
    ] },
    helper: { plan: "自在家居 · 綜合計劃（住戶）", rows: [
      pdf("家傭引致第三者損害", "第2節列家傭工作時造成第三者身體損傷或財物損毀嘅指定責任，唔當作家傭僱員補償。", zurichPolicy, 11),
    ] },
    landlord: { plan: "本站收錄嘅係住戶保險", referenceOnly: true, rows: [
      web("另外嘅出租業主產品", "蘇黎世另有業主保險，唔會將另一張保單嘅保障計入此住戶保險。", "https://www.zurich.com.hk/zh-hk/products/home/breezy-home-insurance-plan-landlord"),
    ] },
  },
  "home-qbe": {
    tenant: { plan: "家居綜合保險（租客）", rows: [
      ...qbeHome,
      pdf("tenant", "第3部分列明租客就業主留下使用嘅財物、固定裝置或設備對業主負有嘅責任；上限按承保表。", qbe, 12, 1),
    ] },
    owner: { plan: "家居綜合保險（自住）", rows: qbeHome },
    pet: { plan: "家居綜合保險（自住）", rows: [
      pdf("pet-boarding", "受保事故令住宅不宜居住等情況下包合資格臨時寄宿，賠償以承保表為準。", qbe, 9, 1),
      pdf("pet-death-theft", "寵物意外身故或被盜可受保，賠償以承保表為準；疾病而死唔當意外。", qbe, 9, 1),
    ] },
    helper: { plan: "家居綜合保險（自住）＋自選家傭僱主責任", rows: [
      pdf("helper-comp", "第6部分列明合資格家傭工傷或職業病嘅僱主賠償責任；以承保表為準，不適用於已出租物業。", qbe, 14, 1, true),
      web("家傭僱主責任上限", "官網自選保障最高 HK$100,000,000，實際按承保表。", qbeWeb, undefined, true),
    ] },
    landlord: { plan: "家居綜合保險（出租用途）", rows: [
      pdf("樓宇保險租金損失", "如租出樓宇因列明事故不適用作原有用途可賠租金損失，按承保表。唔當作已核到家居財物事故租金上限。", qbe, 10),
    ] },
    leaks: { plan: "家居綜合保險（自住）", rows: [
      pdf("水管爆裂例外", "條款列出爆裂、漏水或溢流水箱、水管或排水渠嘅例外；適用自負額以承保表為準。", qbe, 9),
    ] },
  },
  "home-axa": {
    tenant: { plan: "「卓越」豐盛優居樂 · Plan B（租客，建築面積2,001–2,500呎公寓）", rows: [
      ...axaHome,
      pdf("tenant", "Plan A／B 租客因意外損毀承租樓宇、業主或前業主嘅傢俬及固定裝置而負法律責任，可保合理維修費；共用第2部分總限額。", axa, 11, 1),
    ] },
    owner: { plan: "「卓越」豐盛優居樂 · Plan B（自住，建築面積2,001–2,500呎公寓）", rows: axaHome },
    helper: { plan: "「卓越」豐盛優居樂 · Plan B（自住）", rows: [
      pdf("helper-property", "每名家傭個人財物 HK$10,000，每件 HK$1,000；並非僱員補償。", axa, 17, 10_000),
    ] },
    landlord: { plan: "「卓越」豐盛優居樂 · Plan D（出租業主，未加購）", rows: [
      pdf("rent-loss", "合資格財物損毀令住所不宜居住，最多3個月，共 HK$75,000，每月 HK$25,000；先扣首兩星期租金。", axa, 18, 75_000),
      pdf("liability", "第2部分基本第三者法律責任每保單年度 HK$10,000,000。", axa, 18, 10_000_000),
      pdf("租金損失升級", "可將租金損失總上限升至 HK$120,000，每月 HK$40,000，最多3個月；唔同基本限額相加。", axa, 19, undefined, true),
    ] },
    leaks: { plan: "「卓越」豐盛優居樂 · Plan B（自住）", rows: [
      pdf("excess", "家居財物通常為 HK$1,000 或損失10%（較高者），但承保表可列不同水損或風災自負額，所以唔用一般條款假設例子金額。", axa, 11),
    ] },
  },
  "home-fwd": {
    tenant: { plan: "易安心家居保 · 保特承保小冊子", referenceOnly: true, rows: [
      pdf("tenant", "小冊子列租客對樓宇結構及業主裝置嘅法律責任；渠道現行產品及完整條款待核，不計分。", fwd, 3),
    ] },
    owner: { plan: "易安心家居保 · 保特承保小冊子", referenceOnly: true, rows: [
      pdf("contents", "小冊子列家居財物最高 HK$500,000；渠道現行產品及完整條款待核，不計分。", fwd, 3),
    ] },
    helper: { plan: "易安心家居保 · 保特承保小冊子", referenceOnly: true, rows: [
      pdf("helper-property", "舊渠道冊子列家傭財物每件 HK$1,000；未核到現行同渠道條款。", fwd, 2),
    ] },
  },
  "home-china-taiping": {
    pet: { plan: "居安心 · 工銀亞洲舊分銷冊子", referenceOnly: true, rows: [
      pdf("pet-liability", "舊分銷冊子列寵物第三者責任，唔代表現行保障。", taipingHistoric, 1),
    ] },
    helper: { plan: "居安心 · 工銀亞洲舊分銷冊子", referenceOnly: true, rows: [
      pdf("helper-comp", "舊分銷冊子列自選家傭保險，唔代表現行保障。", taipingHistoric, 1, undefined, true),
    ] },
  },
};
