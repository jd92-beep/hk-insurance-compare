# Avo 保險｜保單維護

產品：4 項 · [完整資料（JSON）](avo.json) · [公司索引](README.md)

查閱日期是資料核對日，不等同保障或保費生效日；最終適用版本仍須核對正式保單、續保通知及批單。

## 一眼查版本

按產品名查看版本、適用範圍和出處。「—」表示未單列這類文件，並非不保或免費。同一產品多個日期分屬不同版本或級別，不能一律套用最遲日期。

| 產品／認可編號 | 條款或認可版本生效 | 費率生效 | 覆核日 | 狀態 |
| --- | --- | --- | --- | --- |
| [Avo 家居保障](#policy-home-avo)<br>條款版本：POL-PES-01082026-HOC-E | 未列明 | — | 2026-12-26 | 已覆核，見限制 |
| [S00043 · Avo自願醫保（標準）計劃](#policy-medical-avo) | 2021-12-01 | 2021-12-01 | 2026-12-20 | 名冊在列<br>名冊已覆核，見限制 |
| [Avo 香港寵物保障（原產品名稱待核）](#policy-pet-avo) | — | — | 2026-12-20 | 產品身份待核 |
| [Avo「全球暢行旅遊保障」](#policy-travel-avo)<br>條款版本：BEN-PES-01082026-TRE-E、END-PES-01082026-TRM-E 等 8 項，詳見 JSON | 未列明 | — | 2026-12-26 | 已覆核，見限制 |

<a id="policy-home-avo"></a>

## Avo 家居保障

- 產品 ID：`home-avo` · 類別：home
- 狀態：active · 已覆核，見限制 · 覆核日：2026-12-26
- 產品版本：自住、租客、出租業主保障概要及共用保單條款（01082026）
- 官方產品頁：[來源 1](https://www.heyavo.com/zh-hk/products/home)
- [premium_sample](https://www.heyavo.com/zh-hk/products/home) · 2026-12-20 · 年繳 · 按住所用途切換，保留各方案預設保障。（6 行；假設詳見 JSON）

**本次變更**

- 67項保障按自住、租客、出租分列；修正過往索償門檻、家傭與寵物限制、欠租條件及分數。以官網實際切換三種身份，加入基本及升級六個年費，核對預設選項及分頁。 自住及租客的美食家保障列明餐廳須持牌或獲許可；補接寵物、家傭、境外責任、食物中毒、停課及兒童住院等24個給付條件。 按HOM-T第2.1.4項及共用保單補列租客責任與純租約例外；HOM-L自選租金損失包含家居財物事故，記明須單一租客、按金、最低損失、判決及多名租客限制。情境分數須同時有金額及適用條件連結。 寵物意外死亡第4.1.2項連同所有指定事故及每隻金額整段標示；同頁相近文字屬另一項，不以孤立句末定位。 出租業主選項直接列第6.3節不足1個月租金及多名租客一般不保，補鄰近物業、指定死亡情況和保存租務紀錄／及時追討先決條件，租金上限不代替實際給付。 同一選項亦保留租賃損失觸發及紀錄條件。

**限制及待確認**

- 未輸入地址或個別樓宇資料，徵費及折扣未確認。自負額按個案變動，不能用最低值評分。4條網頁位置已實查，另121個 PDF 引用逐項開啟，含全部67個左欄標題。

**文件及來源**

| 類型／認可編號 | 官方文件／來源 | 版本及生效日期 | 查閱／來源狀態 | 涉及欄位及頁數 |
| --- | --- | --- | --- | --- |
| 條款<br>— | [外部來源](https://www.heyavo.com/v0/products/HOM/document?name=policy_wording_zh&plan=HOM-L) | 文件版本：POL-PES-01082026-HOC-E<br>文件生效：未列明<br>第1頁文件代碼 POL-PES-01082026-HOC-E；代碼不等於生效日期。 個人保單及批註可能不同。 已保存相同文件的本地鏡像。 | 查閱：未列明<br>外部來源 | 欄位：source_urls[2]<br>頁：— |
| 條款<br>— | [官方文件](https://www.heyavo.com/v0/products/HOM/document?name=policy_wording_zh&plan=HOM-O)<br>[來源頁](https://www.heyavo.com/zh-hk/products/home) | 文件版本：POL-PES-01082026-HOC-E<br>文件生效：未列明<br>第1頁文件代碼 POL-PES-01082026-HOC-E；代碼不等於生效日期。 個人保單及批註可能不同。 | 查閱：2026-12-20<br>核對時與官網相符 | 欄位：citations[0]、citations[10]、citations[11]、citations[12] 等 102 項，詳見 JSON<br>頁：3、4、5、6 等 13 項，詳見 JSON |
| 其他文件<br>— | [官方文件](https://www.heyavo.com/v0/products/HOM/document?name=benefit_schedule_zh&plan=HOM-L)<br>[來源頁](https://www.heyavo.com/zh-hk/products/home/landlord) | 文件版本：BEN-PES-01082026-HLC-E<br>文件生效：未列明<br>第1頁文件代碼 BEN-PES-01082026-HLC-E；代碼不等於生效日期。 | 查閱：2026-12-20<br>核對時與官網相符 | 欄位：coverage[59]、coverage[60]、coverage[61]、coverage[62] 等 9 項，詳見 JSON<br>頁：1 |
| 其他文件<br>— | [官方文件](https://www.heyavo.com/v0/products/HOM/document?name=benefit_schedule_zh&plan=HOM-O)<br>[來源頁](https://www.heyavo.com/zh-hk/products/home) | 文件版本：BEN-PES-01082026-HOC-E<br>文件生效：未列明<br>第1頁文件代碼 BEN-PES-01082026-HOC-E；代碼不等於生效日期。 | 查閱：2026-12-20<br>核對時與官網相符 | 欄位：coverage[0]、coverage[10]、coverage[11]、coverage[12] 等 31 項，詳見 JSON<br>頁：1、2 |
| 其他文件<br>— | [官方文件](https://www.heyavo.com/v0/products/HOM/document?name=benefit_schedule_zh&plan=HOM-T)<br>[來源頁](https://www.heyavo.com/zh-hk/products/home) | 文件版本：BEN-PES-01082026-HTC-E<br>文件生效：未列明<br>第1頁文件代碼 BEN-PES-01082026-HTC-E；代碼不等於生效日期。 | 查閱：2026-12-20<br>核對時與官網相符 | 欄位：citations[49]、coverage[30]、coverage[31]、coverage[32] 等 31 項，詳見 JSON<br>頁：1、2 |
| 網頁<br>— | [外部來源](https://www.heyavo.com/zh-hk/products/home) | 文件版本：未列明<br>文件生效：未列明<br>網頁來源內容可變；未證實文件版本或生效日期，須以適用保單及當時資料為準。 | 查閱：未列明<br>外部來源 | 欄位：citations[19]、citations[22]、citations[23]、citations[24] 等 11 項，詳見 JSON<br>頁：— |
| 網頁<br>— | [外部來源](https://www.heyavo.com/zh-hk/products/home/landlord) | 文件版本：未列明<br>文件生效：未列明<br>網頁來源內容可變；未證實文件版本或生效日期，須以適用保單及當時資料為準。 | 查閱：未列明<br>外部來源 | 欄位：premium_sample.rows[4]、premium_sample.rows[5]、source_urls[1]<br>頁：— |

完整欄位、本機路徑及 SHA-256 請查看[本公司 JSON](avo.json) · [返回一覽](#一眼查版本)

<a id="policy-medical-avo"></a>

## Avo自願醫保（標準）計劃（S00043）

- 產品 ID：`medical-avo` · 類別：medical
- 狀態：active · 已覆核，見限制 · 覆核日：2026-12-20
- 產品版本：Avo自願醫保（標準）計劃 S00043 2021年12月1日
- 官方產品頁：[來源 1](https://www.heyavo.com/zh-hk/products/vhis)
- [premium_sample](https://www.heyavo.com/zh-hk/products/vhis) · 2026-12-20 · 安我標準計劃 S00043 · 官網按性別及實際年齡預覽年費（2 行；假設詳見 JSON）

**本次變更**

- 核對14項保障及8條款、6不保；修正門診、投保年齡、香港精神科住院，分非吸煙及吸煙男女性年繳，官網逐一試算男女30及60歲，與表列非吸煙者相符。

**限制及待確認**

- 政府及保險公司表400格一致。政府與公司新版手術表日期不同，沒有將個別手術作等同推定；新單和扣稅兩項由官網直接支持，桌面及手機已點擊確認連結，非站內 PDF。

**逐組認可計劃**（同一編號的文件或費率也可能更新）

| 編號 | 級別數 | 認可版本生效 | 費率生效 | 名冊覆核 | 限制及差異 |
| --- | --- | --- | --- | --- | --- |
| S00043 | 1 | 2021-12-01 | 2021-12-01 | 2026-12-20<br>名冊已覆核，見限制 | [公司產品頁](https://www.heyavo.com/zh-hk/products/vhis)<br>醫衞局版本及公司新版文件控制號不同：費率及核心上限一致，手術表須按實際保單版本。無月繳表。 |

**文件及來源**

| 類型／認可編號 | 官方文件／來源 | 版本及生效日期 | 查閱／來源狀態 | 涉及欄位及頁數 |
| --- | --- | --- | --- | --- |
| 條款<br>— | [外部來源](https://www.heyavo.com/v0/products/VHS/document?name=policy_wording_zh) | 文件版本：未列明<br>文件生效：未列明<br>外部文件；未能從已保存證據確認文件版本或生效日期，應以適用原件為準。 | 查閱：未列明<br>外部來源 | 欄位：source_urls[3]<br>頁：— |
| 保費表<br>— | [外部來源](https://www.heyavo.com/v0/products/VHS/document?name=premium_schedule) | 文件版本：未列明<br>保費生效：未列明<br>外部文件；未能從已保存證據確認文件版本或生效日期，應以適用原件為準。 | 查閱：未列明<br>外部來源 | 欄位：source_urls[4]<br>頁：— |
| 其他文件<br>— | [外部來源](https://www.heyavo.com/v0/products/VHS/document?name=benefit_schedule_zh) | 文件版本：未列明<br>文件生效：未列明<br>外部文件；未能從已保存證據確認文件版本或生效日期，應以適用原件為準。 | 查閱：未列明<br>外部來源 | 欄位：source_urls[2]<br>頁：— |
| 網頁<br>— | [外部來源](https://www.heyavo.com/zh-hk/products/vhis) | 文件版本：未列明<br>文件生效：未列明<br>網頁來源內容可變；未證實文件版本或生效日期，須以適用保單及當時資料為準。 | 查閱：未列明<br>外部來源 | 欄位：citations[6]、key_terms[6]、official_buy_url、plan_official_urls.S00043 等 6 項，詳見 JSON<br>頁：— |
| 網頁<br>— | [外部來源](https://www.vhis.gov.hk/tc/consumer_corner/list-plans.html) | 文件版本：未列明<br>文件生效：未列明<br>網頁來源內容可變；未證實文件版本或生效日期，須以適用保單及當時資料為準。 | 查閱：未列明<br>外部來源 | 欄位：source_urls[1]<br>頁：— |
| 網頁<br>— | [外部來源](https://www.vhis.gov.hk/tc/consumer_corner/tax-deduction.html) | 文件版本：未列明<br>文件生效：未列明<br>網頁來源內容可變；未證實文件版本或生效日期，須以適用保單及當時資料為準。 | 查閱：未列明<br>外部來源 | 欄位：citations[7]、key_terms[7]、source_urls[5]<br>頁：— |
| 條款<br>S00043-01-000-01 | [官方文件](https://www.vhis.gov.hk/doc/certifiedplan/sp/S00043/S00043-01-000-01-PlanDoc-c.pdf)<br>[來源頁](https://www.vhis.gov.hk/tc/consumer_corner/standard-plan.html) | 認可版本生效：2021-12-01 | 查閱：2026-12-20<br>核對時與官網相符 | 欄位：citations[0]、citations[10]、citations[11]、citations[12] 等 41 項，詳見 JSON<br>頁：3、8、11、13 等 8 項，詳見 JSON |
| 保費表（年繳為主）<br>S00043-01-000-01 | [官方文件](https://www.vhis.gov.hk/doc/certifiedplan/sp/S00043/S00043-01-000-01-StandardPremium-Bilingual.pdf)<br>[來源頁](https://www.vhis.gov.hk/tc/consumer_corner/standard-plan.html) | 保費生效：2021-12-01<br>認可版本生效：2021-12-01 | 查閱：2026-12-20<br>核對時與官網相符 | 欄位：citations[14]、citations[15]、citations[16]、premium_notes 等 9 項，詳見 JSON<br>頁：1、2、3 |

完整欄位、本機路徑及 SHA-256 請查看[本公司 JSON](avo.json) · [返回一覽](#一眼查版本)

<a id="policy-pet-avo"></a>

## Avo 香港寵物保障（原產品名稱待核）

- 產品 ID：`pet-avo` · 類別：pet
- 狀態：unverified · 產品身份待核 · 覆核日：2026-12-20
- 產品版本：未列明

**本次變更**

- 實查香港產品目錄及舊連結404，消委會原表圖像更正搜尋結果錯置；移除錯配家居保單直接引文，保留身份待核資料，不展示報價及投保。

**限制及待確認**

- 不能確認原紀錄有對應現行香港獨立寵物保單；家居附加並非獨立寵物醫療保單。不能以404推定停售，無可歸屬的賠償、保費或原文。

尚未列出文件來源；不可視為已核實。

<a id="policy-travel-avo"></a>

## Avo「全球暢行旅遊保障」

- 產品 ID：`travel-avo` · 類別：travel
- 狀態：active · 已覆核，見限制 · 覆核日：2026-12-26
- 產品版本：保障表 BEN-PES-01082026-TRC-E／TRE-E、條款 POL-PES-01082026-TRC-E／TRE-E；中英有差異以英文為準，附加保障另看批註。
- 官方產品頁：[來源 1](https://www.heyavo.com/zh-hk/products/travel)
- [premium_sample](https://www.heyavo.com/zh-hk/products/travel) · 2026-12-20 · 香港來回日本 · 單次 7 日（2027-01-11 至 01-17）· 1 成人（2 行；假設詳見 JSON）

**本次變更**

- 重新取得七份官網 PDF，53個原文引用逐項核對；實際選日本單次7天1成人官網折前 Lite 177 / Plus 259，分開單次、全年及其他平台產品。 核對官方英文原件 POL／BEN-PES-01082026-TRE-E；第5.3、6.1、6.4項訂正為最少連續6小時，補充接駁機延誤不可累計、旅程後醫療、輔導及寵物要求。 補旅程取消三類上限、24小時及7／30日條件、警示比例、兌換服務費及同程索償限制。

**限制及待確認**

- 官網優惠碼的截止日與顯示不一致，只列折前顯示額，不保證成交。表單只問成人數目，並非兩個年齡的獨立報價。加購有各自限制。 中文保障表寫超過6小時，英文表與條款寫最少6小時，按語言效力條款採用英文；行李津貼另須符合到達後未送回條件。

**文件及來源**

| 類型／認可編號 | 官方文件／來源 | 版本及生效日期 | 查閱／來源狀態 | 涉及欄位及頁數 |
| --- | --- | --- | --- | --- |
| 條款<br>— | [官方文件](https://www.heyavo.com/v0/products/TRS/document?name=benefit_schedule_en&plan=TRS01)<br>[來源頁](https://www.heyavo.com/en/products/travel) | 文件版本：BEN-PES-01082026-TRE-E<br>文件生效：未列明<br>全球暢行旅遊英文保障表 BEN-PES-01082026-TRE-E，TRS01 官網英文產品頁列明的版本，與中文版本不一致時以英文為準。 | 查閱：2026-12-26<br>核對時與官網相符 | 欄位：citations[19]、coverage[23]、coverage[24]、coverage[25] 等 8 項，詳見 JSON<br>頁：2 |
| 條款<br>— | [官方文件](https://www.heyavo.com/v0/products/TRS/document?name=competition_extension&plan=TRS01)<br>[來源頁](https://www.heyavo.com/zh-hk/products/travel) | 文件版本：END-PES-01082026-TRM-E<br>文件生效：未列明<br>第1頁文件代碼 END-PES-01082026-TRM-E；代碼不等於生效日期。 自選批註須按保單表及所需額外保費適用。 此為正式批註而非一般宣傳資料，須連同主保單及保單表閱讀。 | 查閱：2026-12-20<br>核對時與官網相符 | 欄位：citations[16]、citations[17]、key_terms[10]、key_terms[11] 等 5 項，詳見 JSON<br>頁：3、4 |
| 條款<br>— | [官方文件](https://www.heyavo.com/v0/products/TRS/document?name=covid_extension&plan=TRS01)<br>[來源頁](https://www.heyavo.com/zh-hk/products/travel) | 文件版本：END-PES-01082026-TRA-E<br>文件生效：未列明<br>第1頁文件代碼 END-PES-01082026-TRA-E；代碼不等於生效日期。 此為正式批註而非一般宣傳資料，須連同主保單及保單表閱讀。 | 查閱：2026-12-20<br>核對時與官網相符 | 欄位：citations[13]、key_terms[7]、source_urls[3]<br>頁：1 |
| 條款<br>— | [官方文件](https://www.heyavo.com/v0/products/TRS/document?name=policy_wording_en&plan=TRS01)<br>[來源頁](https://www.heyavo.com/en/products/travel) | 文件版本：POL-PES-01082026-TRE-E<br>文件生效：未列明<br>全球暢行旅遊英文條款 POL-PES-01082026-TRE-E，TRS01 官網英文產品頁列明的版本，與中文版本不一致時以英文為準。 | 查閱：2026-12-26<br>核對時與官網相符 | 欄位：citations[20]、citations[21]、citations[22]、citations[23] 等 36 項，詳見 JSON<br>頁：5、7、8、9 等 5 項，詳見 JSON |
| 條款<br>— | [官方文件](https://www.heyavo.com/v0/products/TRS/document?name=policy_wording_zh&plan=TRS01)<br>[來源頁](https://www.heyavo.com/zh-hk/products/travel) | 文件版本：POL-PES-01082026-TRC-E<br>文件生效：未列明<br>第1頁文件代碼 POL-PES-01082026-TRC-E；代碼不等於生效日期。 個人保單及批註可能不同。 | 查閱：2026-12-20<br>核對時與官網相符 | 欄位：citations[0]、citations[10]、citations[11]、citations[12] 等 26 項，詳見 JSON<br>頁：1、2、3、6 等 10 項，詳見 JSON |
| 條款<br>— | [官方文件](https://www.heyavo.com/v0/products/TRS/document?name=prewedding_extension&plan=TRS01)<br>[來源頁](https://www.heyavo.com/zh-hk/products/travel) | 文件版本：END-PES-01082026-TRW-E<br>文件生效：未列明<br>第1頁文件代碼 END-PES-01082026-TRW-E；代碼不等於生效日期。 自選批註須按保單表及所需額外保費適用。 此為正式批註而非一般宣傳資料，須連同主保單及保單表閱讀。 | 查閱：2026-12-20<br>核對時與官網相符 | 欄位：citations[18]、coverage[33]、key_terms[12]、source_urls[6]<br>頁：5、8 |
| 條款<br>— | [官方文件](https://www.heyavo.com/v0/products/TRS/document?name=water_extension&plan=TRS01)<br>[來源頁](https://www.heyavo.com/zh-hk/products/travel) | 文件版本：END-PES-01082026-TRT-E<br>文件生效：未列明<br>第1頁文件代碼 END-PES-01082026-TRT-E；代碼不等於生效日期。 自選批註須按保單表及所需額外保費適用。 此為正式批註而非一般宣傳資料，須連同主保單及保單表閱讀。 | 查閱：2026-12-20<br>核對時與官網相符 | 欄位：citations[15]、coverage[32]、key_terms[9]、source_urls[5]<br>頁：4、6 |
| 條款<br>— | [官方文件](https://www.heyavo.com/v0/products/TRS/document?name=winter_extension&plan=TRS01)<br>[來源頁](https://www.heyavo.com/zh-hk/products/travel) | 文件版本：END-PES-01082026-TRN-E<br>文件生效：未列明<br>第1頁文件代碼 END-PES-01082026-TRN-E；代碼不等於生效日期。 自選批註須按保單表及所需額外保費適用。 此為正式批註而非一般宣傳資料，須連同主保單及保單表閱讀。 | 查閱：2026-12-20<br>核對時與官網相符 | 欄位：citations[14]、coverage[31]、key_terms[8]、source_urls[4]<br>頁：4、7 |
| 其他文件<br>— | [官方文件](https://www.heyavo.com/v0/products/TRS/document?name=benefit_schedule_zh&plan=TRS01)<br>[來源頁](https://www.heyavo.com/zh-hk/products/travel) | 文件版本：BEN-PES-01082026-TRC-E<br>文件生效：未列明<br>第1頁文件代碼 BEN-PES-01082026-TRC-E；代碼不等於生效日期。 | 查閱：2026-12-20<br>核對時與官網相符 | 欄位：citations[32]、citations[33]、citations[3]、coverage[0] 等 30 項，詳見 JSON<br>頁：1、2 |
| 網頁<br>— | [外部來源](https://www.heyavo.com/en/products/travel) | 文件版本：未列明<br>文件生效：未列明 | 查閱：未列明<br>外部來源 | 欄位：source_urls[10]<br>頁：— |
| 網頁<br>— | [外部來源](https://www.heyavo.com/zh-hk/products/travel) | 文件版本：未列明<br>文件生效：未列明<br>網頁來源內容可變；未證實文件版本或生效日期，須以適用保單及當時資料為準。 | 查閱：未列明<br>外部來源 | 欄位：official_buy_url、premium_sample、source_urls[0]<br>頁：— |

完整欄位、本機路徑及 SHA-256 請查看[本公司 JSON](avo.json) · [返回一覽](#一眼查版本)
