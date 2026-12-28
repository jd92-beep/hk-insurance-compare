import type { HomeEvidenceProfile, HomeEvidenceRow, HomeScenarioId } from "./homeRanking";

const docs = "/docs/brochures/";
const axa = `${docs}home-axa-hk.pdf`;
const blue = `${docs}blue-cross-hk-homesafe-plus-brochure-20251204.pdf`;
const bluePolicy = `${docs}blue-cross-hk-homesafe-plus-policy-hms2601.pdf`;
const hsbc = `${docs}hsbc-residencesurance-policy-tc.pdf`;
const boc = `${docs}bochk-premier-home-comprehensive-policy.pdf`;
const dah = `${docs}dah-sing-homesure-ps-hms092024.pdf`;
const dahGuide = `${docs}dahsing-wmd_gi_homesure.pdf`;
const msig = `${docs}msig-ihome_insurance_brochure_jul_2026.pdf`;
const pru = `${docs}prudential-hk-pruchoice-home-brochure.pdf`;
const pruHomePolicy = `${docs}prudential-hk-pruchoice-home-policy-0324.pdf`;
const chubb = `${docs}chubb-mhg-brochure-2022-revamp.pdf`;
const chubbArchive = `${docs}chubb-hk-mhg-wording-092022-distributor.pdf`;
const liberty = `${docs}liberty-hk-home-protector-plus-brochure.pdf`;
const avo = `${docs}avo-home-hom-o-benefits-zh.pdf`;
const avoTenant = `${docs}avo-home-hom-t-benefits-zh.pdf`;
const avoLandlord = `${docs}avo-home-hom-l-benefits-zh.pdf`;
const avoTerms = `${docs}avo-home-hom-o-policy-zh.pdf`;
const avoEnglish = `${docs}avo-home-hom-o-policy-en.pdf`;
const qbe = `${docs}qbe-hk-home-plus-brochure-202609.pdf`;
const fwd = `${docs}home-fwd-published-hk.pdf`;
const fwdTerms = `${docs}bolttech-fwd-easy-homecare-ahep-2023-08.pdf`;
const odPolicy = `${docs}odhk-homev8.pdf`;
const odGuide = `${docs}onedegree-home-brochure-zh.pdf`;
const zurichPolicy = `${docs}info-zhm-dir-002-04-2023.pdf`; // The PDF itself is ZHM-DIR-002-07-2025.
const qbePolicy = `${docs}qbe-hk-home-plus-hpkhpq-2026.pdf`;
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
  { ...pdf("lodging", "Plan B 合資格臨時住宿每日最高 HK$1,500、每保單年度最高 HK$90,000。正文寫受保意外令住所不宜居住，保額表另指家居財物受損，須核對兩者。", axa, 8, 1_500),
    requires: ["住宿保額表"] },
  pdf("住宿保額表", "第1.2節保額表指家居財物意外損失或損毀，風雨庇護另計。", axa, 17),
];
const blueHome = [
  pdf("contents", "每宗事故及每個受保期 HK$3,000,000，普通家居物品每件／組最高 HK$200,000；電子產品及貴重物品有獨立限額。", blue, 4, 3_000_000),
  pdf("liability", "基本公眾責任 HK$20,000,000；不計自選升級。", blue, 9, 20_000_000),
  pdf("lodging", "每一居所每日 HK$6,000；住宿及膳食等共用 HK$120,000。須屬指定受保事故。", blue, 7, 6_000),
];
const hsbcHome = [
  pdf("contents", "HK$2,000,000；受保人或家人安裝嘅裝置等，每件 HK$200,000；其他裝置及貴重物品另有限額。", hsbc, 21, 2_000_000),
  pdf("liability", "個人法律責任 HK$20,000,000；樓齡超過40年，第三者水損每宗自負 HK$7,500。", hsbc, 22, 20_000_000),
  pdf("lodging", "財物意外損毀引致，每日 HK$2,000、上限 HK$60,000；指定停水電或不能進入滿24小時，另各限每保單年5日及 HK$10,000，同因只賠一項。", hsbc, 21, 2_000),
];
const dahHome = [
  pdf("contents", "每年 HK$1,200,000；一般家居財物每件／每組 HK$120,000。", dah, 12, 1_200_000),
  pdf("liability", "業主或住客法律責任每年 HK$12,000,000，連伸延及相關法律費用共用。", dah, 12, 12_000_000),
  { ...pdf("lodging", "臨時居所每年 HK$60,000，每日 HK$2,000。", dah, 12, 2_000),
    requires: ["住宿條件"] },
  pdf("住宿條件", "因受保意外致居所損毀並經公司判斷不宜住，按實際必需合理開支賠償。同一意外不能兼取租金損失。", dah, 14),
];
const msigPolicy = `${docs}msig-ihome-ihmad04.pdf`;
const msigHome = [
  pdf("contents", "每年 HK$1,000,000，普通家居財物每件／套／系列 HK$100,000。", msig, 4, 1_000_000),
  pdf("家財自負額", "一般每宗自負 HK$500，水損等指定情況另計。排名比較保額，唔係扣除自負額後嘅實賠。", msigPolicy, 3),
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
  pdf("lodging", "第1節受保事故令住所不宜居住，香港另覓同類居所及／或膳食的必要合理費用，至原住所可再次居住為止。每宗意外合計 HK$50,000，並非每日上限。", zurichPolicy, 18),
];
const odHome = [
  pdf("contents", "尊尚計劃家居財物最高 HK$1,200,000；一般每件最高 HK$100,000，分項另有限額。", odGuide, 1, 1_200_000),
  pdf("liability", "尊尚計劃第三者責任最高 HK$15,000,000；須成立受保法律責任。", odGuide, 1, 15_000_000),
  pdf("lodging", "住所因意外財損不能居住，尊尚香港臨時住宿最高 HK$100,000；寵物每日 HK$2,000，唔係住客每日上限。", odPolicy, 7),
];
const qbeHome = [
  pdf("contents", "住客卓越家居財物最高 HK$1,500,000；貴重物品等另有分項上限。", qbe, 12, 1_500_000),
  pdf("liability", "卓越第三者責任最高 HK$10,000,000；第1部財物及第2部樓宇分列，不累加。", qbe, 14, 10_000_000),
  { ...pdf("lodging", "受保事故令住所不宜居住，英文冊列每日 HK$2,500，合計為家居財物保額10%。按合理必要費用，唔係定額津貼。", qbe, 5, 2_500),
    requires: ["臨時住宿自負額", "臨時住宿條件"] },
  pdf("臨時住宿自負額", "自負額表另列 HK$2,500，同英文冊日額相同；實際計法要睇承保表。", qbe, 16),
  pdf("臨時住宿條件", "住所因受保損失不宜居住，修復等期間合理必要費用最長6個月；其他成因期限另計。", qbePolicy, 18),
];
const prudentialHome = [
  pdf("contents", "家居財物每年 HK$1,500,000；部分物品另有分項限額。", pru, 2, 1_500_000),
  pdf("liability", "第三者法律責任每年 HK$15,000,000；包括列明住戶及業主責任。", pru, 3, 15_000_000),
  pdf("lodging", "受保損毀令住所不宜居住，修復期間實付嘅合理額外租金每年最高 HK$90,000、每日 HK$3,000。", pru, 2, 3_000),
];
const chubbHome = [
  pdf("contents", "計劃C家居物品每保單年度 HK$1,000,000，唔計 DIY Plan 可選上限。", chubb, 4, 1_000_000),
  pdf("每件或每套", "一般物品每件或每套最高 HK$100,000；指定物品另有較低上限。", chubb, 4),
  { ...pdf("liability", "計劃C個人責任最高 HK$10,000,000，須對第三者意外傷亡或財物損毀負法律責任。", chubb, 4, 10_000_000), requires: ["法律責任"] },
  pdf("法律責任", "英文冊列第三者意外身故、受傷或財物受損，唔係所有意外自動有賠償。", chubb, 7),
  pdf("lodging", "額外住宿開支最高 HK$20,000；未證實同一口徑每日上限。", chubb, 4),
];
const libertyHome = [
  pdf("contents", "家居財物每年 HK$1,500,000、每件 HK$100,000，每宗自負 HK$250。未核實樓宇結構保障。", liberty, 3, 1_500_000),
  pdf("liability", "疏忽令第三者受傷或財物受損，個人責任每年 HK$5,000,000。", liberty, 3, 5_000_000),
  pdf("lodging", "受保事故令住所不宜居住，每年 HK$65,000、每日 HK$1,500。", liberty, 3, 1_500),
];
const easyHomeJurisdiction = pdf("判決限制", "原審判決須來自香港有司法管轄權嘅法院，喺香港執行外地判決嘅命令亦唔保。", fwdTerms, 8);
const easyHomeLiability = {
  ...pdf("liability", "住戶、業主或個人身份：每宗或同一來源連串事故共用 HK$5,000,000，須符合原審判決條件。", fwdTerms, 7, 5_000_000),
  requires: ["判決限制"],
};
const easyHomeResidents = [
  pdf("contents", "家居財物每年 HK$500,000，一般每件最高 HK$100,000；貴重物品另有分項限額。", fwd, 2, 500_000),
  easyHomeLiability,
  easyHomeJurisdiction,
  pdf("lodging", "第1節事故令住所唔住得，自住業主或仍須交租嘅租客每日最高 HK$1,000、每期 HK$50,000，屬財物總額以外。", fwdTerms, 4, 1_000),
];
const taipingHistoric = `${docs}china-taiping-icbc-domestic-care-2021-leaflet.pdf`;

export const HOME_REFERENCE_EVIDENCE: Readonly<Record<string, HomeEvidenceProfile>> = {
  "home-china-taiping": {
    plan: "居安心 · 工銀亞洲舊分銷冊子",
    referenceOnly: true,
    rows: [pdf("歷史文件", "2021年工銀亞洲渠道只供參考；未核到相符嘅現行保單及限額。", taipingHistoric, 1)],
  },
};

export const HOME_EVIDENCE: Readonly<Record<string, Partial<Record<HomeScenarioId, HomeEvidenceProfile>>>> = {
  "home-blue-cross": {
    tenant: { plan: "家居至專寶+ · 計劃1（租客／住戶）", rows: [
      ...blueHome, pdf("tenant", "公眾責任列明租客責任，須租住及佔用居所，意外損毀租用樓宇，純合約責任不保。唔係另加保額。", bluePolicy, 30, 1),
    ] },
    owner: { plan: "家居至專寶+ · 計劃1（自住）", rows: blueHome },
    pet: { plan: "家居至專寶+ · 計劃1（住戶）", rows: [
      pdf("pet-liability", "限香港境內，與其他公眾責任共用 HK$20,000,000，家犬或家貓須獲公契及管理規則允許。", blue, 9, 1),
      pdf("犬貓限制", "動物責任除外，只有公契與管理規則允許嘅家犬或家貓例外。", bluePolicy, 34),
      pdf("pet-boarding", "合資格犬貓臨時住宿每居所每日 HK$6,000，與住戶住宿及膳食共用總額，須住戶或受保人臨時住宿可賠。", blue, 7, 1),
      pdf("pet-death-theft", "居所內火災、搶劫或爆竊直接致犬貓3個月內身故，每隻 HK$2,500、合共 HK$5,000，發現後24小時內報警。", blue, 7, 1),
      pdf("pet-medical", "限居所內火災、搶劫或爆竊直接致傷，發現後24小時內報警，3個月內必要合理醫療費每居所最高 HK$5,000。唔包一般睇獸醫。", blue, 7, 1),
      pdf("寵物醫療條件", "只適用於計劃1至3，同一事故多隻寵物按限額均分。", bluePolicy, 27),
      pdf("pet-damage", "家居物品不保動物造成嘅損毀。", bluePolicy, 33, 0),
    ] },
    helper: { plan: "家居至專寶+ · 計劃1（住戶）", rows: [
      { ...pdf("helper-property", "火災、搶劫或爆竊引致屋內全職同住家傭個人物品損失，最高 HK$5,000，每件／組 HK$1,000。發現後24小時內須報警。", blue, 6, 5_000),
        requires: ["同住僱員條件", "家傭物品報案"] },
      pdf("同住僱員條件", "家傭須有僱傭合約、全職同住並喺居所內處理家務。", bluePolicy, 23),
      pdf("家傭物品報案", "須於發現損失後24小時內向警方報案。", bluePolicy, 26),
      pdf("helper-comp", "家傭履職時引致第三者損害嘅僱主責任，並非家傭受傷嘅僱員補償，唔將兩者當成同一項。", bluePolicy, 30),
    ] },
    landlord: { plan: "家居至專寶+ · 計劃5（出租業主，未加購）", rows: [
      pdf("rent-loss", "財物受保意外令住宅唔住得，租金損失最高 HK$240,000，最多6個月，每月 HK$40,000；參照前3個月平均租金。", blue, 8, 240_000),
      pdf("default", "需取得有關欠租嘅法院判決，判決後1個月仍未收到欠租；與其他租金損失原因共用限額。", blue, 8, 1),
      pdf("damage", "租客直接蓄意損毀居所內受保家居物品，最高 HK$500,000，須於發現後24小時內報警、租客被裁定相關罪行。", blue, 6, 500_000),
      pdf("定罪條件", "須符合保單列明嘅報警及刑事定罪條件。", bluePolicy, 26),
      pdf("租金扣減", "按事發前3個月平均租金，扣租金按金同欠租客款項。少於1個月租金不賠，另有空置及租約限制。", bluePolicy, 28),
      pdf("liability", "基本公眾責任 HK$10,000,000，涵蓋業主責任及公用地方業主責任；不計自選升級。", blue, 9, 10_000_000),
    ] },
    leaks: { plan: "家居至專寶+ · 計劃1（非矮房）", rows: [
      pdf("excess", "樓齡45年或以下非矮房，家居物品水浸損毀無自負額；同樓齡矮房則為 HK$1,000 或評定損失10%（較高者）。", blue, 11, 0),
      pdf("鄰居財物損毀", "公眾責任項下，樓齡45年或以下第三者財物水浸損毀亦無自負額；仍須符合責任條款。", blue, 11),
    ] },
  },
  "home-hsbc": {
    tenant: { plan: "家居超卓萬全保 · 計劃4（租客）", rows: [
      ...hsbcHome, pdf("tenant", "只限租約列明須由租客負責嘅業主固定裝置及設備，最高 HK$2,000,000，每件 HK$200,000；唔係租客法律責任，唔同家居財物限額相加。", hsbc, 21, 1),
    ] },
    owner: { plan: "家居超卓萬全保 · 計劃4（自住）", rows: hsbcHome },
    pet: { plan: "家居超卓萬全保 · 計劃4（自住）", rows: [
      pdf("pet-liability", "第3節嘅一般法律責任將寵物列為牲畜除外條款嘅例外，但未另訂寵物主人責任；實際須符合一般條件，唔當獨立保障計分。", `${docs}hsbc-hk-residencesurance-policy.pdf`, 10),
    ] },
    helper: { plan: "家居超卓萬全保 · 計劃4（自住）＋自選家庭僱工", rows: [
      pdf("helper-property", "自選家庭僱工保障內，家傭個人財物每宗最高 HK$10,000，自負 HK$500。", hsbc, 22, 10_000, true),
      pdf("helper-comp", "僱員補償每次事故 HK$100,000,000，必須在承保表列明；月薪達 HK$10,000 不適用（第20頁）。", hsbc, 22, 1, true),
      pdf("helper-medical", "自選家庭僱工保障列住院醫療上限 HK$5,000；住院原因及條件見同一保單第12頁。", hsbc, 22, 1, true),
      pdf("家傭住院條件", "保單列明，生效起14天內患病或不適不賠；網上報價頁卻寫4星期。須先問清楚適用版本，唔好假設第15天起一定受保。", hsbc, 12, undefined, true),
    ] },
    landlord: { plan: "家居超卓萬全保 · 計劃B（出租業主）", rows: [
      pdf("rent-loss", "財物意外損毀令住宅不適宜居住，最高 HK$75,000，每月 HK$25,000、最多3個月；先扣首兩星期租金，損失不足一整月不保（第10頁）。", hsbc, 22, 75_000),
      pdf("租金損失條件", "須扣首兩星期租金；租金損失不足一整月不保。", hsbc, 10),
      pdf("default", "欠租上限 HK$25,000，唔係每月；取得判決後1個月仍未收到欠款。", hsbc, 22, 1),
      pdf("出租期間盜竊", "英文第1項列明，住所全部或部分出租或借出期間嘅盜竊不保。唔好將家居財物總額當作租客盜竊保障。", `${docs}hsbc-hk-residencesurance-policy.pdf`, 8),
      pdf("中文分租條文", "中文版寫分租或借出，整租前請向安盛確認適用條款。", hsbc, 8),
      pdf("liability", "個人法律責任 HK$20,000,000；樓齡超過40年，第三者水損每宗自負 HK$7,500。", hsbc, 22, 20_000_000),
    ] },
    leaks: { plan: "家居超卓萬全保 · 計劃4（自住）", rows: [
      pdf("excess", "家居財物水損（非火災、閃電或爆炸）0–40年每宗自負 HK$1,000，41–60年 HK$10,000，逾60年按承保表；另核對較高自負額、分項例外及新保樓齡限制。", hsbc, 22, 1_000),
    ] },
  },
  "home-msig": {
    tenant: { plan: "iHome · 計劃A（租客）", rows: [
      ...msigHome, pdf("tenant", "租客責任限指定事故，例如固定水管漏水損及業主裝置。最高為家居財物限額10%（計劃A 即 HK$100,000），唔係所有租約責任。", msig, 4, 1),
    ] },
    owner: { plan: "iHome · 計劃A（自住）", rows: msigHome },
    pet: { plan: "iHome · 計劃A（自住）", rows: [
      pdf("pet-boarding", "受保意外令住所唔住得，寵物寄宿每日 HK$3,000；同臨時居所共用 HK$50,000，唔係寵物醫療。", msig, 4, 1),
    ] },
    helper: { plan: "iHome · 計劃A（自住）＋自選家傭保障A", rows: [
      pdf("helper-property", "同住家傭留喺屋企嘅個人物品每宗及每年 HK$5,000；計入家居財物總額。", msig, 4, 5_000),
      pdf("helper-comp", "僱員賠償每次事故 HK$100,000,000。", msig, 6, 1, true),
      pdf("helper-medical", "家傭保障 A 住院期間醫療及手術每人每保險期合共 HK$5,000，唔計保障 B 嘅額外項目。", msigPolicy, 31, 1, true),
      pdf("住院等候期", "保障 A 醫療及相關費用由生效日起有14日等候期。", msigPolicy, 33),
    ] },
    landlord: { plan: "iHome · 計劃A", rows: [
      pdf("rent-loss", "家居物品項係租客繼續支付嘅租金。樓宇項雖提到應收租金，亦列明出租除外，未有適用批單前唔當成收租保障。", `${docs}msig-ihome-ihmad04.pdf`, 26),
    ] },
    leaks: { plan: "iHome · 計劃A（多層大廈）", rows: [
      pdf("excess", "樓齡30年或以下家居財物水損自負 HK$1,000 或索償額5%（較高者）；例子為 HK$1,000。", msig, 9, 1_000),
      pdf("樓齡證明", "未能證明樓齡等情況，自負額按 HK$10,000 或索償額20%較高者，另核承保表。", msigPolicy, 3),
      pdf("滲水及第三者", "冊子列滲漏及相關人傷或財物損失，要符合理賠條件；維修不善或逐漸老化唔受保。個人責任水損一般每宗自負 HK$3,000。", msig, 2),
    ] },
  },
  "home-boc-group-insurance": {
    tenant: { plan: "周全家居綜合險 · 計劃3（住客）", rows: [
      ...bocHome.map(row => row.id === "contents" ? {
        ...row, text: row.text + " 出租住所嘅盜竊或爆竊另有除外。",
        requires: ["出租住所盜竊除外"],
      } : row),
      pdf("出租住所盜竊除外", "第1章排除住所或其任何部分出租或分租時嘅家財盜竊或爆竊損失。租客請先確認適用範圍，唔好當家財上限係失竊賠額。", `${docs}bochk-premier-home-comprehensive-policy-en.pdf`, 7),
      pdf("租客適用性", "包括住客責任，但由受保人保管或控制嘅財物一般除外，部分租用另有例外；唔可當成獨立租客財物額。", `${docs}bochk-premier-home-comprehensive-policy-en.pdf`, 10),
    ] },
    owner: { plan: "周全家居綜合險 · 計劃3（自住）", rows: bocHome },
    pet: { plan: "周全家居綜合險 · 計劃3（自住）", rows: [
      pdf("pet-liability", "寵物於住所或大廈公用地方導致第三者身體損傷，每宗事故／每年 HK$50,000；屬法律責任分項。", boc, 22, 1),
    ] },
    helper: { plan: "周全家居綜合險 · 計劃3（自住）＋自選家傭", rows: [
      pdf("helper-property", "住所被爆竊令家傭個人物品損失，每年 HK$15,000，每件／套 HK$4,500，自負 HK$500。", boc, 21, 15_000),
      pdf("helper-comp", "第4章自選僱員補償每宗事故 HK$100,000,000，須已投保並載於承保表，家傭投保年齡18至60歲。", boc, 22, 1, true),
    ] },
    landlord: { plan: "周全家居綜合險 · 計劃3（出租業主）", rows: [
      pdf("rent-loss", "受保意外令住宅唔住得，實際租金損失每宗最多 HK$60,000，每日 HK$2,000。", boc, 20, 60_000),
      pdf("damage", "租客蓄意破壞家居財物，每宗 HK$50,000，每件／套 HK$5,000，須符合起訴條件。", boc, 21, 50_000),
      pdf("liability", "受保住所業主責任及指定大廈公眾地方責任共用 HK$10,000,000 上限。", boc, 22, 10_000_000),
      pdf("租客惡意破壞條件", "租客須於法庭被起訴，公共空間財物不保。", boc, 4),
      pdf("出租限制", "只保業主。貴重及易碎品、家人、全球個人責任、家傭及寵物責任不適用。", boc, 23),
    ] },
    leaks: { plan: "周全家居綜合險 · 計劃3（自住）", rows: [
      pdf("excess", "爆水管等指定事故；家居財物水損自負 HK$500 或損失10%（較高者），例子為 HK$1,000。", boc, 20, 1_000),
      pdf("滲漏例外", "滲漏一般不保，颱風或暴風直接破壞樓宇結構、雨水由缺口滲入造成毀壞另有例外。", boc, 5),
    ] },
  },
  "home-dah-sing": {
    tenant: { plan: "樂加家 · 計劃C（租客）", rows: [
      ...dahHome, pdf("tenant", "租約下指定樓宇及居所內非自有家居財物意外損壞責任，受託人責任除外，共用第二節限額。", dah, 16, 1),
    ] },
    owner: { plan: "樂加家 · 計劃C（自住）", rows: dahHome },
    pet: { plan: "樂加家 · 計劃C＋自選寵物醫療", rows: [
      pdf("pet-medical", "另購受保貓狗醫療合共每年 HK$3,500。門診每次 HK$300；X光及化驗每年 HK$2,000、每次 HK$1,000，兩項各限每日一次。", dah, 13, 1, true),
      pdf("地區及自負額", "限在香港受傷或患病及在港接受治療。門診、X光及化驗每次分別自負 HK$100、HK$500。", dah, 19),
      pdf("年齡及等候期", "須同住、領牌及植晶片。首14日及指定已有病症不保，滿10歲須公司特別接納。", dah, 19),
      pdf("動物責任除外", "家貓狗屬動物除外嘅例外，未列專項寵物責任保障，不另加分。", dah, 17),
    ] },
    helper: { plan: "樂加家 · 計劃C（聘請家傭）", rows: [
      pdf("家庭成員定義", "保單把喺居所聘用嘅家傭列入家庭成員。", dah, 14),
      pdf("家居財物範圍", "合資格財物共用家居財物保障，未列獨立家傭財物上限，不以全屋總額計分。", dah, 14),
      pdf("僱員受傷", "第二節不保僱員身體損傷，不能當作家傭僱員補償。", dah, 17),
    ] },
    landlord: { plan: "樂加家 · 計劃C（出租業主）", rows: [
      { ...pdf("rent-loss", "租金損失每年最高 HK$60,000、每日 HK$2,000。", dah, 12, 60_000),
        requires: ["租金條件"] },
      pdf("租金條件", "受保意外時須有付租租客居住，賠修復期間嘅租金損失，唔保欠租。同一意外不能兼取臨時住宿費。", dah, 14),
      { ...pdf("damage", "租客蓄意破壞家居財物每年 HK$60,000，每件／組 HK$6,000；唔計自選樓宇。", dah, 12, 60_000),
        requires: ["起訴條件"] },
      pdf("liability", "業主或住客每年 HK$12,000,000，連伸延及相關法律費用共用。", dah, 12, 12_000_000),
      pdf("起訴條件", "付租租客須已在法庭被起訴，公共空間內嘅家居財物除外。", dah, 14),
      pdf("出租限制", "居所或部分出租嘅盜竊損失另有除外，唔等於租客蓄意破壞。", dah, 16),
    ] },
    leaks: { plan: "樂加家 · 計劃C（自住）", rows: [
      pdf("excess", "樓齡0–30年，家居財物水損自負 HK$1,000 或最終賠償金額10%（較高者），例子為 HK$1,000。", dahGuide, 4, 1_000),
    ] },
  },
  "home-onedegree": {
    tenant: { plan: "尊尚計劃（租住佔用人）", rows: odHome },
    owner: { plan: "尊尚計劃（自住）", rows: odHome },
    pet: { plan: "尊尚計劃（住戶）＋自選寵物責任及損毀", rows: [
      pdf("pet-boarding", "合資格事故令住所不能居住，香港合理臨時住宿包括寵物，每日寵物分限 HK$2,000。", odPolicy, 7, 1),
      pdf("pet-liability", "寵物主人責任計入尊尚 HK$15,000,000 共同限額；限列明同住貓狗，危險犬、鬥犬及大型犬等除外。", odGuide, 1, 1, true),
      pdf("pet-damage", "只限佔用者及十種指定財物；每項 HK$2,000、每年 HK$10,000，等候30天，自負損失10%，並非寵物醫療。", odPolicy, 20, 1, true),
      pdf("寵物損毀上限", "每項與年度賠款上限見小冊子，須另購。", odGuide, 1),
    ] },
    landlord: { plan: "尊尚計劃（出租業主）＋自選出租保障", rows: [
      pdf("rent-loss", "受保事故令物業不能居住，租金損失每月最高 HK$20,000、最多6個月（即最高 HK$120,000）；扣按金，受平均月租等限制。", odGuide, 1, 120_000, true),
      pdf("default", "限有效已加蓋印花租約。欠租須於合理時間採取法律行動及獲法院收樓令狀，損失至少一整月。", odPolicy, 15, 1, true),
      pdf("damage", "受保家財須列入租約，並須租客因蓄意破壞按條例被定罪。每件 HK$20,000、每年 HK$200,000。", odPolicy, 16, 200_000, true),
      pdf("liability", "尊尚第三者責任最高 HK$15,000,000；出租時只保業主保單持有人。", odGuide, 1, 15_000_000),
      pdf("租客破壞限額表", "每項及合計限額見小冊子出租保障一欄。", odGuide, 1),
    ] },
    leaks: { plan: "尊尚計劃（自住）", rows: [
      pdf("excess", "家居財物水濕損失每項索償自負 HK$1,500 或經調整損失10%（取較高者）。以 HK$10,000 水損計，自負 HK$1,500。", odGuide, 1, 1_500),
      pdf("第三者水損", "第三者責任水濕損失按 HK$1,500 或經調整損失10%取高；例子唔計樓下索償或修喉。", odGuide, 1),
      pdf("同一事故自負額", "同一事故涉及多節索償只付最高適用自負額，唔係逐節相加。", odPolicy, 24),
    ] },
  },
  "home-avo": {
    tenant: { plan: "HOM-T 租客 · 自選財物 HK$1,500,000／法律責任 HK$10,000,000", rows: [
      pdf("contents", "租客版家居財物保額可選 HK$600,000 至 HK$1,500,000；以最高可選基本保額示範，另有每件限額。", avoTenant, 1, 1_500_000),
      pdf("lodging", "租客版基本臨時居所每保單年度 HK$45,000、每日 HK$1,000。", avoTenant, 1, 1_000),
      pdf("liability", "租客版基本法律責任可選 HK$5,000,000 至 HK$10,000,000；以最高可選基本保額示範，唔計自選全球責任。", avoTenant, 2, 10_000_000),
      pdf("責任限額", "同一事故或同一來源的一系列事故合計受第2節上限限制。", avoEnglish, 5),
      { ...pdf("tenant", "租客責任屬基本項目，保障租住樓宇受損引致嘅法律責任，唔係額外保額。", avoTenant, 2, 1),
        requires: ["租約責任限制"] },
      pdf("租約責任限制", "單靠租約先產生、原本唔需要承擔嘅責任不保。", avoTerms, 7),
    ] },
    owner: { plan: "HOM-O 自住 · 自選財物 HK$1,500,000／法律責任 HK$10,000,000", rows: [
      pdf("contents", "以自住可選保額中 HK$1,500,000 示範；每件上限按所選額度。", avo, 1, 1_500_000),
      pdf("liability", "以自住可選基本保額 HK$10,000,000 示範；自選全球責任屬分項，唔直接加落基本上限。", avo, 2, 10_000_000),
      pdf("責任限額", "同一事故或同一來源的一系列事故合計受第2節上限限制。", avoEnglish, 5),
      pdf("lodging", "自住基本臨時居所每年 HK$45,000、每日 HK$1,000。", avo, 1, 1_000),
    ] },
    pet: { plan: "自住或租客＋「毛孩保障」", rows: [
      { ...pdf("pet-liability", "指定寵物喺香港引致嘅主人法律責任分項 HK$500,000。", avo, 2, 1, true),
        requires: ["責任限額"] },
      pdf("責任限額", "同源事故受第2節總上限限制，分項唔係額外保額。", avoEnglish, 5, undefined, true),
      { ...pdf("pet-death-theft", "指定意外直接引致寵物身故，每隻 HK$5,000、每保單年度 HK$10,000。唔係單憑失蹤或被偷就賠。", avo, 2, 1, true),
        requires: ["寵物身故條件"] },
      pdf("寵物身故條件", "限居所火災或盜竊、街頭襲擊、在香港乘搭公共交通工具、持械搶劫等列明事故。", avoTerms, 9, undefined, true),
      pdf("pet-boarding", "每保單年度 HK$30,000、每日 HK$1,000；須符合家居不宜居住等條件。", avo, 1, 1, true),
      pdf("租客版毛孩保障", "租客亦可加購，臨時居所見第1頁，主人責任及意外身故見第2頁，唔重複計分。", avoTenant, 1, undefined, true),
    ] },
    helper: { plan: "自住或租客＋「家傭＋」", rows: [
      pdf("helper-comp", "法律責任條款排除《僱員補償條例》下僱員因工傷亡責任。", avoTerms, 8, 0),
      { ...pdf("helper-property", "「家傭＋」保住所內個人物件每年 HK$4,000，每件／組／套 HK$1,000。呢個唔係僱員補償。", avo, 2, 4_000, true),
        requires: ["家傭身份", "個人物件限制"] },
      pdf("家傭身份", "限從海外聘用、合約有效嘅全職同住家傭。", avoEnglish, 2, undefined, true),
      pdf("個人物件限制", "電子器材、貴重物品同金錢唔計。", avoEnglish, 3, undefined, true),
      pdf("責任限額", "同源事故受第2節總上限限制，家傭責任分項唔係額外保額。", avoEnglish, 5, undefined, true),
      pdf("家傭全球性個人法律責任", "自選分項上限 HK$500,000，唔等於家傭工傷嘅僱員補償。", avo, 2, undefined, true),
      pdf("租客版家傭＋", "租客亦可加購同額家傭個人物件及指定個人責任保障。", avoTenant, 2, undefined, true),
    ] },
    landlord: { plan: "HOM-L 出租業主（單一租客）· 法律責任 HK$10,000,000＋自選樓宇保障", rows: [
      pdf("liability", "出租版業主及公用地方責任共用 HK$5,000,000 至 HK$10,000,000 每保單年度基本限額；以最高可選額示範。", avoLandlord, 1, 10_000_000),
      { ...pdf("rent-loss", "須加購樓宇保障；受保家居財物事故令單位無法居住，租金損失上限 HK$60,000 或3個月租金，以較低者為準。按第6節餘額足夠嘅上限比較，唔係保證賠償。", avoLandlord, 1, 60_000, true),
        requires: ["財物損毀觸發", "租金扣減", "多人租約限制", "樓宇共用上限", "承按人收款"] },
      { ...pdf("default", "須採取法律行動，法院就欠租頒令裁決後一個月內仍未能取回。屬同一租金損失保障，唔係另加一筆保額。", avoTerms, 10, 1, true),
        requires: ["租金扣減", "多人租約限制", "樓宇共用上限", "承按人收款"] },
      pdf("樓宇共用上限", "租金損失同樓宇共用第6節總上限：HK$5,000,000 或保單列表列明嘅借貸餘額，以較低者為準。", avoEnglish, 8, undefined, true),
      pdf("承按人收款", "物業有按揭，第6節賠款付予承按人，唔係直接付業主。", avoEnglish, 12, undefined, true),
      pdf("財物損毀觸發", "保單第6.3.1(1)項列明第1.1節受保家居財物意外損失或損毀，導致住所唔住得。", avoTerms, 10, undefined, true),
      pdf("租金扣減", "要扣除租客按金；少於一個月租金嘅損失不保。", avoTerms, 11, undefined, true),
      pdf("多人租約限制", "租約列多過一名租客一般不保，除非全部租客均死於警方確認嘅謀殺或自殺。", avoTerms, 11, undefined, true),
    ] },
    leaks: { plan: "自住 · 水損自負額按投保資料而定", rows: [
      pdf("滲漏責任除外", "第2節排除滲漏引致嘅指定法律責任。列有水損自負額，唔等於所有漏水事故都有保障。", avoEnglish, 7),
      web("excess", "官網「自負額列表」（2026年12月20日）：家居財物水損取 HK$1,500–20,000 或評定損失 10–15% 較高者。未能確定例子適用嘅單一自負額，唔用最低值計分。", "https://www.heyavo.com/zh-hk/products/home"),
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
      pdf("受保寵物定義", "03/24 保單排除列明格鬥狗隻及指定須領牌嘅瀕危寵物。", pruHomePolicy, 18),
    ] },
    helper: { plan: "保誠精選「家居寶」 · 卓爾之家（自住）", rows: [
      pdf("helper-property", "家傭物件屬家居財物，每件最高 HK$150,000；未見家傭物件獨立總額，唔以財物總額計分。", pru, 2),
      pdf("家傭引致第三者損害", "保障僱主就合資格家傭做家務時疏忽造成第三者損害嘅指定責任；唔等於僱員補償。", pru, 3),
      pdf("家傭及物件定義", "03/24 保單列明全職等條件，唔好假設鐘點工受保。家傭貴重財物、戶外物件等不保。", pruHomePolicy, 18),
    ] },
    landlord: { plan: "本站收錄嘅係「家居寶」", referenceOnly: true, rows: [
      web("另外嘅出租業主產品", "保誠另有「業主寶」；唔會將另一張保單嘅租金損失及業主責任計入此產品。", "https://www.prudential.com.hk/tc/products/home-and-pet/pruchoice-home-landlord/"),
    ] },
    leaks: { plan: "保誠精選「家居寶」 · 卓爾之家（自住）", rows: [
      pdf("excess", "一般家居財物水濕自負 HK$250 或損失10%（較高者），例子為 HK$1,000。油漆及牆紙另有自負額。", pru, 3, 1_000),
      pdf("鄰居水濕（不論過失）", "指定由住所引致鄰居財物意外水濕，即使無過失仍可核對合理維修費，每年 HK$8,000。", pru, 3),
      pdf("水濕和解條件", "03/24 保單列明支付呢項賠款，就當作該宗事故嘅完全及最終協議。", pruHomePolicy, 14),
    ] },
  },
  "home-chubb": {
    owner: { plan: "我的家居保險 · 計劃C（不計自選保額）", rows: [
      ...chubbHome,
      pdf("空置通知", "09/2022 中介存檔：連續空置逾30日須即時書面通知，現行條款須再確認。", chubbArchive, 21),
    ] },
    tenant: { plan: "我的家居保險 · 計劃C（租客）", rows: [
      ...chubbHome,
      pdf("tenant", "小冊子明確列明適用於租客；未核到業主裝置財物或租客對業主責任嘅指定保障。", chubb, 2),
      pdf("租客身分", "09/2022 中介存檔：受保人定義排除與投保業主訂立租約嘅租客。唔好假設業主保單連租客一齊保，須核對現行條款。", chubbArchive, 8),
    ] },
    pet: { plan: "我的家居保險 · 計劃C", rows: [
      pdf("動物引致損失", "小冊子將家居或野生動物引致嘅損失列入主要不保，唔等於所有寵物相關保障均不保。", chubb, 5),
      pdf("寵物引致責任", "09/2022 中介存檔列明家養動物（包括貓狗）引致嘅責任不保。未確定現行版本，不按一般責任上限計分。", chubbArchive, 13),
    ] },
    helper: { plan: "我的家居保險 · 計劃C", rows: [
      pdf("helper-property", "家傭家居物品最高 HK$6,000；屬第一部分家居物品。", chubb, 4, 6_000),
      pdf("同住條件", "09/2022 中介存檔：外傭須按僱傭合約受僱並長期同住，現行條款須確認。", chubbArchive, 6),
      pdf("工傷責任", "09/2022 中介存檔將法定僱員補償責任另列為不保，唔可以家傭物品保障代替。", chubbArchive, 13),
    ] },
    landlord: { plan: "我的家居保險 · 計劃C＋自選建築物保障", rows: [
      pdf("樓宇事故租金損失", "受保建築物因受保事故不宜居住時，租金損失最高 HK$50,000；唔當作家居財物事故租金損失。", chubb, 4, undefined, true),
      pdf("租金限制", "09/2022 中介存檔：須有正式第三方租約且不能循其他途徑追回，最多6個月實際租金，唔係欠租保障。現行適用性須確認。", chubbArchive, 17, undefined, true),
      pdf("空置限制", "09/2022 中介存檔：建築物連續空置逾90日屬該節不保，另有逾30日通知條件。", chubbArchive, 18, undefined, true),
    ] },
    leaks: { plan: "我的家居保險 · 計劃C（高樓）", rows: [
      { ...pdf("excess", "高樓家居物品因固定管道爆裂等造成的受保水損，自負 HK$1,500 或評定損失10%（較高者），例子為 HK$1,500。矮房 HK$2,000 起。", chubb, 5, 1_500), requires: ["固定管道"] },
      pdf("固定管道", "中文用「漏水」，英文列固定喉管爆裂，不能由自負額推斷一般滲漏受保。", chubb, 9),
    ] },
  },
  "home-liberty": {
    owner: { plan: "Home Protector Plus · Plan 3（自住）", rows: libertyHome },
    tenant: { plan: "Home Protector Plus · Plan 3（租客）", rows: [
      ...libertyHome,
      web("tenant", "官網列業主或租戶法律責任；未核到租客對業主責任或業主裝置嘅獨立條款。", "https://www.libertyinternational.com/hk-zh/home-protector-plus"),
    ] },
    landlord: { plan: "Home Protector Plus · 業主投保資格", rows: [
      pdf("出租限制", "投保表列有業主身份，未確認出租單位適用嘅條款，唔將住戶保額計作收租保障。", `${docs}liberty-home-protector-plus-agent-202410.pdf`, 1),
    ] },
    leaks: { plan: "Home Protector Plus · 水管爆裂", rows: [
      pdf("事故範圍", "小冊子舉例水管爆裂，未列慢性滲漏條件，唔將一般家財自負額當成水損自負額。", liberty, 2),
    ] },
    helper: { plan: "Home Protector Plus · Plan 3＋自選家傭 Plan B", rows: [
      pdf("自選保費", "家傭 B 另加年費 HK$780，表價已含徵費。", liberty, 5, undefined, true),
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
      pdf("pet-liability", "法律責任列明同住寵物於香港意外造成他人受傷或財物損毀嘅責任；唔等於寵物醫療。", zurichPolicy, 11, 1),
    ] },
    helper: { plan: "自在家居 · 綜合計劃（住戶）", rows: [
      pdf("家傭引致第三者損害", "第2節列全職同住家傭工作時造成第三者受傷或財物損毀嘅指定責任，境外另有連續30日限制，唔當作僱員補償。", zurichPolicy, 11),
    ] },
    landlord: { plan: "本站收錄嘅係住戶保險", referenceOnly: true, rows: [
      web("另外嘅出租業主產品", "蘇黎世另有業主保險，唔會將另一張保單嘅保障計入此住戶保險。", "https://www.zurich.com.hk/zh-hk/products/home/breezy-home-insurance-plan-landlord"),
    ] },
  },
  "home-qbe": {
    tenant: { plan: "住客卓越（租戶）", rows: [
      ...qbeHome,
      pdf("tenant", "第1部已投保，對業主留下供租客使用嘅財物、固定裝置及設備所負法律責任，按第3部條款。", qbePolicy, 27, 1),
    ] },
    owner: { plan: "住客卓越（自住）", rows: qbeHome },
    pet: { plan: "住客卓越", rows: [
      pdf("pet-boarding", "樓宇受損獲接納索償、唔住得兼臨時住所唔收寵物，家貓或家犬合理寄宿費最高 HK$3,000。", qbe, 13, 1),
      pdf("pet-death-theft", "寵物意外身故或強行破門出入被盜等最高 HK$2,000，須有持有證明，疾病身故除外。", qbe, 13, 1),
    ] },
    helper: { plan: "住客卓越＋自選家傭僱主責任", rows: [
      pdf("helper-comp", "在港受僱工作期間因意外或職業病傷亡嘅法定責任，最高 HK$100,000,000；同一事故涉及多人合計。", qbe, 15, 1, true),
      pdf("helper-property", "住所內家傭個人物品保額為家居財物10%（卓越 HK$1,500,000 × 10%＝HK$150,000），每項 HK$2,500。", qbePolicy, 16, 150_000),
    ] },
    landlord: { plan: "出租業主卓越", rows: [
      pdf("樓宇租金損失", "樓宇事故及合資格欠租共用最高6個月、HK$100,000 或樓宇保額10%取較高。唔當作家居財物事故租金上限。", qbe, 14),
      pdf("default", "須有欠租判決後1個月仍欠款、扣按金；欠租超過按金起14日內須採取法律程序，另受租約等限制。", qbePolicy, 24, 1),
      pdf("liability", "出租業主卓越第三者責任最高 HK$10,000,000。", qbe, 14, 10_000_000),
    ] },
    leaks: { plan: "住客卓越（自住）", rows: [
      pdf("excess", "樓齡10年，家居財物水損自負 HK$500 或損失10%取較高。例子損失 HK$10,000，自負 HK$1,000。", qbe, 8, 1_000),
      pdf("水管爆裂例外", "第1部地下水除外設水箱、喉管或去水渠爆裂、滲漏及溢流例外，不代表一般慢性滲漏亦保。", qbePolicy, 19),
      pdf("清渠及維修", "第2部另列堵塞同管渠實物損毀有因果關係時嘅清理及維修。一般清渠費除外，須核對實際損毀。", qbePolicy, 20),
    ] },
  },
  "home-axa": {
    tenant: { plan: "「卓越」豐盛優居樂 · Plan B（租客，建築面積2,001–2,500呎公寓）", rows: [
      ...axaHome,
      { ...pdf("tenant", "Plan A／B 租客因意外損毀承租樓宇、業主或前業主嘅傢俬及固定裝置而負法律責任，可保合理維修費；共用第2部分總限額。", axa, 11, 1),
        requires: ["租約限制", "還原費限制"] },
      pdf("租約限制", "純因協議而額外承擔的責任不保。", axa, 12),
      pdf("還原費限制", "第2.1節不包自然損耗或還原住所費用。", axa, 12),
    ] },
    owner: { plan: "「卓越」豐盛優居樂 · Plan B（自住，建築面積2,001–2,500呎公寓）", rows: axaHome },
    pet: { plan: "「卓越」豐盛優居樂 · Plan B（自住）", rows: [
      pdf("寵物及家居財物除外責任", "第1節不保動物本身，亦不保家養動物咬、抓、撕毀或弄污財物。未確認其他寵物保障，唔當成全面不保。", axa, 11),
    ] },
    helper: { plan: "「卓越」豐盛優居樂 · Plan B（自住）", rows: [
      pdf("helper-comp", "第2節第三者責任不保受僱人因工受傷嘅僱主責任，唔代替僱員補償保險。", axa, 12, 0),
      { ...pdf("helper-property", "每名同住家傭在住所的個人財物每期 HK$10,000，每件 HK$1,000，並非僱員補償。", axa, 17, 10_000),
        requires: ["家傭財物限制"] },
      pdf("家傭財物限制", "不保紙幣、可轉讓票據或非該家傭的財物。", axa, 9),
    ] },
    landlord: { plan: "「卓越」豐盛優居樂 · Plan D（出租業主，未加購）", rows: [
      { ...pdf("rent-loss", "合資格家居財物（不計貴重物品）受損令住所不宜居住，最多3個月，合共 HK$75,000，每月 HK$25,000；先扣首兩星期租金。", axa, 18, 75_000),
        requires: ["租金損失條件", "損租計算"] },
      pdf("租金損失條件", "須有有效簽署租約，損失至少一整月；並非欠租保障。", axa, 12),
      pdf("損租計算", "須有付租租客，按事故前3個月平均租金計實際損失。", axa, 12),
      pdf("liability", "第2部分基本第三者法律責任每保單年度 HK$10,000,000。", axa, 18, 10_000_000),
      pdf("租金損失升級", "可將租金損失總上限升至 HK$120,000，每月 HK$40,000，最多3個月；唔同基本限額相加。", axa, 19, undefined, true),
    ] },
    leaks: { plan: "「卓越」豐盛優居樂 · Plan B（自住，九龍灣私人樓宇、樓齡10年、實用面積400呎或以下）", rows: [
      pdf("excess", "安盛試算確認第1節水損自負額 HK$1,000 或損失10%（取較高）；本例損失 HK$10,000，自負 HK$1,000。若承保表另列自負額則按該表。", axa, 11, 1_000),
      web("試算條件", "2026-12-27 試算，2016年落成，2027-01-11 起保，無天台、花園或泳池。唔係樓宇保障或者樓下索償，亦同保費表內2015年落成嘅例子唔同。", "https://www.axa.com.hk/zh/home-insurance-protection/"),
    ] },
  },
  "home-fwd": {
    tenant: { plan: "易安心家居保 · 保特承保（租客）", rows: [
      ...easyHomeResidents,
      { ...pdf("tenant", "租客責任包括租用樓宇同業主固定裝置，純因租約額外承擔嘅責任除外，唔另加保額。", fwdTerms, 8, 1), requires: ["liability", "判決限制"] },
    ] },
    owner: { plan: "易安心家居保 · 保特承保（自住）", rows: easyHomeResidents },
    landlord: { plan: "易安心家居保 · 保特承保（出租）", rows: [
      easyHomeLiability,
      easyHomeJurisdiction,
      pdf("出租限制", "出租畀其他人時財物只保列明風險。未見獨立租金損失或欠租金額，唔用家居財物額代替。", fwdTerms, 4),
      pdf("damage", "合法身處住所者嘅惡意破壞不保。", fwdTerms, 4, 0),
    ] },
    pet: { plan: "易安心家居保 · 保特承保（家犬貓）", rows: [
      { ...pdf("pet-liability", "動物責任除外對家犬、家貓有例外，仍受第2節法律責任條件限制，冇獨立保額。", fwdTerms, 7, 1), requires: ["判決限制"] },
      easyHomeJurisdiction,
      pdf("pet-damage", "家畜造成嘅財物損失列為不可保風險。", fwdTerms, 3, 0),
    ] },
    helper: { plan: "易安心家居保 · 保特承保（同住家傭）", rows: [
      pdf("helper-property", "同住家傭合資格個人物品每件 HK$1,000，每次及每期共 HK$5,000。", fwdTerms, 6, 5_000),
      pdf("受僱人士限制", "個人責任不包受僱人士身體受傷，唔好當係家傭僱員補償。", fwdTerms, 7),
    ] },
    leaks: { plan: "易安心家居保 · 保特承保（自住）", rows: [
      { ...pdf("excess", "受保財物水損每宗自負 HK$1,000；唔係第三者財物自負額。", fwdTerms, 6, 1_000), requires: ["慢性滲漏"] },
      pdf("慢性滲漏", "逐漸發生嘅原因列為不可保風險。", fwdTerms, 3),
    ] },
  },
  "home-china-taiping": {
    pet: { plan: "居安心 · 工銀亞洲舊分銷冊子", referenceOnly: true, rows: [
      pdf("pet-liability", "舊分銷冊子列寵物第三者責任，唔代表現行保障。", taipingHistoric, 1),
    ] },
    helper: { plan: "居安心 · 太平2021年1月舊冊", referenceOnly: true, rows: [
      pdf("helper-comp", "太平公司舊冊列自選家傭保險（18至60歲），未確認現行保障。", `${docs}china-taiping-hk-domestic-care-202101.pdf`, 1, undefined, true),
    ] },
  },
};
