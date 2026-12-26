# Starr 保險｜保單維護

產品：3 項 · [完整資料（JSON）](starr.json) · [公司索引](README.md)

查閱日期是資料核對日，不等同保障或保費生效日；最終適用版本仍須核對正式保單、續保通知及批單。

## 一眼查版本

按產品名查看版本、適用範圍和出處。「—」表示未單列這類文件，並非不保或免費。同一產品多個日期分屬不同版本或級別，不能一律套用最遲日期。

| 產品／認可編號 | 條款或認可版本生效 | 費率生效 | 覆核日 | 狀態 |
| --- | --- | --- | --- | --- |
| [Starr 香港家傭保障（原產品名稱待核）](#policy-domestic-helper-starr) | — | — | 2026-12-26 | 產品身份待核 |
| [Starr 香港家居保障（原產品名稱待核）](#policy-home-starr) | — | — | 2026-12-26 | 產品身份待核 |
| [Starr「卓悅遊」海外旅遊保險](#policy-travel-starr)<br>條款版本：直銷 123869｜Travelead_AS_012023 + OTA-112022 + Travelead_COVID-19_122023 | 未列明 | — | 2026-12-26 | 已覆核，見限制 |

<a id="policy-domestic-helper-starr"></a>

## Starr 香港家傭保障（原產品名稱待核）

- 產品 ID：`domestic-helper-starr` · 類別：domestic-helper
- 狀態：unverified · 產品身份待核 · 覆核日：2026-12-26
- 產品版本：未列明

**本次變更**

- 追溯原記錄「家家傭」連結404，重查官方網售目錄、索償、監管登記、聯保會員、獨立比較及代理一年與兩年試算，沒有相符的香港 Starr 產品。已明確標示身份待核，手機及桌面檢查沒有錯配保費、原文或購買連結。 原址重試404；Starr 港站首頁、索償、FAQ、sitemap 及 ECIRSB 會員名單等7份直接回應與初輪相符，MoneySmart 比較亦未取得同款香港家傭合約。「家家傭」仍待辨識，不當成停售，不報價；網站待核分流重新實測。

**限制及待確認**

- 未取得具名香港保單，無可核實的版本、保障或價格，不能宣稱在售或停售。E&A 試算僅列另一承保人；保監局登記與一般僱員補償資格不是產品證明。見 docs/review/2026-12-26-starr-helper.md。

尚未列出文件來源；不可視為已核實。

<a id="policy-home-starr"></a>

## Starr 香港家居保障（原產品名稱待核）

- 產品 ID：`home-starr` · 類別：home
- 狀態：unverified · 產品身份待核 · 覆核日：2026-12-26
- 產品版本：未列明

**本次變更**

- Starr 香港經紀 CCW 明列家居保險類別，但原網址 404，香港官網、比較站及代理沒有可對應「泰安心」的保單。台灣國泰產險同名產品不可套用；保留身份待核，不列保障額或排名。 重試舊址404，重讀香港 Starr 產品首頁及索償、CCW 經紀 Starr 公司與家居頁、台灣國泰「泰安心」。香港經紀有列家居類別，無清晰同名香港保單；不以台灣產品或估算額填補，維持待核並重測分流。

**限制及待確認**

- 自住多層大廈500平方呎、樓齡0–25年 E&A 實測三款只有亞洲及平安，非 Starr。無法確認產品名、現售狀態、版期及保費，不推算或連往其他保單。

尚未列出文件來源；不可視為已核實。

<a id="policy-travel-starr"></a>

## Starr「卓悅遊」海外旅遊保險

- 產品 ID：`travel-starr` · 類別：travel
- 狀態：active · 已覆核，見限制 · 覆核日：2026-12-26
- 產品版本：Starr International Insurance (Asia) Limited｜直銷123869「卓悅遊」｜主保單 Travelead_AS_012023、外遊警示 OTA-112022、新冠 Travelead_COVID-19_122023。封面 Nov 2022 並非整份合約版本。
- 官方產品頁：[來源 1](https://www.starrinsurance.com.hk/product/travel-insurance/123869)
- [premium_sample](https://www.starrinsurance.com.hk/product/travel-insurance/123869) · 2026-12-26 · 單次 · 亞洲個人（12 行；假設詳見 JSON）
- [premium_trials[0]](https://www.starrinsurance.com.hk/product/travel-insurance/123869) · 2026-12-26 · 單次 · 其他地區及家庭（9 行；假設詳見 JSON）
- [premium_trials[1]](https://www.starrinsurance.com.hk/product/travel-insurance/123869) · 2026-12-26 · 全年 · 全球至2028年1月10日（6 行；假設詳見 JSON）

**本次變更**

- 官網123869及9組報價均指向同一份32頁樣本，逐項比對14項及批註，修正年齡、回港覆診、行李、延誤、取消、額外上限、索償等。實測27個價格、142個 PDF 定位（31個目視）、12個網頁指示及35個比較連結。 核對直銷123869英文樣本。損失證據90天從公司負責期間結束後起計，例外最遲1年由損失日期起計，與中文、15／30天通知分開；緊急啟程交通、酒店及親屬條件、旅行支票須簽署、警示比例和出入境證件均回綁條文。標準亦適用相關定義，不當成有取消保障。 保留三個級別海外住院探望及處理身後事兩項酒店上限、7晚或5晚、膳食除外及共用限額，避免分號後條件在級別頁被截斷。

**限制及待確認**

- 指直銷卓悅遊，非尊尚保。保單、活動及警示按適用批註和日期；報價未分列徵費或實歲，不作固定費率。保單檔案修改日不作生效日。

**文件及來源**

| 類型／認可編號 | 官方文件／來源 | 版本及生效日期 | 查閱／來源狀態 | 涉及欄位及頁數 |
| --- | --- | --- | --- | --- |
| 條款<br>— | [官方文件](https://www.starrinsurance.com.hk/static/products/pdf/Download_Product_Brochure_and_Policy_Specimen_122023_2.pdf)<br>[來源頁](https://www.starrinsurance.com.hk/product/travel-insurance/123869) | 文件版本：直銷 123869｜Travelead_AS_012023 + OTA-112022 + Travelead_COVID-19_122023<br>文件生效：未列明<br>官網及9組實際試算均連同一32頁檔。封面 Nov 2022，檔案修改 2024-04-09，不是生效日。第2–4頁掃描，第10–13頁批註，第14–32頁主約，英文優先。核對有否另發批註及渠道，不可用 Luxe 替換。 第23頁英文與第31頁中文的損失證據90天起計不同，同看第32頁語言條款；勿把提交證明、通知事故及特殊一年上限混為一談。 | 查閱：2026-12-26<br>核對時與官網相符 | 欄位：citations[0]、citations[100]、citations[101]、citations[102] 等 199 項，詳見 JSON<br>頁：2、3、10、12 等 18 項，詳見 JSON |
| 即時試算<br>— | [外部來源](https://www.starrinsurance.com.hk/product/travel-insurance/123869) | 文件版本：Starr「卓悅遊」123869｜單次及全年香港直銷<br>文件生效：未列明<br>重新從產品頁走到報價第2步，不用推廣碼，驗證下載連結。2027-01-11出發，9組、27價；沒問實歲及未列徵費分項。其他渠道及促銷不混入。 | 查閱：2026-12-26<br>外部來源 | 欄位：citations[109]、citations[110]、citations[111]、citations[112] 等 21 項，詳見 JSON<br>頁：— |

完整欄位、本機路徑及 SHA-256 請查看[本公司 JSON](starr.json) · [返回一覽](#一眼查版本)
