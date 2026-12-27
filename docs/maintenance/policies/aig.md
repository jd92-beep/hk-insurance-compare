# 美亞保險｜保單維護

產品：2 項 · [完整資料（JSON）](aig.json) · [公司索引](README.md)

查閱日期是資料核對日，不等同保障或保費生效日；最終適用版本仍須核對正式保單、續保通知及批單。

## 一眼查版本

按產品名查看版本、適用範圍和出處。「—」表示未單列這類文件，並非不保或免費。同一產品多個日期分屬不同版本或級別，不能一律套用最遲日期。

| 產品／認可編號 | 條款或認可版本生效 | 費率生效 | 覆核日 | 狀態 |
| --- | --- | --- | --- | --- |
| [美亞私家車保險（三保／Auto Select 全保）](#policy-motor-aig)<br>條款版本：May 2017/Nov 2019/Dec2024/Nov2025<br>小冊子版本：AUTO-HK-DIGITAL 07/2021 | 未列明 | — | 2026-12-27 | 已覆核，見限制 |
| [「旅遊智易保」保障計劃（已停售、不設續保）](#policy-travel-aig)<br>條款版本：英 JUL/2024・中 AUG/2024（合併檔 20240805）<br>小冊子版本：20250604 英文 v12、20250604 繁中 v8 | 未列明 | — | 2026-12-27 | 已停售，見限制 |

<a id="policy-motor-aig"></a>

## 美亞私家車保險（三保／Auto Select 全保）

- 產品 ID：`motor-aig` · 類別：motor
- 狀態：active · 已覆核，見限制 · 覆核日：2026-12-27
- 產品版本：香港直購版本，小冊子 20240813 v3 及官網汽車全保頁所列私家車合約 Nov 2025；以簽發保單表、條款及批註為準。
- 官方產品頁：[來源 1](https://buy.aig.com.hk/aigb2c/app/b2c-auto/View/AutoInfo.html?lang=tc)

**本次變更**

- Replaced mismatched windscreen extracts and wrong third-party page with 36 distinct verified links across the v3 summary, November 2025 policy and glass service leaflet. Separated third-party and comprehensive schedules, valuation, the strictly lower NCD threshold, excesses, cancellation and EB001–009 conditions. No promotion or universal premium asserted. 美亞舊報價跳轉曾回傳403，現已另驗新表入口200及見到真實車輛資料欄，網站已改直達。 兩項汽車全保 EB001／EB003 分別補上單張限額列，與同頁碼但不同文件的條款配對。 NCD另連EB004嚴格低於門檻及轉保條文；車匙分列單張、保單表、EB005自付及24小時報案。 第13條由只指向非記名司機短標題改為覆蓋第三者財物墊底費、年齡與經驗、累計和記名例外，兩級均列相應條件。 汽車全保 EB001：按第3頁補租車實付日額、失竊發現後48小時內報警、持牌租車公司發票及尋回或提前修妥終止。修正分級後遺漏報警條件，第三者險不套用。 切換汽車全保保留全損批註；一般市值及投保估值較低者、EB002首年例外均另設定位。 2026-12-27：核對直購 v3、Nov 2025 合約、指定車房說明及官網。補第三者每事件費用合計、車損運送、NCD降級、車匙自付、EB006及EB009、短期費率、指定限制和兩個行政費頁面；不把其他分銷版本當直購。 2026-12-27：汽車全保選級保留擋風玻璃保養、車匙自付、指定車房及其他附帶條件；第三者保障不延伸至全保。

**限制及待確認**

- AIG product and quote pages differ on commercial use and minimum cancellation fee timing. Both are disclosed. The old wording URL was dead; used the current Auto product page link. Public quote landing page verified; automated requests to the downstream AIG submission form returned 403. No individual quote obtained; third-party examples are driver-specific. Second check: accessible form requires policyholder and all named drivers to confirm driving, health and claims declarations before applying. No declarations submitted or simulated rate published. 2026-12-27：非匿名即時試算：公開車價、NCB和年齡等條件不足以報價，未確認駕駛或健康聲明、沒有遞交申請。兩頁行政費及商用車受理方式仍有差異，EB005自付的分項適用須按所持保單確認。

**文件及來源**

| 類型／認可編號 | 官方文件／來源 | 版本及生效日期 | 查閱／來源狀態 | 涉及欄位及頁數 |
| --- | --- | --- | --- | --- |
| 條款<br>— | [官方文件](https://www.aig.com.hk/content/dam/aig/apac/hong-kong/documents/brochure/private-motor-car_may2017_nov2019_dec2024_nov2025-88-no-markup.pdf)<br>[來源頁](https://www.aig.com.hk/zh/personal/auto) | 文件版本：May 2017/Nov 2019/Dec2024/Nov2025<br>文件生效：未列明<br>第1頁頁腳列 May 2017/Nov 2019/Dec2024/Nov2025；為文件版本標識，不等於個人保單生效日。 | 查閱：2026-12-27<br>核對時與官網相符 | 欄位：citations[0]、citations[100]、citations[101]、citations[102] 等 139 項，詳見 JSON<br>頁：1、2、3、4 等 6 項，詳見 JSON |
| 小冊子<br>— | [官方文件](https://www.aig.com.hk/content/dam/aig/apac/hong-kong/documents/brochure/20240813_auto_direct_comprehensive_brochure_v3.pdf)<br>[來源頁](https://www.aig.com.hk/zh/personal/auto) | 文件版本：AUTO-HK-DIGITAL 07/2021<br>文件生效：未列明<br>第1頁文件代碼 AUTO-HK-DIGITAL 07/2021；代碼不等於生效日期。 產品簡介並非完整保單。 | 查閱：2026-12-27<br>核對時與官網相符 | 欄位：citations[25]、citations[26]、citations[32]、citations[33] 等 13 項，詳見 JSON<br>頁：3 |
| 其他文件<br>— | [官方文件](https://www.aig.com.hk/content/dam/aig/apac/hong-kong/documents/brochure/auto_windscreen-service_flyer_final_002.pdf)<br>[來源頁](https://www.aig.com.hk/zh/personal/auto) | 文件版本：未列明<br>文件生效：未列明<br>文件版本及生效日期未見明示；適用版本須核對。 | 查閱：2026-12-27<br>核對時與官網相符 | 欄位：citations[13]、citations[56]、citations[68]、citations[69] 等 7 項，詳見 JSON<br>頁：1 |
| 網頁<br>— | [外部來源](https://buy.aig.com.hk/aigb2c/app/b2c-auto/View/AutoInfo.html?lang=tc) | 文件版本：未列明<br>文件生效：未列明<br>網頁來源內容可變；未證實文件版本或生效日期，須以適用保單及當時資料為準。 | 查閱：未列明<br>外部來源 | 欄位：official_buy_url、source_urls[6]<br>頁：— |
| 網頁<br>— | [外部來源](https://www.aig.com.hk/zh/campaign-pages/tips-to-get-a-car-insurance-quote) | 文件版本：未列明<br>文件生效：未列明<br>網頁來源內容可變；未證實文件版本或生效日期，須以適用保單及當時資料為準。 | 查閱：未列明<br>外部來源 | 欄位：source_urls[5]<br>頁：— |
| 網頁<br>— | [外部來源](https://www.aig.com.hk/zh/levy) | 文件版本：未列明<br>文件生效：未列明 | 查閱：未列明<br>外部來源 | 欄位：citations[104]、citations[105]、key_terms[28]、source_urls[7]<br>頁：— |
| 網頁<br>— | [外部來源](https://www.aig.com.hk/zh/personal/auto) | 文件版本：未列明<br>文件生效：未列明<br>網頁來源內容可變；未證實文件版本或生效日期，須以適用保單及當時資料為準。 | 查閱：未列明<br>外部來源 | 欄位：citations[60]、citations[73]、citations[74]、citations[91] 等 9 項，詳見 JSON<br>頁：— |
| 網頁<br>— | [外部來源](https://www.aig.com.hk/zh/personal/car-insurance-quote) | 文件版本：未列明<br>文件生效：未列明<br>網頁來源內容可變；未證實文件版本或生效日期，須以適用保單及當時資料為準。 | 查閱：未列明<br>外部來源 | 欄位：citations[75]、citations[90]、key_terms[16]、key_terms[25] 等 5 項，詳見 JSON<br>頁：— |

完整欄位、本機路徑及 SHA-256 請查看[本公司 JSON](aig.json) · [返回一覽](#一眼查版本)

<a id="policy-travel-aig"></a>

## 「旅遊智易保」保障計劃（已停售、不設續保）

- 產品 ID：`travel-aig` · 類別：travel
- 狀態：discontinued · 已停售，見限制 · 覆核日：2026-12-27
- 產品版本：美亞香港 20250604 繁中單張 v8、英文 v12；合併保單條款檔 20240805（內含另設適用日期的批註），只供舊單參考。
- 官方產品頁：[來源 1](https://www.aig.com.hk/personal/travel-insurance)、[來源 2](https://www.aig.com.hk/zh/personal/travel-insurance)

**本次變更**

- Historical only: verified June 2025 Chinese v8 and English v12 material still linked by AIG plus policy pages 3, 12, 16, 24, 27. Removed TravelSafe identity and quote pathway. Restored three tier rows, exact under-17 accident boundary, separate general cancellation, COVID and optional benefits and exclusions. All 40 brochure links checked in browser, including the two optional-benefit anchors that required heading review. 已停售旅遊智易保：第2頁限額旁另附第4頁未滿15歲子女護送條件。 歷史單張保留原行標題，新增核心及自選限額對照。非現售，不可新購或續保。 2026-12-27：核對美亞停售公告、繁中 v8、英文 v12 及 JUL/2024 合併本，釐清覆診90日與單張3個月、隔離及疫症、全年延長、年齡和自選附加保障差異。核對歷史費表，保留停售不報價；補回條款實頁、時限及各級限額位置。 2026-12-27：按已核閱條款標明各級適用範圍，選級後保留政府隔離、同因索償、郵輪及潛水限制等條件。

**限制及待確認**

- AIG FAQ says TravelWise cannot be bought or renewed, not that every AIG policy has ended. The product page links the unmodified 58-page contract separately. It and the English FAQ have different age wording at 70. The COVID table skips age 17, no amount inferred. Actual benefits depend on issued schedules and endorsements. Historic HK$17 is not a current premium. 2026-12-27：並非現時在售或續保；簽發保障表與所附批註決定適用版本。17歲新冠限額、70歲資格等有文件差異，不推算。

**文件及來源**

| 類型／認可編號 | 官方文件／來源 | 版本及生效日期 | 查閱／來源狀態 | 涉及欄位及頁數 |
| --- | --- | --- | --- | --- |
| 條款<br>— | [外部來源](https://www.aig.com.hk/content/dam/aig/apac/hong-kong/documents/brochure/travelwise_pw_all_combined_20240805.pdf)<br>[來源頁](https://www.aig.com.hk/zh/personal/travel-insurance) | 文件版本：英 JUL/2024・中 AUG/2024（合併檔 20240805）<br>文件生效：未列明<br>官方 58 頁掃描本。單次英文第 1–13 頁、全年第 14–26 頁；第 27–31 頁為批註，中文在第 32–58 頁。檔案日期不等同生效日，外遊警示批註另有出發日期。 | 查閱：2026-12-27<br>歷史版本 | 欄位：citations[100]、citations[101]、citations[102]、citations[103] 等 129 項，詳見 JSON<br>頁：1、2、3、4 等 23 項，詳見 JSON |
| 小冊子<br>— | [外部來源](https://www.aig.com.hk/content/dam/aig/apac/hong-kong/documents/brochure/20250604_travelwise_brochure_co-price_en_v12.pdf)<br>[來源頁](https://www.aig.com.hk/personal/travel-insurance) | 文件版本：20250604 英文 v12<br>文件生效：未列明<br>檔名版本並非生效日期。單次計劃的 70 歲資格在第 17、18 頁不同，不能單憑價表推斷資格。 | 查閱：2026-12-27<br>歷史版本 | 欄位：citations[39]、citations[40]、citations[41]、citations[42] 等 14 項，詳見 JSON<br>頁：3、4、12、13 等 6 項，詳見 JSON |
| 小冊子<br>— | [外部來源](https://www.aig.com.hk/content/dam/aig/apac/hong-kong/documents/brochure/20250604_travelwise_brochure_co-price_tc-v8.pdf)<br>[來源頁](https://www.aig.com.hk/zh/personal/travel-insurance) | 文件版本：20250604 繁中 v8<br>文件生效：未列明<br>以美亞香港仍列的歷史單張檔名識別版本，並非保單生效日。只供舊單核對，保費並非現價。 | 查閱：2026-12-27<br>歷史版本 | 欄位：citations[0]、citations[10]、citations[11]、citations[12] 等 82 項，詳見 JSON<br>頁：1、2、3、4 等 10 項，詳見 JSON |
| 網頁<br>— | [外部來源](https://www.aig.com.hk/personal/travel-insurance) | 文件版本：未列明<br>文件生效：未列明<br>網頁來源內容可變；未證實文件版本或生效日期，須以適用保單及當時資料為準。 | 查閱：未列明<br>外部來源 | 欄位：source_urls[3]<br>頁：— |
| 網頁<br>— | [外部來源](https://www.aig.com.hk/zh/personal/travel-insurance) | 文件版本：未列明<br>文件生效：未列明<br>網頁來源內容可變；未證實文件版本或生效日期，須以適用保單及當時資料為準。 | 查閱：未列明<br>外部來源 | 欄位：source_urls[0]<br>頁：— |

完整欄位、本機路徑及 SHA-256 請查看[本公司 JSON](aig.json) · [返回一覽](#一眼查版本)
