# 中銀集團保險｜保單維護

產品：6 項 · [完整資料（JSON）](boc-group-insurance.json) · [公司索引](README.md)

查閱日期是資料核對日，不等同保障或保費生效日；最終適用版本仍須核對正式保單、續保通知及批單。

## 一眼查版本

按產品名查看版本、適用範圍和出處。「—」表示未單列這類文件，並非不保或免費。同一產品多個日期分屬不同版本或級別，不能一律套用最遲日期。

| 產品／認可編號 | 條款或認可版本生效 | 費率生效 | 覆核日 | 狀態 |
| --- | --- | --- | --- | --- |
| [粵港澳大灣區人身意外綜合保障計劃](#policy-accident-boc-group-insurance)<br>條款版本：PAA-P-2025-V06<br>小冊子版本：PAA-L-BAY-2025-V03 | 未列明 | 未列明 | 2026-12-28 | 已覆核，見限制 |
| [智幫手家傭保障計劃](#policy-domestic-helper-boc-group-insurance)<br>條款版本：LDE/LDF/ODE-P-2020-V01<br>小冊子版本：LDE/LDF/ODE-L-2022-V00 | 未列明 | 未列明 | 2026-12-29 | 已覆核，見限制 |
| [周全家居綜合險](#policy-home-boc-group-insurance)<br>條款版本：HCD-P/N-2020-V00<br>小冊子版本：HFM-L-2024-V04、HGM-L-2024-V01 | 未列明 | 未列明 | 2026-12-29 | 已覆核，見限制 |
| [F00028 · 中銀靈活自願醫保計劃認可產品](#policy-medical-boc-group-insurance) | 2021-04-01<br>補充文件：2022-03-01<br>補充文件：2023-04-01 | 未列明 | 2026-12-28 | 名冊在列<br>名冊已覆核，見限制 |
| [S00035 · 中銀標準自願醫保計劃認可產品](#policy-medical-boc-group-insurance) | 2021-04-01<br>補充文件：2022-03-01<br>補充文件：2023-04-01 | 未列明 | 2026-12-28 | 名冊在列<br>名冊已覆核，見限制 |
| [汽車保險-私家車](#policy-motor-boc-group-insurance)<br>條款版本：港粵通商業險銀行連結本 · SHA 57939747d996、港粵通交強險銀行連結本 · SHA 994df3e64d08 等 3 項，詳見 JSON<br>小冊子版本：MPS/MPY-2023-L-BOC-V00 | 未列明 | — | 2026-12-28 | 已覆核，見限制 |
| [「環宇智選」旅遊保障計劃](#policy-travel-boc-group-insurance)<br>條款版本：UTC/UTK-P-2026-V06<br>小冊子版本：UTC/UTK-L-2024-V06 | 未列明 | 未列明 | 2026-12-28 | 已覆核，見限制 |

<a id="policy-accident-boc-group-insurance"></a>

## 粵港澳大灣區人身意外綜合保障計劃

- 產品 ID：`accident-boc-group-insurance` · 類別：accident
- 狀態：active · 已覆核，見限制 · 覆核日：2026-12-28
- 產品版本：中銀香港大灣區渠道：PAA-P-2025-V06 保單連 GHM 批單及 PAA-L-BAY-2025-V03 保障與全年保費表。
- 官方產品頁：[來源 1](https://www.bochk.com/tc/insurance/medical/accident.html)
- [premium_sample](https://www.bochk.com/dam/insurance/premium_tc.pdf) · 2026-12-28 · 大灣區版 · 年繳 · 按投保人職業、級別及家庭組合（20 行；假設詳見 JSON）

**本次變更**

- 確認中銀集團即時投保連往中銀香港大灣區版，按 GHM 批單及 PAA-P-2025-V06 重列5個職業與計劃組合，4個家庭身份各級表費20列。補足醫療、看護、緊急支援、職業與年齡例外及官網常見問題。 補意外後30天書面資料、緊急情況或直接相關併發症3日通知，連結年齡、境外支援及私家車牌照定義。 2026-12-28：緊急送院與治療後護送分列，後者限額表列單程經濟客位一張。補職業改變、折扣退回、終止、重複索償及爭議時限、恐怖主義除外。重核20組表價及網上新單優惠。

**限制及待確認**

- 官網投保要登入。中途退保FAQ的最低額及例外與保單酌情條文並列。不採無據的骨折、住院現金或3倍，醫療表同列每宗及每人每年，緊急支援地域及返程須先向供應商查明。 私家車付費身份中英文需連同牌照定義確認。 2026-12-28：銀行表按組合及職業，不以年齡定價。另渠道居住資格及折扣不能移用。爭議時限及退款按正式保單及實際適用支付方式確認。

**文件及來源**

| 類型／認可編號 | 官方文件／來源 | 版本及生效日期 | 查閱／來源狀態 | 涉及欄位及頁數 |
| --- | --- | --- | --- | --- |
| 條款<br>— | [官方文件](https://www.bochk.com/dam/insurance/PA/PAA_Policy_CN.pdf)<br>[來源頁](https://www.bochk.com/tc/insurance/medical/accident.html) | 文件版本：PAA-P-2025-V06<br>文件生效：未列明<br>第1頁文件代碼；附批單按承保表適用，生效日未列。 | 查閱：2026-12-28<br>核對時與官網相符 | 欄位：citations[100]、citations[101]、citations[102]、citations[103] 等 137 項，詳見 JSON<br>頁：3、6、8、9 等 25 項，詳見 JSON |
| 保費表<br>— | [官方文件](https://www.bochk.com/dam/insurance/premium_tc.pdf)<br>[來源頁](https://www.bochk.com/tc/insurance/medical/accident.html) | 文件版本：PAA-L-BAY-2025-V03<br>保費生效：未列明<br>第1頁文件代碼；大灣區客戶保費表，費率生效日未列。 | 查閱：2026-12-28<br>核對時與官網相符 | 欄位：citations[13]、citations[14]、citations[15]、citations[16] 等 12 項，詳見 JSON<br>頁：1 |
| 小冊子<br>— | [官方文件](https://www.bochk.com/dam/insurance/coverage_tc.pdf)<br>[來源頁](https://www.bochk.com/tc/insurance/medical/accident.html) | 文件版本：PAA-L-BAY-2025-V03<br>文件生效：未列明<br>第1頁文件代碼；大灣區客戶版本，生效日未列。 | 查閱：2026-12-28<br>核對時與官網相符 | 欄位：citations[0]、citations[23]、citations[39]、coverage[5] 等 6 項，詳見 JSON<br>頁：2、4 |
| 其他文件<br>— | [官方文件](https://www.bochk.com/dam/insurance/Personal_Accident_Comprehensive_Protection_Plan_faq_tc.pdf)<br>[來源頁](https://www.bochk.com/tc/insurance/medical/accident.html) | 文件版本：未列明<br>文件生效：未列明<br>第1頁為大灣區人身意外常見問題，未列版本及生效日。 | 查閱：2026-12-28<br>核對時與官網相符 | 欄位：citations[21]、citations[24]、citations[31]、citations[42] 等 14 項，詳見 JSON<br>頁：1、2 |
| 網頁<br>— | [外部來源](https://www.bochk.com/dam/insurance/popup/PA/popup_t.html) | 文件版本：未列明<br>文件生效：未列明 | 查閱：未列明<br>外部來源 | 欄位：citations[108]、promo、source_urls[5]<br>頁：— |
| 網頁<br>— | [外部來源](https://www.bochk.com/tc/insurance/medical/accident.html) | 文件版本：未列明<br>文件生效：未列明 | 查閱：未列明<br>外部來源 | 欄位：citations[6]、key_terms[6]、official_buy_url、source_urls[0]<br>頁：— |

完整欄位、本機路徑及 SHA-256 請查看[本公司 JSON](boc-group-insurance.json) · [返回一覽](#一眼查版本)

<a id="policy-domestic-helper-boc-group-insurance"></a>

## 智幫手家傭保障計劃

- 產品 ID：`domestic-helper-boc-group-insurance` · 類別：domestic-helper
- 狀態：active · 已覆核，見限制 · 覆核日：2026-12-29
- 產品版本：中銀香港渠道保單 LDE/LDF/ODE-P-2020-V01、2026年12月推廣版小冊子及保費表。保險期、批註及保費按個別承保表。
- 官方產品頁：[來源 1](https://www.bocgins.com/smarthelper/)
- [premium_sample](https://www.bochk.com/dam/insurance/domestichelper/revamp/Premium_tc.pdf) · 2026-12-28 · 中銀香港 · 每名家傭、整段保險期的表列費用（折扣前）（10 行；假設詳見 JSON）
- [premium_trials[0]](https://www.bocgins.com/smarthelper/) · 2026-12-28 · 中銀集團保險直銷 · 每名家傭 · 官網85折試算，未填優惠編碼或中銀信用卡（10 行；假設詳見 JSON）

**本次變更**

- 換上同網址但內容已更新的2026年12月中銀香港小冊子。逐級確認年齡5歲或以下、75歲或以上，危疾及提早終止例外。10筆表價可開原文，另用保險公司網站切換取得10筆折後價。 補兩次提早終止按保單年度、90日從較後復效起計及誠信發現和報警時限。補充本地與外籍不同保障原文。 分級檢查：法律責任摘要保留住所內事故及飲食中毒不保。 外傭兩級保留遣返指定除外及危疾給付後終止，本地家務不適用。 2026-12-28：核對銀行表及直銷匿名試算各10項，區分兩個等候期的起算日，加上駕駛等除外、親屬資格、無人居住與75歲界線，補僱主責任、退費、爭議時限和手機優惠限制。 2026-12-29：保留未折基本保費表。保險公司直銷85折同銀行或指定渠道分開。未核實無碼試算優惠截止日，只作有日期的歷史查閱。

**限制及待確認**

- 本地一個月期並非月繳。直銷列明包括家傭保障政府徵款，沒有拆解其他徵費。直銷和手機銀行條件不同，沒有當作可同享優惠。 2026-12-28：銀行表價、限期首期折扣和直銷試算分開，未要求輸入家傭年齡。以正本及已簽發批註確認。

**文件及來源**

| 類型／認可編號 | 官方文件／來源 | 版本及生效日期 | 查閱／來源狀態 | 涉及欄位及頁數 |
| --- | --- | --- | --- | --- |
| 條款<br>— | [官方文件](https://www.bochk.com/dam/insurance/domestichelper/revamp/Policyterm_tc.pdf)<br>[來源頁](https://www.bochk.com/tc/insurance/family/helper.html) | 文件版本：LDE/LDF/ODE-P-2020-V01<br>文件生效：未列明<br>第1頁文件代碼；生效日未列。 | 查閱：2026-12-28<br>核對時與官網相符 | 欄位：citations[100]、citations[101]、citations[102]、citations[103] 等 113 項，詳見 JSON<br>頁：4、10、11、16 等 26 項，詳見 JSON |
| 保費表<br>— | [官方文件](https://www.bochk.com/dam/insurance/domestichelper/revamp/Premium_tc.pdf)<br>[來源頁](https://www.bochk.com/tc/insurance/family/helper.html) | 文件版本：未列明<br>保費生效：未列明<br>第1頁家傭保費表；未列費率生效日。 | 查閱：2026-12-28<br>核對時與官網相符 | 欄位：citations[12]、citations[13]、citations[14]、citations[15] 等 11 項，詳見 JSON<br>頁：1 |
| 小冊子<br>— | [官方文件](https://www.bochk.com/dam/insurance/domestichelper/revamp/leaflet_tc.pdf)<br>[來源頁](https://www.bochk.com/tc/insurance/family/helper.html) | 文件版本：LDE/LDF/ODE-L-2022-V00<br>文件生效：未列明<br>第1頁文件代碼；第5頁另列2026-12-11起推廣，推廣日不等於保單生效日。 | 查閱：2026-12-28<br>核對時與官網相符 | 欄位：citations[0]、citations[107]、citations[108]、citations[109] 等 51 項，詳見 JSON<br>頁：2、3、4、5 等 5 項，詳見 JSON |
| 其他文件<br>— | [官方文件](https://www.bochk.com/dam/boccreditcard/cbc_pdf/gba_product_tnc_tc.pdf) | 文件版本：未列明<br>文件生效：未列明<br>第1頁列活動截止2026-12-31；非保單生效日期。 | 查閱：2026-12-28<br>核對時與官網相符 | 欄位：citations[112]、citations[25]、citations[26]、premium_notes 等 5 項，詳見 JSON<br>頁：3 |
| 其他文件<br>— | [官方文件](https://www.bochk.com/dam/insurance/domestichelper/revamp/FAQ_Tc.pdf)<br>[來源頁](https://www.bochk.com/tc/insurance/family/helper.html) | 文件版本：未列明<br>文件生效：未列明<br>第1頁家傭常見問題；未列版本及生效日。 | 查閱：2026-12-28<br>核對時與官網相符 | 欄位：citations[27]、citations[94]、key_terms[13]、key_terms[7] 等 5 項，詳見 JSON<br>頁：1、2 |
| 網頁<br>— | [外部來源](https://www.bocgins.com/smarthelper/) | 文件版本：未列明<br>文件生效：未列明 | 查閱：未列明<br>外部來源 | 欄位：official_buy_url、premium_trials[0]、source_urls[0]<br>頁：— |
| 網頁<br>— | [外部來源](https://www.bochk.com/tc/insurance/family/helper.html) | 文件版本：未列明<br>文件生效：未列明 | 查閱：未列明<br>外部來源 | 欄位：source_urls[1]<br>頁：— |

完整欄位、本機路徑及 SHA-256 請查看[本公司 JSON](boc-group-insurance.json) · [返回一覽](#一眼查版本)

<a id="policy-home-boc-group-insurance"></a>

## 周全家居綜合險

- 產品 ID：`home-boc-group-insurance` · 類別：home
- 狀態：active · 已覆核，見限制 · 覆核日：2026-12-29
- 產品版本：中銀香港渠道 HCD-P/N-2020-V00 中英文保單及同頁保費表。中英有歧異時以英文為準。按揭、綠色按揭及指定卡優惠須另核資格及時限。
- 官方產品頁：[來源 1](https://www.bochk.com/tc/insurance/family/premier.html)
- [premium_sample](https://www.bochk.com/dam/insurance/phci090410t.pdf) · 2026-12-28 · 年繳 · 樓齡不超過40年 · 基本保障按實用面積，單獨投保樓宇按保額（30 行；假設詳見 JSON）
- [premium_trials[0]](https://www.bocgins.com/house/) · 2026-12-28 · 中銀集團保險直銷 · 實用380平方呎或以下、樓齡40年或以下，基本保障網上85折（3 行；假設詳見 JSON）

**本次變更**

- 中英文保單及三個基本級別和獨立樓宇。移除600／510，列7組面積×3級及9檔樓宇保額共30項年繳，保留月繳原文。六情境17個版本綁定。另實試直銷自住、出租及租客三檔折後保費與41至45年對照。 第二輪加入英文版一般索償與報案時限、裝修時限、搬遷、信用卡、冷凍食品及責任範圍佐證。 分級檢查：窗戶水損、裝修索償的自負額、時限差異與出租限制於具名計劃直接可見。 2026-12-28：雙語核對隔離津貼所指傳染病、出租盜竊除外及樓宇不足重置成本，覆核銀行表30項及另渠道直銷三種身份各三項。 2026-12-28：保留計劃1–3各自的青年卡期限與直銷渠道說明，並於租客情景列明出租住所盜竊除外。 2026-12-28：核對直銷頁自住業主、出租業主及租客各三項試算，按實測香港日期更新試算時間。 2026-12-29：保留未折基本保費表。保險公司直銷85折同銀行或指定渠道分開。未核實無碼試算優惠截止日，只作有日期的歷史查閱。

**限制及待確認**

- 銀行報價須登入；直銷另列，未選起保日。補領證件保障表列火災、正文未列，未作保證。無人看管物品及冷凍食品中英有別，列明英文優先。 英文用颱風及暴雨、中文為或。英文正文連續兩個月內，英文限額表少於兩個月；邊界另核。 2026-12-28：銀行表不當作直銷優惠。租客須就住所出租除外確認實際保障。比較站的實用／建築面積及版本未必相同。 2026-12-28：獨立樓宇不套用基本計劃優惠。 2026-12-28：樓齡和實用面積以例子為準，保費相同不表示保障相同。

**文件及來源**

| 類型／認可編號 | 官方文件／來源 | 版本及生效日期 | 查閱／來源狀態 | 涉及欄位及頁數 |
| --- | --- | --- | --- | --- |
| 條款<br>— | [官方文件](https://www.bochk.com/dam/insurance/home/Homecompinsurance.pdf)<br>[來源頁](https://www.bochk.com/tc/insurance/family/premier.html) | 文件版本：HCD-P/N-2020-V00<br>文件生效：未列明<br>第1頁代碼，中文本；生效日未列。 | 查閱：2026-12-28<br>核對時與官網相符 | 欄位：citations[0]、citations[109]、citations[10]、citations[11] 等 99 項，詳見 JSON<br>頁：1、3、4、5 等 14 項，詳見 JSON |
| 條款<br>— | [官方文件](https://www.bochk.com/dam/insurance/home/Homecompinsurance_en.pdf)<br>[來源頁](https://www.bochk.com/en/insurance/family/premier.html) | 文件版本：HCD-P/N-2020-V00<br>文件生效：未列明<br>第1頁代碼，英文本；生效日未列。 | 查閱：2026-12-28<br>核對時與官網相符 | 欄位：citations[100]、citations[101]、citations[102]、citations[103] 等 66 項，詳見 JSON<br>頁：2、4、5、7 等 14 項，詳見 JSON |
| 保費表<br>— | [官方文件](https://www.bochk.com/dam/insurance/phci090410t.pdf)<br>[來源頁](https://www.bochk.com/tc/insurance/family/premier.html) | 文件版本：未列明<br>保費生效：未列明<br>第1頁公開保費表；未列費率生效日。 | 查閱：2026-12-28<br>核對時與官網相符 | 欄位：citations[42]、citations[43]、citations[44]、citations[45] 等 25 項，詳見 JSON<br>頁：1 |
| 小冊子<br>— | [官方文件](https://www.bochk.com/dam/insurance/popup/HFM/Chinese.pdf)<br>[來源頁](https://www.bochk.com/tc/insurance/family/premier.html) | 文件版本：HFM-L-2024-V04<br>文件生效：未列明<br>第1頁文件代碼；只供合資格按揭客戶，生效日未列。 | 查閱：2026-12-28<br>核對時與官網相符 | 欄位：citations[63]、premium_notes、source_urls[6]<br>頁：1 |
| 小冊子<br>— | [官方文件](https://www.bochk.com/dam/insurance/popup/HFM/Green_TC.pdf)<br>[來源頁](https://www.bochk.com/tc/insurance/family/premier.html) | 文件版本：HGM-L-2024-V01<br>文件生效：未列明<br>第1頁文件代碼；限綠色按揭客戶，生效日未列。 | 查閱：2026-12-28<br>核對時與官網相符 | 欄位：citations[64]、premium_notes、source_urls[7]<br>頁：1 |
| 其他文件<br>— | [官方文件](https://www.bochk.com/dam/boccreditcard/cbc_pdf/gba_product_tnc_tc.pdf) | 文件版本：未列明<br>文件生效：未列明<br>第1頁列活動截止2026-12-31；非保單生效日期。 | 查閱：2026-12-28<br>核對時與官網相符 | 欄位：citations[68]、citations[69]、premium_notes、source_urls[9]<br>頁：3 |
| 其他文件<br>— | [官方文件](https://www.bochk.com/dam/insurance/0926_home_A4_Factsheet_tc.pdf)<br>[來源頁](https://www.bochk.com/tc/insurance/family/premier.html) | 文件版本：未列明<br>文件生效：未列明<br>第3頁列優惠期2026-10-01至2026-12-31；不是保單版本生效日。 | 查閱：2026-12-28<br>核對時與官網相符 | 欄位：citations[65]、citations[66]、citations[67]、premium_notes 等 5 項，詳見 JSON<br>頁：3 |
| 網頁<br>— | [外部來源](https://www.bocgins.com/house/) | 文件版本：未列明<br>文件生效：未列明 | 查閱：未列明<br>外部來源 | 欄位：premium_trials[0]、source_urls[2]<br>頁：— |
| 網頁<br>— | [外部來源](https://www.bochk.com/en/insurance/family/premier.html) | 文件版本：未列明<br>文件生效：未列明 | 查閱：未列明<br>外部來源 | 欄位：source_urls[1]<br>頁：— |
| 網頁<br>— | [外部來源](https://www.bochk.com/tc/insurance/family/premier.html) | 文件版本：未列明<br>文件生效：未列明 | 查閱：未列明<br>外部來源 | 欄位：official_buy_url、source_urls[0]<br>頁：— |

完整欄位、本機路徑及 SHA-256 請查看[本公司 JSON](boc-group-insurance.json) · [返回一覽](#一眼查版本)

<a id="policy-medical-boc-group-insurance"></a>

## 中銀標準自願醫保計劃認可產品（S00035）／中銀靈活自願醫保計劃認可產品（F00028）

- 產品 ID：`medical-boc-group-insurance` · 類別：medical
- 狀態：active · 已覆核，見限制 · 覆核日：2026-12-28
- 產品版本：中銀標準自願醫保計劃認可產品 S00035 2021年4月1日；中銀靈活自願醫保計劃認可產品 F00028 2021年4月1日；兩套標準保費表未註生效日，已按中銀香港及政府文件逐歲核對；兩產品另有稅項（2022年3月1日）及香港醫院釋義（2023年4月1日）補充文件。
- 官方產品頁：[來源 1](https://www.bochk.com/tc/insurance/medical/flexi.html)、[來源 2](https://www.bochk.com/tc/insurance/medical/voluntary.html)

**本次變更**

- 中銀標準 S00035 及靈活 F00028 八級，政府及中銀香港保費表逐齡男女 1,800 金額對照。補靈活嬰兒及69–99歲女性；區分76歲總限額及額外保障、出院起計看護、升級與共同保險。333項PDF原文，514級別顯示斷言，54組30／60歲切換。 八級均連結實際年齡定義、精神科限額、地域例外、35%註腳及指定治療。附加重症004–007列日均病房及膳食費調整分母、每日限額及例外。 2026-12-28：比對9份政府條款、9份保費表及中銀香港男女各900個年繳金額，補稅項和醫院定義、索償與取消、指定渠道限期首年折扣。81至99歲保費表標示改為只限續保。

**限制及待確認**

- 中銀香港報價計算要求身處香港（BJ332），未繞過；使用政府公開標準保費，未含徵費折扣與核保。官網概覽與八個保障表年限額不一致，按認可編號保障表。 條款按實際年齡分組，沒有另定跨越76歲如何切換，未推定生日或續保日。 2026-12-28：政府與公司皆有15天至1歲共用列，未把首年優惠用於網上費率。30歲匿名試算因地區限制BJ332未能完成，未據此推算60歲。F00057非本公司計劃。

**逐組認可計劃**（同一編號的文件或費率也可能更新）

| 編號 | 級別數 | 認可版本生效 | 費率生效 | 名冊覆核 | 限制及差異 |
| --- | --- | --- | --- | --- | --- |
| F00028 | 8 | 2021-04-01<br>補充文件：2022-03-01<br>補充文件：2023-04-01 | 未列明 | 2026-12-28<br>名冊已覆核，見限制 | [公司產品頁](https://www.bochk.com/tc/insurance/medical/flexi.html)<br>保費表沒有列出生效日，不套用產品版本日；81歲起只續保。概覽宣傳及第三方單一年度限額不代替該8份保障表。 中銀香港表與政府標準費率相符，實付仍需核保，銀行試算有所在地限制（BJ332）。 |
| S00035 | 1 | 2021-04-01<br>補充文件：2022-03-01<br>補充文件：2023-04-01 | 未列明 | 2026-12-28<br>名冊已覆核，見限制 | [公司產品頁](https://www.bochk.com/tc/insurance/medical/voluntary.html)<br>BOCHK public calculator tested via actual link: BJ332 requires physical presence in HK; no location override. Tariff examples via official schedule only; no direct quote. 中銀香港表與政府標準費率相符，實付仍需核保，銀行試算有所在地限制（BJ332）。 |

**文件及來源**

| 類型／認可編號 | 官方文件／來源 | 版本及生效日期 | 查閱／來源狀態 | 涉及欄位及頁數 |
| --- | --- | --- | --- | --- |
| 條款（補充文件）<br>F00028-01-000-02、F00028-01-001-02、F00028-01-002-02、F00028-01-003-02、F00028-01-004-02、F00028-01-005-02、F00028-01-006-02、F00028-01-007-02 | [官方文件](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00028/F00028-Hospital-Definition-c.pdf)<br>[來源頁](https://www.vhis.gov.hk/tc/consumer_corner/flexi-plan.html) | 文件版本：醫院定義補充<br>文件生效：2023-04-01<br>2023年4月1日起，香港法例第113章下的公營醫院或第633章持牌醫院可符合設施一項，仍須有24小時持牌或註冊護士護理及註冊醫生駐診，並受機構用途限制。 | 查閱：2026-12-28<br>核對時與官網相符 | 欄位：citations[198]、key_terms[23]、source_urls[27]、vhis-supplements.json:F00028-01-000-02 等 11 項，詳見 JSON<br>頁：1 |
| 條款（補充文件）<br>F00028-01-000-02、F00028-01-001-02、F00028-01-002-02、F00028-01-003-02、F00028-01-004-02、F00028-01-005-02、F00028-01-006-02、F00028-01-007-02 | [官方文件](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00028/F00028-VATGST-c.pdf)<br>[來源頁](https://www.vhis.gov.hk/tc/consumer_corner/flexi-plan.html) | 文件版本：稅項補充<br>文件生效：2022-03-01<br>2022年3月1日起，就所需醫療服務收取的增值稅及商品服務稅計入合資格費用，已退還的稅款不賠。 | 查閱：2026-12-28<br>核對時與官網相符 | 欄位：citations[197]、key_terms[22]、source_urls[26]、vhis-supplements.json:F00028-01-000-02 等 11 項，詳見 JSON<br>頁：1 |
| 條款（補充文件）<br>S00035-01-000-02 | [官方文件](https://www.vhis.gov.hk/doc/certifiedplan/sp/S00035/S00035-Hospital-Definition-c.pdf)<br>[來源頁](https://www.vhis.gov.hk/tc/consumer_corner/standard-plan.html) | 文件版本：醫院定義補充<br>文件生效：2023-04-01<br>2023年4月1日起，香港法例第113章下的公營醫院或第633章持牌醫院可符合設施一項，仍須有24小時持牌或註冊護士護理及註冊醫生駐診，並受機構用途限制。 | 查閱：2026-12-28<br>核對時與官網相符 | 欄位：citations[196]、key_terms[21]、source_urls[25]、vhis-supplements.json:S00035-01-000-02<br>頁：1 |
| 條款（補充文件）<br>S00035-01-000-02 | [官方文件](https://www.vhis.gov.hk/doc/certifiedplan/sp/S00035/S00035-VATGST-c.pdf)<br>[來源頁](https://www.vhis.gov.hk/tc/consumer_corner/standard-plan.html) | 文件版本：稅項補充<br>文件生效：2022-03-01<br>2022年3月1日起，就所需醫療服務收取的增值稅及商品服務稅計入合資格費用，已退還的稅款不賠。 | 查閱：2026-12-28<br>核對時與官網相符 | 欄位：citations[195]、key_terms[20]、source_urls[24]、vhis-supplements.json:S00035-01-000-02<br>頁：1 |
| 小冊子<br>— | [官方文件](https://www.bochk.com/dam/insurance/med/Flexi-leaflet-TC.pdf)<br>[來源頁](https://www.bochk.com/tc/insurance/medical/flexi.html) | 文件版本：VFP-L-2021-V03<br>文件生效：未列明<br>第7頁代碼；附服務條款另有代碼，生效日未列。 | 查閱：2026-12-28<br>核對時與官網相符 | 欄位：citations[56]、citations[57]、citations[58]、key_terms[17] 等 7 項，詳見 JSON<br>頁：2、6、12 |
| 小冊子<br>— | [官方文件](https://www.bochk.com/dam/insurance/med/VHIS_leaflet_TC.pdf)<br>[來源頁](https://www.bochk.com/tc/insurance/medical/voluntary.html) | 文件版本：VSP-L-2021-V03<br>文件生效：未列明<br>第1頁代碼；末附服務條款代碼另為VSP/VFP-FY-2021-V02，生效日未列。 | 查閱：2026-12-28<br>核對時與官網相符 | 欄位：citations[24]、citations[25]、citations[26]、key_terms[10] 等 7 項，詳見 JSON<br>頁：1、2、3 |
| 網頁<br>— | [外部來源](https://its.bochk.com/pti.voluntaryHealth_01.do?langType=C&siteName=bochk) | 文件版本：未列明<br>文件生效：未列明 | 查閱：未列明<br>外部來源 | 欄位：source_urls[3]<br>頁：— |
| 網頁<br>— | [外部來源](https://www.bochk.com/dam/insurance/popup/VHIS/popup_t.html) | 文件版本：未列明<br>文件生效：未列明 | 查閱：未列明<br>外部來源 | 欄位：citations[211]、promo、source_urls[28]<br>頁：— |
| 網頁<br>— | [外部來源](https://www.bochk.com/tc/insurance/medical/flexi.html) | 文件版本：未列明<br>文件生效：未列明 | 查閱：未列明<br>外部來源 | 欄位：plan_official_urls.F00028、source_urls[2]<br>頁：— |
| 網頁<br>— | [外部來源](https://www.bochk.com/tc/insurance/medical/voluntary.html) | 文件版本：未列明<br>文件生效：未列明 | 查閱：未列明<br>外部來源 | 欄位：official_buy_url、plan_official_urls.S00035、source_urls[0]<br>頁：— |
| 網頁<br>— | [外部來源](https://www.vhis.gov.hk/tc/consumer_corner/list-plans.html) | 文件版本：未列明<br>文件生效：未列明<br>網頁來源內容可變；未證實文件版本或生效日期，須以適用保單及當時資料為準。 | 查閱：未列明<br>外部來源 | 欄位：source_urls[1]<br>頁：— |
| 條款<br>F00028-01-000-02<br>基本計劃 | [官方文件](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00028/F00028-01-000-02-PlanDoc-c.pdf)<br>[來源頁](https://www.vhis.gov.hk/tc/consumer_corner/flexi-plan.html) | 認可版本生效：2021-04-01 | 查閱：2026-12-28<br>核對時與官網相符 | 欄位：citations[135]、citations[136]、citations[137]、citations[138] 等 88 項，詳見 JSON<br>頁：4、9、10、12 等 15 項，詳見 JSON |
| 保費表（年繳為主）<br>F00028-01-000-02<br>基本計劃 | [官方文件](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00028/F00028-01-000-02-StandardPremium-Bilingual.pdf)<br>[來源頁](https://www.vhis.gov.hk/tc/consumer_corner/flexi-plan.html) | 保費生效：未列明<br>認可版本生效：2021-04-01 | 查閱：2026-12-28<br>核對時與官網相符 | 欄位：citations[31]、citations[39]、premium_notes、premium_range 等 8 項，詳見 JSON<br>頁：1、2、3 |
| 條款<br>F00028-01-001-02<br>基本計劃+升級保障1 | [官方文件](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00028/F00028-01-001-02-PlanDoc-c.pdf)<br>[來源頁](https://www.vhis.gov.hk/tc/consumer_corner/flexi-plan.html) | 認可版本生效：2021-04-01 | 查閱：2026-12-28<br>核對時與官網相符 | 欄位：citations[142]、citations[143]、citations[144]、citations[145] 等 42 項，詳見 JSON<br>頁：13、15、19、24 等 10 項，詳見 JSON |
| 保費表（年繳為主）<br>F00028-01-001-02<br>基本計劃+升級保障1 | [官方文件](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00028/F00028-01-001-02-StandardPremium-Bilingual.pdf)<br>[來源頁](https://www.vhis.gov.hk/tc/consumer_corner/flexi-plan.html) | 保費生效：未列明<br>認可版本生效：2021-04-01 | 查閱：2026-12-28<br>核對時與官網相符 | 欄位：citations[32]、premium_range、source_urls[10]、vhis-anchors/F00028.json:F00028-01-001-02 等 6 項，詳見 JSON<br>頁：1、2、3 |
| 條款<br>F00028-01-002-02<br>基本計劃+升級保障2 | [官方文件](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00028/F00028-01-002-02-PlanDoc-c.pdf)<br>[來源頁](https://www.vhis.gov.hk/tc/consumer_corner/flexi-plan.html) | 認可版本生效：2021-04-01 | 查閱：2026-12-28<br>核對時與官網相符 | 欄位：citations[149]、citations[150]、citations[151]、citations[152] 等 42 項，詳見 JSON<br>頁：13、15、19、24 等 10 項，詳見 JSON |
| 保費表（年繳為主）<br>F00028-01-002-02<br>基本計劃+升級保障2 | [官方文件](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00028/F00028-01-002-02-StandardPremium-Bilingual.pdf)<br>[來源頁](https://www.vhis.gov.hk/tc/consumer_corner/flexi-plan.html) | 保費生效：未列明<br>認可版本生效：2021-04-01 | 查閱：2026-12-28<br>核對時與官網相符 | 欄位：citations[33]、premium_range、source_urls[12]、vhis-anchors/F00028.json:F00028-01-002-02 等 6 項，詳見 JSON<br>頁：1、2、3 |
| 條款<br>F00028-01-003-02<br>基本計劃+升級保障3 | [官方文件](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00028/F00028-01-003-02-PlanDoc-c.pdf)<br>[來源頁](https://www.vhis.gov.hk/tc/consumer_corner/flexi-plan.html) | 認可版本生效：2021-04-01 | 查閱：2026-12-28<br>核對時與官網相符 | 欄位：citations[156]、citations[157]、citations[158]、citations[159] 等 42 項，詳見 JSON<br>頁：13、15、19、24 等 10 項，詳見 JSON |
| 保費表（年繳為主）<br>F00028-01-003-02<br>基本計劃+升級保障3 | [官方文件](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00028/F00028-01-003-02-StandardPremium-Bilingual.pdf)<br>[來源頁](https://www.vhis.gov.hk/tc/consumer_corner/flexi-plan.html) | 保費生效：未列明<br>認可版本生效：2021-04-01 | 查閱：2026-12-28<br>核對時與官網相符 | 欄位：citations[34]、premium_range、source_urls[14]、vhis-anchors/F00028.json:F00028-01-003-02 等 6 項，詳見 JSON<br>頁：1、2、3 |
| 條款<br>F00028-01-004-02<br>基本計劃+附加重症住院保障 | [官方文件](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00028/F00028-01-004-02-PlanDoc-c.pdf)<br>[來源頁](https://www.vhis.gov.hk/tc/consumer_corner/flexi-plan.html) | 認可版本生效：2021-04-01 | 查閱：2026-12-28<br>核對時與官網相符 | 欄位：citations[100]、citations[101]、citations[163]、citations[164] 等 44 項，詳見 JSON<br>頁：13、15、19、24 等 9 項，詳見 JSON |
| 保費表（年繳為主）<br>F00028-01-004-02<br>基本計劃+附加重症住院保障 | [官方文件](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00028/F00028-01-004-02-StandardPremium-Bilingual.pdf)<br>[來源頁](https://www.vhis.gov.hk/tc/consumer_corner/flexi-plan.html) | 保費生效：未列明<br>認可版本生效：2021-04-01 | 查閱：2026-12-28<br>核對時與官網相符 | 欄位：citations[35]、premium_range、source_urls[16]、vhis-anchors/F00028.json:F00028-01-004-02 等 6 項，詳見 JSON<br>頁：1、2、3 |
| 條款<br>F00028-01-005-02<br>基本計劃+附加重症住院保障+升級保障1 | [官方文件](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00028/F00028-01-005-02-PlanDoc-c.pdf)<br>[來源頁](https://www.vhis.gov.hk/tc/consumer_corner/flexi-plan.html) | 認可版本生效：2021-04-01 | 查閱：2026-12-28<br>核對時與官網相符 | 欄位：citations[102]、citations[103]、citations[104]、citations[105] 等 46 項，詳見 JSON<br>頁：13、15、19、24 等 11 項，詳見 JSON |
| 保費表（年繳為主）<br>F00028-01-005-02<br>基本計劃+附加重症住院保障+升級保障1 | [官方文件](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00028/F00028-01-005-02-StandardPremium-Bilingual.pdf)<br>[來源頁](https://www.vhis.gov.hk/tc/consumer_corner/flexi-plan.html) | 保費生效：未列明<br>認可版本生效：2021-04-01 | 查閱：2026-12-28<br>核對時與官網相符 | 欄位：citations[36]、premium_range、source_urls[18]、vhis-anchors/F00028.json:F00028-01-005-02 等 6 項，詳見 JSON<br>頁：1、2、3 |
| 條款<br>F00028-01-006-02<br>基本計劃+附加重症住院保障+升級保障2 | [官方文件](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00028/F00028-01-006-02-PlanDoc-c.pdf)<br>[來源頁](https://www.vhis.gov.hk/tc/consumer_corner/flexi-plan.html) | 認可版本生效：2021-04-01 | 查閱：2026-12-28<br>核對時與官網相符 | 欄位：citations[113]、citations[114]、citations[115]、citations[116] 等 46 項，詳見 JSON<br>頁：13、15、19、24 等 11 項，詳見 JSON |
| 保費表（年繳為主）<br>F00028-01-006-02<br>基本計劃+附加重症住院保障+升級保障2 | [官方文件](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00028/F00028-01-006-02-StandardPremium-Bilingual.pdf)<br>[來源頁](https://www.vhis.gov.hk/tc/consumer_corner/flexi-plan.html) | 保費生效：未列明<br>認可版本生效：2021-04-01 | 查閱：2026-12-28<br>核對時與官網相符 | 欄位：citations[37]、premium_range、source_urls[20]、vhis-anchors/F00028.json:F00028-01-006-02 等 6 項，詳見 JSON<br>頁：1、2、3 |
| 條款<br>F00028-01-007-02<br>基本計劃+附加重症住院保障+升級保障3 | [官方文件](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00028/F00028-01-007-02-PlanDoc-c.pdf)<br>[來源頁](https://www.vhis.gov.hk/tc/consumer_corner/flexi-plan.html) | 認可版本生效：2021-04-01 | 查閱：2026-12-28<br>核對時與官網相符 | 欄位：citations[124]、citations[125]、citations[126]、citations[127] 等 46 項，詳見 JSON<br>頁：13、15、19、24 等 11 項，詳見 JSON |
| 保費表（年繳為主）<br>F00028-01-007-02<br>基本計劃+附加重症住院保障+升級保障3 | [官方文件](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00028/F00028-01-007-02-StandardPremium-Bilingual.pdf)<br>[來源頁](https://www.vhis.gov.hk/tc/consumer_corner/flexi-plan.html) | 保費生效：未列明<br>認可版本生效：2021-04-01 | 查閱：2026-12-28<br>核對時與官網相符 | 欄位：citations[38]、premium_range、source_urls[22]、vhis-anchors/F00028.json:F00028-01-007-02 等 6 項，詳見 JSON<br>頁：1、2、3 |
| 條款<br>S00035-01-000-02 | [官方文件](https://www.vhis.gov.hk/doc/certifiedplan/sp/S00035/S00035-01-000-02-PlanDoc-c.pdf)<br>[來源頁](https://www.vhis.gov.hk/tc/consumer_corner/standard-plan.html) | 認可版本生效：2021-04-01 | 查閱：2026-12-28<br>核對時與官網相符 | 欄位：citations[0]、citations[10]、citations[11]、citations[12] 等 73 項，詳見 JSON<br>頁：4、9、10、12 等 9 項，詳見 JSON |
| 保費表（年繳為主）<br>S00035-01-000-02 | [官方文件](https://www.vhis.gov.hk/doc/certifiedplan/sp/S00035/S00035-01-000-02-StandardPremium-Bilingual.pdf)<br>[來源頁](https://www.vhis.gov.hk/tc/consumer_corner/standard-plan.html) | 保費生效：未列明<br>認可版本生效：2021-04-01 | 查閱：2026-12-28<br>核對時與官網相符 | 欄位：citations[8]、citations[9]、premium_notes、premium_range 等 8 項，詳見 JSON<br>頁：1 |

完整欄位、本機路徑及 SHA-256 請查看[本公司 JSON](boc-group-insurance.json) · [返回一覽](#一眼查版本)

<a id="policy-motor-boc-group-insurance"></a>

## 汽車保險-私家車

- 產品 ID：`motor-boc-group-insurance` · 類別：motor
- 狀態：active · 已覆核，見限制 · 覆核日：2026-12-28
- 產品版本：中銀香港分銷私家車保單 MPC-P-2020-V13（英文掃描本）。投保時須核對個別承保表列出的批註、自負額和指定用途。 另購港粵通：銀行連結交強險及商業險正式條款與MPS/MPY-2023-L-BOC-V00單張。
- 官方產品頁：[來源 1](https://www.bocgins.com/motor/)

**本次變更**

- 主約按掃描原圖核對52處。修正NCD折扣及批註門檻、玻璃、醫療、司機意外、追討及自負額；區分香港、P54及港粵通保障。 補8(e)火災等墊底例外、P84維修低於墊底的追討諮詢，另附P38及P49原圖。 兩級保留商業第三者及每座附加選項，不視作香港主約自動延伸。 2026-12-28：香港主約補索償通知、不得認責、最低保費及P95，另核港粵通兩份合同及銀行版18格表價，區分交強、商業和車上人員限額、通知及終止。有條件推廣例價另列。 2026-12-28：分開展示共用的試算限制和綜合險特定車款例價，保留附加險的網上資格及核保限制。

**限制及待確認**

- 保單無文字層，以原圖及框選位置核實。填寫車輛資料後投保聲明限制作30／60歲報價；未引用非同條件例價。網站未能證實常設24小時路援、替代車或內地索償是否影響香港折扣。 2026-12-28：先確認聲明才可取得年齡報價；未作聲明，無30或60歲價格。預載投保資格待實際申請確認，港粵通短期不退費及行政費按個別簽發條件核實。 2026-12-28：港粵通網上條件不能當成香港主約年齡限制。

**文件及來源**

| 類型／認可編號 | 官方文件／來源 | 版本及生效日期 | 查閱／來源狀態 | 涉及欄位及頁數 |
| --- | --- | --- | --- | --- |
| 條款<br>— | [官方文件](https://www.bochk.com/dam/insurance/GBACar/GBACar_terms_Commercial.pdf)<br>[來源頁](https://www.bochk.com/tc/insurance/gba/gbacar.html) | 文件版本：港粵通商業險銀行連結本 · SHA 57939747d996<br>文件生效：未列明<br>中銀香港港粵通另購保障，商業第三者及車上人員責任正式條款。27頁合併檔，未由主條款確認生效日期，須以承保表為準。 | 查閱：2026-12-28<br>核對時與官網相符 | 欄位：citations[63]、citations[64]、citations[65]、citations[66] 等 16 項，詳見 JSON<br>頁：3、4、7、8 |
| 條款<br>— | [官方文件](https://www.bochk.com/dam/insurance/GBACar/GBACar_terms_Compulsory.pdf)<br>[來源頁](https://www.bochk.com/tc/insurance/gba/gbacar.html) | 文件版本：港粵通交強險銀行連結本 · SHA 994df3e64d08<br>文件生效：未列明<br>中銀香港港粵通另購保障，交強險等效責任正式條款。21頁合併檔，未由主條款確認生效日期，須以承保表為準。 | 查閱：2026-12-28<br>核對時與官網相符 | 欄位：citations[59]、citations[60]、citations[61]、citations[62] 等 15 項，詳見 JSON<br>頁：1、2、4、5 等 5 項，詳見 JSON |
| 條款<br>— | [官方文件](https://www.bochk.com/dam/insurance/popup/CarIns/Car_Policy.pdf)<br>[來源頁](https://www.bochk.com/tc/insurance/travel/motor.html) | 文件版本：MPC-P-2020-V13<br>文件生效：未列明<br>已存審核確認私家車保單代碼；掃描無可搜尋文字層，代碼不代表生效日。 | 查閱：2026-12-28<br>核對時與官網相符 | 欄位：citations[0]、citations[10]、citations[11]、citations[12] 等 96 項，詳見 JSON<br>頁：1、2、3、4 等 7 項，詳見 JSON |
| 小冊子<br>— | [官方文件](https://www5.bocgins.com/FileStatic//Product_Leaflet/_Banking_Agency//HongKong-GuangdongCrossBorderMotorInsuranceUnilateralRecognitionExtendedCoverageLeafletTC.pdf)<br>[來源頁](https://www.bocgins.com/gdhkmotor/?channelCode=BOCHK&language=TC&productCode=2021) | 文件版本：MPS/MPY-2023-L-BOC-V00<br>文件生效：未列明<br>中銀集團保險銀行渠道投保頁的產品資料下載，僅港粵通附加險，非本地車保表價；未見主單張明確生效日。 | 查閱：2026-12-28<br>核對時與官網相符 | 欄位：citations[74]、citations[75]、citations[76]、citations[77] 等 17 項，詳見 JSON<br>頁：1、2、3 |
| 網頁<br>— | [外部來源](https://www.bocgins.com/gdhkmotor/?channelCode=BOCHK&language=TC&productCode=2021) | 文件版本：未列明<br>文件生效：未列明 | 查閱：未列明<br>外部來源 | 欄位：citations[90]、citations[91]、citations[92]、key_terms[32] 等 7 項，詳見 JSON<br>頁：— |
| 網頁<br>— | [外部來源](https://www.bocgins.com/motor-insurance/%E6%B1%BD%E8%BB%8A%E4%BF%9D%E9%9A%AA-%E4%B8%89%E4%BF%9DVS%E5%85%A8%E4%BF%9D%E7%B5%82%E6%A5%B5%E6%8C%87%E5%8D%97.html) | 文件版本：未列明<br>文件生效：未列明 | 查閱：未列明<br>外部來源 | 欄位：citations[17]、premium_notes、source_urls[3]<br>頁：— |
| 網頁<br>— | [外部來源](https://www.bocgins.com/motor/) | 文件版本：未列明<br>文件生效：未列明 | 查閱：未列明<br>外部來源 | 欄位：citations[40]、official_buy_url、premium_range、source_urls[0]<br>頁：— |
| 網頁<br>— | [外部來源](https://www.bochk.com/dam/insurance/popup/car/tc.html) | 文件版本：未列明<br>文件生效：未列明 | 查閱：未列明<br>外部來源 | 欄位：citations[93]、citations[94]、premium_notes、promo 等 5 項，詳見 JSON<br>頁：— |
| 網頁<br>— | [外部來源](https://www.bochk.com/tc/insurance/gba/gbacar.html) | 文件版本：未列明<br>文件生效：未列明 | 查閱：未列明<br>外部來源 | 欄位：citations[19]、citations[20]、citations[33]、citations[34] 等 18 項，詳見 JSON<br>頁：— |
| 網頁<br>— | [外部來源](https://www.bochk.com/tc/insurance/travel/motor.html) | 文件版本：未列明<br>文件生效：未列明 | 查閱：未列明<br>外部來源 | 欄位：citations[18]、premium_notes、source_urls[1]<br>頁：— |

完整欄位、本機路徑及 SHA-256 請查看[本公司 JSON](boc-group-insurance.json) · [返回一覽](#一眼查版本)

<a id="policy-travel-boc-group-insurance"></a>

## 「環宇智選」旅遊保障計劃

- 產品 ID：`travel-boc-group-insurance` · 類別：travel
- 狀態：active · 已覆核，見限制 · 覆核日：2026-12-28
- 產品版本：中銀香港渠道 2026 V06 保單、2024 V06 小冊子及 2024 V05 保費表。
- 官方產品頁：[來源 1](https://www.bochk.com/dam/insurance/travel/universal/tc.html)
- [premium_sample](https://www.bochk.com/dam/insurance/travel/travel_premium_t.pdf) · 2026-12-28 · 一名成人，香港出發。單次例子為日本7日（地區1），按下列表列保障期。（5 行；假設詳見 JSON）

**本次變更**

- Replaced V05 claims with V06 terms and V05 public tariff. Three tiers, 39 benefits, explicit age bands, existing conditions, annual written renewal changes, sublimits, shared caps and child and cruise conditions. Removed mixed product, price and stale 75% offer. Verified 5 rate anchors and sorting for single & annual incl no annual Silver. 分清10.1紅色警示、接駁不累計、取消原因時限、17.2營運取消後超過連續48小時、不可重複索償及郵輪8小時時限。補嚴重燒傷按面積比例、兒童成人醫療上限例外、80歲分界及分項原文。 保留80歲或以下及超過80歲的保單界線，另標三個級別共用的60／40／25萬元限額。 將保單中英文優先次序從年齡條件移回版本條款。補人身意外、醫療兩行的中英文限額、兒童獨立投保、全年90天、恐怖活動延伸限制、電腦與手機保障等來源。 2026-12-28：核對UTC/UTK-P-2026-V06及官方保費表5個金額，分清補證及住宿費、責任除外、單程、全年子女及退費、補件起算點，優惠按香港日期顯示。

**限制及待確認**

- Published BOCHK tariff, not a bank login or personal quote. Conditional child exception per leaflet, confirm actual schedule. Annual not offered for Silver or cruise via this channel. Promo text dated and not applied. 2026-12-28：英文收表起算與中文不同。公司一般終止條款同列30天與第7天，請向公司確認。銀行登入後的價格及優惠餘額未驗證。非環宇遨翔。

**文件及來源**

| 類型／認可編號 | 官方文件／來源 | 版本及生效日期 | 查閱／來源狀態 | 涉及欄位及頁數 |
| --- | --- | --- | --- | --- |
| 條款<br>— | [官方文件](https://www.bochk.com/dam/document/TnC/INS/utravelins_tc.pdf)<br>[來源頁](https://www.bochk.com/dam/insurance/travel/universal/tc.html) | 文件版本：UTC/UTK-P-2026-V06<br>文件生效：未列明<br>第1頁印文件代碼；實際生效日期未列。 | 查閱：2026-12-28<br>核對時與官網相符 | 欄位：citations[0]、citations[100]、citations[101]、citations[102] 等 196 項，詳見 JSON<br>頁：8、9、23、26 等 43 項，詳見 JSON |
| 保費表<br>— | [官方文件](https://www.bochk.com/dam/insurance/travel/travel_premium_t.pdf)<br>[來源頁](https://www.bochk.com/dam/insurance/travel/universal/tc.html) | 文件版本：UTC/UTK-L-2024-V05<br>保費生效：未列明<br>第1頁文件代碼；費率生效日未列。 | 查閱：2026-12-28<br>核對時與官網相符 | 欄位：citations[128]、citations[14]、citations[15]、citations[16] 等 14 項，詳見 JSON<br>頁：1、3、4 |
| 小冊子<br>— | [官方文件](https://www.bochk.com/dam/insurance/travel/Travel_Leaflet_TC.pdf)<br>[來源頁](https://www.bochk.com/dam/insurance/travel/universal/tc.html) | 文件版本：UTC/UTK-L-2024-V06<br>文件生效：未列明<br>第17頁文件代碼；冊子非正式保單，生效日未列。 | 查閱：2026-12-28<br>核對時與官網相符 | 欄位：citations[111]、citations[114]、citations[44]、citations[5] 等 13 項，詳見 JSON<br>頁：13、16 |
| 網頁<br>— | [外部來源](https://www.bochk.com/dam/insurance/travel/universal/tc.html) | 文件版本：未列明<br>文件生效：未列明 | 查閱：未列明<br>外部來源 | 欄位：citations[145]、citations[146]、citations[147]、citations[148] 等 11 項，詳見 JSON<br>頁：— |
| 網頁<br>— | [外部來源](https://www.bochk.com/tc/insurance/travel/universal.html) | 文件版本：未列明<br>文件生效：未列明 | 查閱：未列明<br>外部來源 | 欄位：source_urls[1]<br>頁：— |

完整欄位、本機路徑及 SHA-256 請查看[本公司 JSON](boc-group-insurance.json) · [返回一覽](#一眼查版本)
