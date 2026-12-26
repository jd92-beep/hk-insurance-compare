# 安聯保險｜保單維護

產品：4 項 · [完整資料（JSON）](allianz.json) · [公司索引](README.md)

查閱日期是資料核對日，不等同保障或保費生效日；最終適用版本仍須核對正式保單、續保通知及批單。

## 一眼查版本

按產品名查看版本、適用範圍和出處。「—」表示未單列這類文件，並非不保或免費。同一產品多個日期分屬不同版本或級別，不能一律套用最遲日期。

| 產品／認可編號 | 條款或認可版本生效 | 費率生效 | 覆核日 | 狀態 |
| --- | --- | --- | --- | --- |
| [安聯香港寵物保障（原產品名稱待核）](#policy-pet-allianz) | — | — | 2026-12-20 | 產品身份待核 |
| [安聯香港旅遊保險（直銷）](#policy-travel-allianz)<br>條款版本：AZTI2.1A | 未列明 | — | 2026-12-26 | 已覆核，見限制 |
| [F00033 · 安聯特級醫療保障](#policy-vhis-F00033) | 2021-04-01 | 2021-04-01 | 2026-12-20 | 原提供者已終止註冊<br>名冊已覆核，見限制 |
| [S00030 · 安聯醫療保障](#policy-vhis-S00030) | 2021-04-01 | 2021-04-01 | 2026-12-20 | 原提供者已終止註冊<br>名冊已覆核，見限制 |

<a id="policy-pet-allianz"></a>

## 安聯香港寵物保障（原產品名稱待核）

- 產品 ID：`pet-allianz` · 類別：pet
- 狀態：unverified · 產品身份待核 · 覆核日：2026-12-20
- 產品版本：未列明

**本次變更**

- 核對香港個人險目錄、代理及比較網站後仍無法辨認原產品；已移除詳情、收藏及比較頁暗示可即時報價或有原文的介面。

**限制及待確認**

- 保留一項「未核實」說明而非保障聲稱，無香港保單、銷售或停售證明，無可供測試的 PDF；並未引用境外產品、投資基金或旅保條款。

尚未列出文件來源；不可視為已核實。

<a id="policy-travel-allianz"></a>

## 安聯香港旅遊保險（直銷）

- 產品 ID：`travel-allianz` · 類別：travel
- 狀態：active · 已覆核，見限制 · 覆核日：2026-12-26
- 產品版本：AZTI2.1A（安聯香港官網條款）／B2C-AZTI2.1A（2025-12-16 保障表，逐項核對官網限額）
- 官方產品頁：[來源 1](https://www.personal.allianz.com.hk/tc/travel-insurance-quote)

**本次變更**

- 直銷單次銅銀金及全年銀金分列，25個保障表項目及滑雪限制；醫療與覆診共用限額、交通意外與其他意外、延誤門檻、CFUR與普通取消分開。MoneyHero獨家級別非同一版本。 安聯保障表25列另連正式條款；補紅色警示取消／中斷各自的時間要求及50%上限、信用卡親屬與旅伴例外、證件報案時限。 一般取消與僅限金計劃的不可預見原因取消分列，避免銀計劃誤以為涵蓋第12.3節。第4頁兩列對讀。

**限制及待確認**

- 官方單次與全年匿名試算均回400，沒有引用歷史價格。保障表由 MoneyHero 託管，額度已對照安聯直銷官網；CFUR全年6天要求及延誤剛滿門檻須向承保人確認。

**文件及來源**

| 類型／認可編號 | 官方文件／來源 | 版本及生效日期 | 查閱／來源狀態 | 涉及欄位及頁數 |
| --- | --- | --- | --- | --- |
| 條款<br>— | [官方文件](https://allianzprd-2025-wd-h4h7ckehdxgfe8e5.southeastasia-01.azurewebsites.net/media/hagm2lhe/20250919_azti21a_allianz-travel-insurance-policy-wording_final.pdf)<br>[來源頁](https://www.allianz-travel.com.hk/zh_HK/policy-wording.html) | 文件版本：AZTI2.1A<br>文件生效：未列明<br>第3頁文件代碼 AZTI2.1A；代碼不等於生效日期。 個人保單及批註可能不同。 | 查閱：2026-12-20<br>核對時與官網相符 | 欄位：citations[0]、citations[10]、citations[11]、citations[12] 等 84 項，詳見 JSON<br>頁：25、31、34、35 等 16 項，詳見 JSON |
| 條款<br>— | [外部來源](https://www.personal.allianz.com.hk/media/hagm2lhe/20250919_azti21a_allianz-travel-insurance-policy-wording_final.pdf) | 文件版本：AZTI2.1A<br>文件生效：未列明<br>第3頁文件代碼 AZTI2.1A；代碼不等於生效日期。 個人保單及批註可能不同。 已存來源快照與本地鏡像雜湊相同。 | 查閱：未列明<br>外部來源 | 欄位：source_urls[2]<br>頁：— |
| 小冊子<br>— | [中介託管副本](https://mhgprod.blob.core.windows.net/moneyhero/strapi-uploads/20251023_R2_AZTI_2_1_A_B2_C_Travel_Brochure_6a7bc53dde.pdf)<br>[承保人對照頁](https://www.allianz-travel.com.hk/zh_HK/products/single-trip.html) | 文件版本：未列明<br>文件生效：2025-12-16<br>第1頁明示 Effective December 16, 2025；為小冊子適用日，不等於每份個人保單生效日。 | 查閱：2026-12-20<br>中介副本，指定內容已與承保人資料對照 | 欄位：coverage[0]、coverage[10]、coverage[11]、coverage[12] 等 26 項，詳見 JSON<br>頁：4 |
| 網頁<br>— | [外部來源](https://www.allianz-travel.com.hk/zh_HK/policy-wording.html) | 文件版本：未列明<br>文件生效：未列明<br>網頁來源內容可變；未證實文件版本或生效日期，須以適用保單及當時資料為準。 | 查閱：未列明<br>外部來源 | 欄位：source_urls[6]<br>頁：— |
| 網頁<br>— | [外部來源](https://www.allianz-travel.com.hk/zh_HK/products/annual-trip.html) | 文件版本：未列明<br>文件生效：未列明<br>網頁來源內容可變；未證實文件版本或生效日期，須以適用保單及當時資料為準。 | 查閱：未列明<br>外部來源 | 欄位：source_urls[1]<br>頁：— |
| 網頁<br>— | [外部來源](https://www.allianz-travel.com.hk/zh_HK/products/single-trip.html) | 文件版本：未列明<br>文件生效：未列明<br>網頁來源內容可變；未證實文件版本或生效日期，須以適用保單及當時資料為準。 | 查閱：未列明<br>外部來源 | 欄位：source_urls[0]<br>頁：— |
| 網頁<br>— | [外部來源](https://www.personal.allianz.com.hk/tc/travel-insurance-quote) | 文件版本：未列明<br>文件生效：未列明<br>網頁來源內容可變；未證實文件版本或生效日期，須以適用保單及當時資料為準。 | 查閱：未列明<br>外部來源 | 欄位：official_buy_url、source_urls[5]<br>頁：— |

完整欄位、本機路徑及 SHA-256 請查看[本公司 JSON](allianz.json) · [返回一覽](#一眼查版本)

<a id="policy-vhis-F00033"></a>

## 安聯特級醫療保障

- 產品 ID：`vhis-F00033` · 類別：medical-registry
- 狀態：withdrawn · 名冊已覆核，見限制 · 覆核日：2026-12-20
- 產品版本：F00033
- 官方產品頁：[來源 1](https://www.vhis.gov.hk/tc/consumer_corner/flexi-plan.html)

**本次變更**

- 核對銀／金各含及不含附加醫療的四級。官方基本年限額按第25頁(a)–(l)及(1)–(5)，附加另標每傷病每保單年度上限及80%賠償。四級政府舊表逐齡定位。

**限制及待確認**

- 政府由2022-07-01起停止更新，舊表1,600個數字不是現時續保價。比較站病房分類與安聯說明有差異，未將每日限額當作房級限制。

**文件及來源**

| 類型／認可編號 | 官方文件／來源 | 版本及生效日期 | 查閱／來源狀態 | 涉及欄位及頁數 |
| --- | --- | --- | --- | --- |
| 條款<br>F00033-01-000-02<br>銀計劃 | [官方文件](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00033/F00033-01-000-02-PlanDoc-c.pdf)<br>[來源頁](https://www.vhis.gov.hk/tc/consumer_corner/flexi-plan.html) | 認可版本生效：2021-04-01 | 查閱：2026-12-20<br>核對時與官網相符 | 欄位：vhis-plans.json:F00033-01-000-02.plan_doc_url、vhis-wording.json:F00033-01-000-02<br>頁：25 |
| 保費表（年繳為主）<br>F00033-01-000-02<br>銀計劃 | [官方文件](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00033/F00033-01-000-02-StandardPremium-c.pdf)<br>[來源頁](https://www.vhis.gov.hk/tc/consumer_corner/flexi-plan.html) | 保費生效：2021-04-01<br>認可版本生效：2021-04-01 | 查閱：2026-12-20<br>核對時與官網相符 | 欄位：vhis-anchors/F00033.json:F00033-01-000-02、vhis-plans.json:F00033-01-000-02.premium_doc_url<br>頁：1、2、3 |
| 條款<br>F00033-01-001-02<br>銀計劃+附加醫療費用保障 | [官方文件](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00033/F00033-01-001-02-PlanDoc-c.pdf)<br>[來源頁](https://www.vhis.gov.hk/tc/consumer_corner/flexi-plan.html) | 認可版本生效：2021-04-01 | 查閱：2026-12-20<br>核對時與官網相符 | 欄位：vhis-plans.json:F00033-01-001-02.plan_doc_url、vhis-wording.json:F00033-01-001-02<br>頁：25 |
| 保費表（年繳為主）<br>F00033-01-001-02<br>銀計劃+附加醫療費用保障 | [官方文件](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00033/F00033-01-001-02-StandardPremium-c.pdf)<br>[來源頁](https://www.vhis.gov.hk/tc/consumer_corner/flexi-plan.html) | 保費生效：2021-04-01<br>認可版本生效：2021-04-01 | 查閱：2026-12-20<br>核對時與官網相符 | 欄位：vhis-anchors/F00033.json:F00033-01-001-02、vhis-plans.json:F00033-01-001-02.premium_doc_url<br>頁：1、2、3 |
| 條款<br>F00033-02-000-02<br>金計劃 | [官方文件](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00033/F00033-02-000-02-PlanDoc-c.pdf)<br>[來源頁](https://www.vhis.gov.hk/tc/consumer_corner/flexi-plan.html) | 認可版本生效：2021-04-01 | 查閱：2026-12-20<br>核對時與官網相符 | 欄位：vhis-plans.json:F00033-02-000-02.plan_doc_url、vhis-wording.json:F00033-02-000-02<br>頁：25 |
| 保費表（年繳為主）<br>F00033-02-000-02<br>金計劃 | [官方文件](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00033/F00033-02-000-02-StandardPremium-c.pdf)<br>[來源頁](https://www.vhis.gov.hk/tc/consumer_corner/flexi-plan.html) | 保費生效：2021-04-01<br>認可版本生效：2021-04-01 | 查閱：2026-12-20<br>核對時與官網相符 | 欄位：vhis-anchors/F00033.json:F00033-02-000-02、vhis-plans.json:F00033-02-000-02.premium_doc_url<br>頁：1、2、3 |
| 條款<br>F00033-02-001-02<br>金計劃+附加醫療費用保障 | [官方文件](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00033/F00033-02-001-02-PlanDoc-c.pdf)<br>[來源頁](https://www.vhis.gov.hk/tc/consumer_corner/flexi-plan.html) | 認可版本生效：2021-04-01 | 查閱：2026-12-20<br>核對時與官網相符 | 欄位：vhis-plans.json:F00033-02-001-02.plan_doc_url、vhis-wording.json:F00033-02-001-02<br>頁：25 |
| 保費表（年繳為主）<br>F00033-02-001-02<br>金計劃+附加醫療費用保障 | [官方文件](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00033/F00033-02-001-02-StandardPremium-c.pdf)<br>[來源頁](https://www.vhis.gov.hk/tc/consumer_corner/flexi-plan.html) | 保費生效：2021-04-01<br>認可版本生效：2021-04-01 | 查閱：2026-12-20<br>核對時與官網相符 | 欄位：vhis-anchors/F00033.json:F00033-02-001-02、vhis-plans.json:F00033-02-001-02.premium_doc_url<br>頁：1、2、3 |

完整欄位、本機路徑及 SHA-256 請查看[本公司 JSON](allianz.json) · [返回一覽](#一眼查版本)

<a id="policy-vhis-S00030"></a>

## 安聯醫療保障

- 產品 ID：`vhis-S00030` · 類別：medical-registry
- 狀態：withdrawn · 名冊已覆核，見限制 · 覆核日：2026-12-20
- 產品版本：S00030
- 官方產品頁：[來源 1](https://www.vhis.gov.hk/tc/consumer_corner/standard-plan.html)

**本次變更**

- 政府及安聯均確認提供者由2022-07-01起終止註冊，現有保單可按條款續保。移除錯配跳轉，標明政府停止更新。條款定位第18頁(a)–(l)合計每保單年度上限；舊表按年齡標示。

**限制及待確認**

- 舊表年費及月費各100個年齡男女合計400格，非現行續保價；不加入現行排序。

**文件及來源**

| 類型／認可編號 | 官方文件／來源 | 版本及生效日期 | 查閱／來源狀態 | 涉及欄位及頁數 |
| --- | --- | --- | --- | --- |
| 條款<br>S00030-01-000-02 | [官方文件](https://www.vhis.gov.hk/doc/certifiedplan/sp/S00030/S00030-01-000-02-PlanDoc-c.pdf)<br>[來源頁](https://www.vhis.gov.hk/tc/consumer_corner/standard-plan.html) | 認可版本生效：2021-04-01 | 查閱：2026-12-20<br>核對時與官網相符 | 欄位：vhis-plans.json:S00030-01-000-02.plan_doc_url、vhis-wording.json:S00030-01-000-02<br>頁：18 |
| 保費表（年繳為主）<br>S00030-01-000-02 | [官方文件](https://www.vhis.gov.hk/doc/certifiedplan/sp/S00030/S00030-01-000-02-StandardPremium-c.pdf)<br>[來源頁](https://www.vhis.gov.hk/tc/consumer_corner/standard-plan.html) | 保費生效：2021-04-01<br>認可版本生效：2021-04-01 | 查閱：2026-12-20<br>核對時與官網相符 | 欄位：vhis-anchors/S00030.json:S00030-01-000-02、vhis-plans.json:S00030-01-000-02.premium_doc_url<br>頁：1、2、3 |

完整欄位、本機路徑及 SHA-256 請查看[本公司 JSON](allianz.json) · [返回一覽](#一眼查版本)
