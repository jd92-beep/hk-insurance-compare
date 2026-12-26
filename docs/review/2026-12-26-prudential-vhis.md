# 保誠自願醫保 ｜ 2026-12-26（香港）

先查 [政府名單](https://www.vhis.gov.hk/tc/consumer_corner/list-plans.html)、[保誠四款醫保](https://www.prudential.com.hk/tc/products/health/medical/prudential-VHIS-series/)，再用完整編號及新保／續保適用日揀版本。逐份來源及 SHA-256 在 [產品索引](../maintenance/policy-metadata/130-prudential.json) 及各編號的認可文件紀錄。日期不混用：下表為公司適用時點；四款標準保費表均自 **2026-10-01** 起。

|產品及完整編號數|適用時點|每次更新必核對|
|---|---|---|
|自主 S00026 × 1|2023-04-01 起新單及現有保單|年度42萬只合計(a)–(l)。表列基本／附加按性別交錯，政府一覽表只比基本。|
|靈活自主 F00013 × 16|2024-10-01 起生效或續保|基本只供續保。附加新保不能當整單價。額外醫療是選配，按每年每傷病，網絡及非網絡共用總限額，另有升房折算及90日重算條件。|
|尚賓 F00050 × 16|2023-04-01 起生效或續保|亞洲、全球（美國除外）× 兩幣 × 四自付費。非單一全球保障；地域外事故、升房和標準計法分開。年度、終身限額只按表列項目。|
|摯稱心 F00068 × 6|2023-04-01 起生效新單|同一認可編號舊單須重查批單。額外醫療的每傷病額度不可當全年總額。網絡成像豁免只限指定部位及檢測。|

## 文件落差

- 逐級對照政府及保誠中英文文件（78 對）及稅項、醫院定義獨立補充（156 對）。去除頁眉、頁碼、空白等再逐段核對，非宣稱不同 PDF 的位元相同。公司 F00068 中文「摰／摯」以認可資料為準。
- [自主醫院補充](https://www.vhis.gov.hk/doc/certifiedplan/sp/S00026/S00026-Hospital-Definition-c.pdf) 及 [摯稱心補充](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00068/F00068-Hospital-Definition-c.pdf) 政府寫 2023-04-01，公司合併文件寫保單生效日。舊保單須按生效日、續保及附加批單；不追溯套用。
- [10Life 尚賓 96,000 自付費](https://www.10life.com/zh-HK/products/medical/PRU-PRUHealthVHISVIPPlan-SEMIPRIVATE-GLOBALexUS-96000d-HKD-Male-NS) 年度及終身上限與 [條款第41頁](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00050/F00050-12-000-01-PlanDoc-c.pdf#page=41) 一致。其住院模擬未能確認既用自付費及其他保險抵扣，不能推斷新年度首次入院全賠。4,488 見於歷史表，現行下次生日35歲為 4,662.40；第三方投保年齡等條件未能重建，不指稱其計算錯誤。
- 回贈是附條件日後抵費，不是即減。MKTX/PF0997C 的醫保條款只取首三頁；僱員／家屬另三組截止日，不合併推算。

## 費表及定位回歸

1. 新保出生15日至實歲80，按下次生日找價（實歲30／60 → 表31／61）。政府39表共11,532格；公司可比7,660格逐格相符；政府另列3,872格靈活自主基本續保價。標準一覽表男女各99個可比格相符，0歲空格不作零。費表不含徵費、個別核保或主約。
2. [F00050-01](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00050/F00050-01-000-04-StandardPremium-Bilingual.pdf) 表61為 HK$54,226.40；[F00068-01](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00068/F00068-01-000-01-StandardPremium-Bilingual.pdf) 表55女為 HK$10,817.61。兩者公司原頁亦吻合，勿採搜尋擷取錯字。
3. 變更時重核實體欄位與 PDF.js 字序。尚賓每行含兩至三組年齡，只標選中一組；摯稱心左右年齡欄位置不同。執行 `node --experimental-strip-types --test tests/prudential-vhis.test.mjs` 及 `node --experimental-strip-types scripts/verify_vhis_highlights.mjs`。本輪抽14個邊界／常用年齡及條款、補充文件共993次名單實點；產品頁390／1400寬逐齡核對9,396行、23,064個價格。不是逐一投保或核保測試。
