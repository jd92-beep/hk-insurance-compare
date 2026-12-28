# 忠意保險｜保單維護

產品：5 項 · [完整資料（JSON）](generali.json) · [公司索引](README.md)

查閱日期是資料核對日，不等同保障或保費生效日；最終適用版本仍須核對正式保單、續保通知及批單。

## 一眼查版本

按產品名查看版本、適用範圍和出處。「—」表示未單列這類文件，並非不保或免費。同一產品多個日期分屬不同版本或級別，不能一律套用最遲日期。

| 產品／認可編號 | 條款或認可版本生效 | 費率生效 | 覆核日 | 狀態 |
| --- | --- | --- | --- | --- |
| [人身意外保障計劃](#policy-accident-generali)<br>條款版本：IPZ/202407<br>小冊子版本：AH/PAI/ENTC/JAN24 | 未列明 | — | 2026-12-28 | 已覆核，見限制 |
| [加愛無限保險計劃](#policy-critical-illness-generali)<br>小冊子版本：RL/LGPIP/ENTC/OCT26 | — | — | 2026-12-28 | 已覆核，見限制 |
| [忠意家庭僱傭保險](#policy-domestic-helper-generali)<br>條款版本：DHIP / 202407、DHIP / 202407｜英文入口 等 3 項，詳見 JSON<br>小冊子版本：雙語單張｜CMS 索引、20190930_Domestic_Helper_final 等 3 項，詳見 JSON | 未列明 | — | 2026-12-28 | 已覆核，見限制 |
| [智勝保險計劃](#policy-life-generali)<br>小冊子版本：RL/LMIP/ENTC/OCT26、RL/LMIP/ENTC/OCT26（英語頁路徑） | — | — | 2026-12-28 | 已覆核，見限制 |
| [忠意旅遊保](#policy-travel-generali)<br>條款版本：BTJ/202505<br>小冊子版本：AH/BTJ/EN/AUG24、AH/BTJ/CH/AUG24 | 未列明 | — | 2026-12-28 | 已覆核，見限制 |

<a id="policy-accident-generali"></a>

## 人身意外保障計劃

- 產品 ID：`accident-generali` · 類別：accident
- 狀態：active · 已覆核，見限制 · 覆核日：2026-12-28
- 產品版本：IPZ/202407 八頁保單樣本；AH/PAI/ENTC/JAN24 十頁雙語冊（官網2024檔名）
- 官方產品頁：[來源 1](https://www.generali.com.hk/ZH_HK/accident-and-hospital-care/personal-accident-insurance-plan)
- [premium_sample](https://sitecontent-prd.s3.ap-east-1.amazonaws.com/bravo/Product_leaflet/Product_leaflet_IPA.pdf) · 2026-12-28 · 每名成人年度表價（30或60歲按職業類別選行），子女表列費用另行列出。（12 行；假設詳見 JSON）

**本次變更**

- 按忠意香港中英文頁連結核對IPZ/202407及JAN24，補齊20項傷殘表、A1累計達額終止、轉職、短期費、A5扣項、A7及十九項不保和第8頁批註。分列子女免費保障及三職業共十二格參考年費，逐格點擊。 IPZ/202407保單39,417規範字元全文相同，JAN24冊除導覽字外正文相符。分開A2實際醫療費12個月、A3引述的費用定義90日及交證明90日，運送與定義排除須問承保人。核對A1事件限制和左手、已有病症連續受保例外、職業及子女12格表價，不作即時價。 2026-12-28：按繁英官網連結核對三款計劃12格保費及153條逐頁原文，列明承保表未列住所地址時A4不適用。

**限制及待確認**

- 分銷鏡像按官方索引內容比對，非當日重取雜湊。Bravo入口實測轉往維護通告，報價與新單狀態未確認。A2的12個月與另一90日定義、A4事件與單張例子的差異須查實際承保表及批註。 2026-12-28：留存Bravo版本與官網逐頁文字核對，未確認檔案位元相同，不將轉載檔當官方檔。BRAVO轉往通知頁，未確認銷售及即時價。

**文件及來源**

| 類型／認可編號 | 官方文件／來源 | 版本及生效日期 | 查閱／來源狀態 | 涉及欄位及頁數 |
| --- | --- | --- | --- | --- |
| 條款<br>— | [中介託管副本](https://sitecontent-prd.s3.ap-east-1.amazonaws.com/bravo/Product_leaflet/Product_Provision_Generali_Personal_Accident_Insurance_Policy.pdf)<br>[承保人對照頁](https://www.generali.com.hk/ZH_HK/accident-and-hospital-care/personal-accident-insurance-plan) | 文件版本：IPZ/202407<br>文件生效：未列明<br>8頁香港保單樣本。p3 A2 12個月、p2另一定義90日保留差異。p4 A4涵蓋A1事件1–20，單張僅舉身故。當日未重取S3位元組。 | 查閱：2026-12-24<br>中介副本，指定內容已與承保人資料對照 | 欄位：citations[0]、citations[118]、citations[119]、citations[11] 等 180 項，詳見 JSON<br>頁：1、2、3、4 等 8 項，詳見 JSON |
| 條款<br>— | [外部來源](https://www.generali.com.hk//file-library/24884949-3dca-4d73-ba3f-d7ef0ea1e24d/GeneraliPersonalAccidentinsurance_PolicyWording_July20241PZ.pdf) | 文件版本：IPZ/202407<br>文件生效：未列明<br>中英文頁連出的兩份英文樣本文字相同。A1累計終止、轉高危職業比例、短期費及第8頁批註須保留。 | 查閱：2026-12-24<br>外部來源 | 欄位：source_urls[5]<br>頁：— |
| 條款<br>— | [外部來源](https://www.generali.com.hk//file-library/a8d8b70b-317c-4cd8-872a-cc0069229683/GeneraliPersonalAccidentinsurance_PolicyWording_July20241PZ-TC.pdf) | 文件版本：IPZ/202407<br>文件生效：未列明<br>中英文頁連出的兩份英文樣本文字相同。A1累計終止、轉高危職業比例、短期費及第8頁批註須保留。 | 查閱：2026-12-24<br>外部來源 | 欄位：source_urls[3]<br>頁：— |
| 小冊子<br>— | [中介託管副本](https://sitecontent-prd.s3.ap-east-1.amazonaws.com/bravo/Product_leaflet/Product_leaflet_IPA.pdf)<br>[承保人對照頁](https://www.generali.com.hk/ZH_HK/accident-and-hospital-care/personal-accident-insurance-plan) | 文件版本：AH/PAI/ENTC/JAN24<br>文件生效：未列明<br>分銷版與中英文產品頁連結索引同內容，p6三職業及子女價格、p8合資格家庭贈送條件分列。當日未重取S3位元組。 | 查閱：2026-12-24<br>中介副本，指定內容已與承保人資料對照 | 欄位：citations[100]、citations[101]、citations[102]、citations[103] 等 56 項，詳見 JSON<br>頁：4、6、7、8 |
| 小冊子<br>— | [外部來源](https://www.generali.com.hk//file-library/8f5069fd-f451-45f5-9ab8-d8963300fd85/GeneraliIPABrochure_2024.pdf) | 文件版本：AH/PAI/ENTC/JAN24<br>文件生效：未列明<br>官網2024單張索引同版，2026-12-24核對職業級別及子女表列保費，非即時試算。 | 查閱：2026-12-24<br>外部來源 | 欄位：source_urls[4]<br>頁：— |
| 小冊子<br>— | [外部來源](https://www.generali.com.hk//file-library/ab1237cb-3bff-4cbf-aa17-a80080a3cec1/GeneraliIPABrochure_2024-TC.pdf) | 文件版本：AH/PAI/ENTC/JAN24<br>文件生效：未列明<br>官網2024單張索引同版，2026-12-24核對職業級別及子女表列保費，非即時試算。 | 查閱：2026-12-24<br>外部來源 | 欄位：source_urls[2]<br>頁：— |
| 網頁<br>— | [外部來源](https://www.generali.com.hk/EN_US/accident-and-hospital-care/personal-accident-insurance-plan) | 文件版本：Generali Personal Accident Insurance Plan<br>文件生效：未列明<br>兩語產品頁均連至Bravo投保及同碼條款，不能將銷售狀態、費率與「忠意乘」等同。 | 查閱：2026-12-24<br>外部來源 | 欄位：source_urls[1]<br>頁：— |
| 網頁<br>— | [外部來源](https://www.generali.com.hk/EN_US/campaign/bravo-notice) | 文件版本：BRAVO 維護通告<br>文件生效：未列明<br>旅遊及人身意外投保入口核對時導往維護通知，網上報價暫停。單張列個人參考表價，非即時優惠成交價。 | 查閱：2026-12-24<br>外部來源 | 欄位：citations[115]、premium_notes、source_urls[6]<br>頁：— |
| 網頁<br>— | [外部來源](https://www.generali.com.hk/EN_US/sanctioned_countries) | 文件版本：Country-Based Sanctions Tables<br>文件生效：未列明<br>第8頁動態引入的除外地區表，不與Restricted清單混用。 | 查閱：2026-12-24<br>外部來源 | 欄位：citations[96]、key_terms[40]、source_urls[7]<br>頁：— |
| 網頁<br>— | [外部來源](https://www.generali.com.hk/ZH_HK/accident-and-hospital-care/personal-accident-insurance-plan) | 文件版本：Generali Personal Accident Insurance Plan<br>文件生效：未列明<br>兩語產品頁均連至Bravo投保及同碼條款，不能將銷售狀態、費率與「忠意乘」等同。 | 查閱：2026-12-24<br>外部來源 | 欄位：official_buy_url、source_urls[0]<br>頁：— |
| 網頁<br>— | [外部來源](https://www.generali.com.hk/ZH_HK/claims_and_support/insurance_levy) | 文件版本：保費徵費<br>文件生效：未列明<br>按適用保費及年度上限另核。 | 查閱：2026-12-24<br>外部來源 | 欄位：citations[116]、premium_notes、source_urls[8]<br>頁：— |

完整欄位、本機路徑及 SHA-256 請查看[本公司 JSON](generali.json) · [返回一覽](#一眼查版本)

<a id="policy-critical-illness-generali"></a>

## 加愛無限保險計劃

- 產品 ID：`critical-illness-generali` · 類別：critical-illness
- 狀態：active · 已覆核，見限制 · 覆核日：2026-12-28
- 產品版本：香港產品冊 RL/LGPIP/ENTC/OCT26；指定醫院表 RL/DHF/LGPIP/ENTC/OCT26；第四季推廣 RL/PF/ENTC/OCT26（非主約版本）
- 官方產品頁：[來源 1](https://www.generali.com.hk/ZH_HK/critical-illness-protection/lionguardian-plusone)

**本次變更**

- 重核2026年10月版3份文件、完整69+69個病名及5款符號、10間指定醫院，細分重賠/早期終止/轉換/身故與主要不保。區分0歲受保人與30歲投保人、32歲個案及指定渠道翌年回贈。 OCT26 14頁官網文字差異為字型、欄位及頁碼次序，逐個比對138病名；補足五組符號、精神疾病上限、癌症重賠、轉換、自殺及中英既有狀況字眼，未以32歲個案或0歲受保人例子作30歲報價。核對Q4指定渠道，非現金折扣。 2026-12-28：核對OCT26兩個產品冊入口、指定醫院名單與指定渠道第四季回贈，明列器官狀況須連續達標及繳清後預存餘額去向。 2026-12-28：從早期疾病個別上限另連20%計法及累計終止條款，避免單看個別上限。

**限制及待確認**

- 現行官網索引與既存同碼鏡像逐頁文字及版面核對，未成功再下載官網檔案驗新雜湊；未獲主約或可匿名取得的30及60歲保費。心臟病發作、中風重賠起點、職業感染及終止時點有文字差異，主約優先。 2026-12-28：未公開完整主約；嬰兒及32歲示例並非30／60歲即時報價。

**文件及來源**

| 類型／認可編號 | 官方文件／來源 | 版本及生效日期 | 查閱／來源狀態 | 涉及欄位及頁數 |
| --- | --- | --- | --- | --- |
| 小冊子<br>— | [官方文件](https://www.generali.com.hk//file-library/6b64b86f-1184-4791-8472-bc0f990e37f6/LionGuardianPlusOneInsurancePlan_ProductBrochure_ENTC_OCT26.pdf)<br>[來源頁](https://www.generali.com.hk/ZH_HK/critical-illness-protection/lionguardian-plusone) | 文件版本：RL/LGPIP/ENTC/OCT26<br>文件生效：未列明<br>香港加愛無限基礎計劃，14頁。p6給付算式、pp8–9兩欄病名及符號、p10次數及重複等候、p12終止。官網同碼另有不同 UUID。未取得主約。 | 查閱：2026-12-24<br>核對時與官網相符 | 欄位：citations[0]、citations[10]、citations[11]、citations[12] 等 119 項，詳見 JSON<br>頁：3、4、5、6 等 10 項，詳見 JSON |
| 小冊子<br>— | [外部來源](https://www.generali.com.hk/file-library/d4dfd22a-50d5-44f0-8c10-79a2849847d5/LionGuardianPlusOneInsurancePlan_ProductBrochure_ENTC_OCT26.pdf) | 文件版本：RL/LGPIP/ENTC/OCT26<br>文件生效：未列明<br>另一官方路徑同碼產品冊，據官方索引交叉比對，非新取位元組。 | 查閱：2026-12-24<br>外部來源 | 欄位：source_urls[1]<br>頁：— |
| 優惠條款<br>— | [官方文件](https://www.generali.com.hk//file-library/4db86e36-9ae3-446c-9b0d-f84acd2a86cf/2026Q4Customerpromotionoffer_ENTC.pdf)<br>[來源頁](https://www.generali.com.hk/ZH_HK/critical-illness-protection/lionguardian-plusone) | 文件版本：RL/PF/ENTC/OCT26<br>文件生效：2026-10-01<br>本產品只適用p2對應行及pp3–4細則，申請至2026-12-31，最遲2027-02-28簽發。 | 查閱：2026-12-24<br>核對時與官網相符 | 欄位：citations[51]、citations[52]、citations[53]、citations[54] 等 9 項，詳見 JSON<br>頁：2、3、4 |
| 其他文件<br>— | [官方文件](https://www.generali.com.hk//file-library/cad77e7f-fcac-49db-bc24-59870941dcbb/LionGuardianPlusOneInsurancePlan-DesignatedHospitalsforSeverePsychiatricIllnessFlyer_ENTC_OCT26.pdf)<br>[來源頁](https://www.generali.com.hk/ZH_HK/critical-illness-protection/lionguardian-plusone) | 文件版本：RL/DHF/LGPIP/ENTC/OCT26<br>文件生效：未列明<br>香港加愛無限嚴重精神疾病的10間指定醫院，非精神科通用名單。 | 查閱：2026-12-24<br>核對時與官網相符 | 欄位：coverage[16]、source_urls[3]<br>頁：1 |
| 網頁<br>— | [外部來源](https://www.generali.com.hk/ZH_HK/critical-illness-protection/lionguardian-plusone) | 文件版本：加愛無限保險計劃｜2026 Q4<br>文件生效：未列明<br>首年US$170.67為嬰兒例子，30歲是投保人，並非受保人。未找到可匿名實取的30/60歲受保人公開價。 | 查閱：2026-12-24<br>外部來源 | 欄位：citations[48]、official_buy_url、premium_notes、source_urls[0]<br>頁：— |

完整欄位、本機路徑及 SHA-256 請查看[本公司 JSON](generali.json) · [返回一覽](#一眼查版本)

<a id="policy-domestic-helper-generali"></a>

## 忠意家庭僱傭保險

- 產品 ID：`domestic-helper-generali` · 類別：domestic-helper
- 狀態：active · 已覆核，見限制 · 覆核日：2026-12-28
- 產品版本：DHIP/202407 英文保單；20190930 標題之雙語單張，無明示適用日期
- 官方產品頁：[來源 1](https://www.generali.com.hk/ZH_HK/home-and-domestic-helper/domestic-helper-insurance)
- [premium_sample](https://www.nova-insure.com/uploads/file/202502/DHI_Leaflet__Website_.pdf) · 2026-12-28 · 一名30歲海外家庭傭工，按雙語單張的一年保費。（2 行；假設詳見 JSON）

**本次變更**

- 取回官方DHIP/202407原件13頁並逐位元核對。依雙語單張，30歲一名外傭年費基本500及自選加100，另計徵費。分清借貸及忠誠只屬第4節，15日按疾病開始日期、香港休息日意外及三節60歲續保條件。 官網索引DHIP/202407與13頁正文逐頁相符，複核官網中英文小冊連結不同，僅保留舊冊兩個參考表價，不推算60歲。勞工處一般回程與保險遣送分開。MoneySmart無門診卡亦列忠誠保障，依保單限定自選第4節，補足分項、15日及身故不同賠連結。 把官網無自付額聲明自是否另繳保費移到獨立一項，同時列明意外牙科及自選門診扣其他可獲賠款的兩處原文。 2026-12-28：更正承保人為忠意保險有限公司香港分行，核對繁英兩個費表連結及新域轉載第1頁，補薪酬低報、遣送出發地、家居財物除外及外傭工傷呈報。

**限制及待確認**

- 單張未標費率生效日期，新域轉載附頁不是保單。未取得即時價，60歲不推算保費。盜竊通知與發現條件的連詞、地域及個別附表由忠意確認，法定責任另參照勞工處。 2026-12-28：公開單張沒有生效日期，保費並非即時價，60歲、忠誠及個別承保條件仍須確認。

**文件及來源**

| 類型／認可編號 | 官方文件／來源 | 版本及生效日期 | 查閱／來源狀態 | 涉及欄位及頁數 |
| --- | --- | --- | --- | --- |
| 條款<br>— | [官方文件](https://cms.generali.com.hk/file-library/4efab324-ef43-4ba0-a812-f540a2061f26/9_DomesticHelper.pdf)<br>[來源頁](https://www.generali.com.hk/EN_US/home-and-domestic-helper/domestic-helper-insurance) | 文件版本：DHIP / 202407<br>文件生效：未列明<br>香港英文官網連結同一公用文件庫的13頁原檔下載，與既有鏡像及另一公開副本SHA-256相同。第1節僱員補償與第2至4節的60歲續保限制分開核實。第4節連同忠誠及借貸為自選。 | 查閱：2026-12-24<br>核對時與官網相符 | 欄位：citations[0]、citations[10]、citations[11]、citations[12] 等 101 項，詳見 JSON<br>頁：1、2、3、4 等 12 項，詳見 JSON |
| 條款<br>— | [外部來源](https://www.generali.com.hk/file-library/4efab324-ef43-4ba0-a812-f540a2061f26/9_DomesticHelper.pdf) | 文件版本：DHIP / 202407｜英文入口<br>文件生效：未列明<br>英文產品頁連結，原件在忠意CMS按相同物件ID找到。 | 查閱：2026-12-24<br>外部來源 | 欄位：source_urls[2]<br>頁：— |
| 條款<br>— | [外部來源](https://www.generali.com.hk/file-library/73854ada-a03d-43e6-bfaa-b4715a43a411/9_DomesticHelper-TC.pdf) | 文件版本：DHIP / 202407｜繁中入口<br>文件生效：未列明<br>雖然檔名為TC，本輪可讀索引正文仍是英文；不能視為獨立中文翻譯。 | 查閱：2026-12-24<br>外部來源 | 欄位：source_urls[3]<br>頁：— |
| 小冊子<br>— | [外部來源](https://cms.generali.com.hk/file-library/bdeabf49-4310-4efa-8165-434aa674db26/domestic-helper-product-brochure-en-tc.pdf) | 文件版本：雙語單張｜CMS 索引<br>文件生效：未列明<br>與官方網站共用檔案ID。未重新下載原件，不聲稱與新域PDF整份相同。 | 查閱：2026-12-24<br>外部來源 | 欄位：source_urls[5]<br>頁：— |
| 小冊子<br>— | [外部來源](https://www.generali.com.hk/file-library/bdeabf49-4310-4efa-8165-434aa674db26/domestic-helper-product-brochure-en-tc.pdf) | 文件版本：20190930_Domestic_Helper_final<br>文件生效：未列明<br>繁中產品頁連結的雙語掃描單張，索引列每名外傭基本500、自選100、最低300、住院25,000。換版時重取附表和第1頁。 | 查閱：2026-12-24<br>外部來源 | 欄位：source_urls[4]<br>頁：— |
| 小冊子<br>— | [中介託管副本](https://www.nova-insure.com/uploads/file/202502/DHI_Leaflet__Website_.pdf)<br>[承保人對照頁](https://www.generali.com.hk/ZH_HK/home-and-domestic-helper/domestic-helper-insurance) | 文件版本：20190930_Domestic_Helper_final｜新域轉載<br>文件生效：未列明<br>僅第1及2頁為忠意小冊子，3–7頁非保單。第1頁視讀基本年費500、另購100、最低300，另計徵費及相關收費。與官方單張索引內容對照，不視轉載日期或標題為新單費率生效日。 | 查閱：2026-12-28<br>中介副本，指定內容已與承保人資料對照 | 欄位：citations[14]、citations[15]、citations[16]、citations[19] 等 14 項，詳見 JSON<br>頁：1 |
| 其他文件<br>— | [外部來源](https://www.generali.com.hk/file-library/5917e990-ddfb-4a00-85f2-023d2249ccef/domestic-helper-product-brochure-en-tc.pdf) | 文件版本：未列明<br>文件生效：未列明 | 查閱：未列明<br>外部來源 | 欄位：source_urls[10]<br>頁：— |
| 網頁<br>— | [外部來源](https://www.fdh.labour.gov.hk/en/employer_corner.html) | 文件版本：勞工處外傭專區<br>文件生效：未列明<br>標準僱傭合約的醫療責任及例外。 | 查閱：2026-12-24<br>外部來源 | 欄位：citations[30]、citations[65]、citations[73]、citations[74] 等 10 項，詳見 JSON<br>頁：— |
| 網頁<br>— | [外部來源](https://www.generali.com.hk/EN_US/home-and-domestic-helper/domestic-helper-insurance) | 文件版本：Domestic Helper Insurance<br>文件生效：未列明<br>核對實際連結的單張與條款，不以第三方計劃卡代替附表。 | 查閱：2026-12-24<br>外部來源 | 欄位：source_urls[1]<br>頁：— |
| 網頁<br>— | [外部來源](https://www.generali.com.hk/ZH_HK/home-and-domestic-helper/domestic-helper-insurance) | 文件版本：家庭僱傭保險<br>文件生效：未列明<br>無自付額，自選門診，產品頁為查詢入口，未見匿名試算。 | 查閱：2026-12-24<br>外部來源 | 欄位：citations[2]、citations[47]、citations[48]、coverage[1] 等 8 項，詳見 JSON<br>頁：— |
| 網頁<br>— | [外部來源](https://www.labour.gov.hk/eng/legislat/content1.htm) | 文件版本：勞工處｜僱員補償條例<br>文件生效：未列明<br>僱主法定責任與保單除外須分開。 | 查閱：2026-12-24<br>外部來源 | 欄位：citations[29]、key_terms[11]、source_urls[6]<br>頁：— |
| 網頁<br>— | [外部來源](https://www.labour.gov.hk/tc/faq/cap282b_whole.htm) | 文件版本：未列明<br>文件生效：未列明 | 查閱：未列明<br>外部來源 | 欄位：citations[77]、citations[78]、key_terms[15]、source_urls[11]<br>頁：— |

完整欄位、本機路徑及 SHA-256 請查看[本公司 JSON](generali.json) · [返回一覽](#一眼查版本)

<a id="policy-life-generali"></a>

## 智勝保險計劃

- 產品 ID：`life-generali` · 類別：life
- 狀態：active · 已覆核，見限制 · 覆核日：2026-12-28
- 產品版本：RL/LMIP/ENTC/OCT26 產品冊（非主約）；另核保監局指引29
- 官方產品頁：[來源 1](https://www.generali.com.hk/ZH_HK/life-protection/lion-master-term-life-plan)

**本次變更**

- 智勝分開保證期、保費繳付及保障年期，修正定價公式、純保障、保證轉換條件、冷靜期與終止。鏡像第4頁5個私用字型欄位逐格目視並以解碼覆查，年齡按上次生日。 官網智勝OCT26再核，按實圖重查5項私用字碼欄位，保證期不當供款期，另連漏繳、轉換口徑與承保費率。保監局GL29按實體6及7頁標識交付、順延與轉換例外，外部索引不冒充本地高亮。未取得年齡報價。 2026-12-28：核對OCT26三種保證期及指引29，分開保證續保、保費保證和欠繳失效，轉換權直連新保額及審批要求。

**限制及待確認**

- 官網與兩語產品冊索引可查，但當日官網及報價頁遇安全驗證。不能當成重取PDF或確認接受新單。正式主約、寬限日數、30/60歲價格及轉換目標待核，指引29以交付計，與冊內發予用語有差。 2026-12-28：未有完整主約、寬限日數或30／60歲個人報價。

**文件及來源**

| 類型／認可編號 | 官方文件／來源 | 版本及生效日期 | 查閱／來源狀態 | 涉及欄位及頁數 |
| --- | --- | --- | --- | --- |
| 小冊子<br>— | [官方文件](https://www.generali.com.hk//file-library/1e700424-6f88-4851-863d-a1cce7c5549e/LionMasterInsurancePlan_ProductBrochure_ENTC_OCT26.pdf)<br>[來源頁](https://www.generali.com.hk/ZH_HK/life-protection/lion-master-term-life-plan) | 文件版本：RL/LMIP/ENTC/OCT26<br>文件生效：未列明<br>香港智勝定期壽險產品冊。第4頁數字為私用字型，重新渲染按格核實；主約未公開。 | 查閱：2026-12-24<br>核對時與官網相符 | 欄位：citations[10]、citations[11]、citations[14]、citations[15] 等 46 項，詳見 JSON<br>頁：3、4、5 |
| 小冊子<br>— | [外部來源](https://www.generali.com.hk//file-library/adae5482-7d8e-4b63-a15d-249840369a75/LionMasterInsurancePlan_ProductBrochure_ENTC_OCT26.pdf) | 文件版本：RL/LMIP/ENTC/OCT26（英語頁路徑）<br>文件生效：未列明<br>與繁中版比較可抽取的原文一致。年齡、保額與保障百分比從鏡像檢視，非重新取得原件。 | 查閱：2026-12-24<br>外部來源 | 欄位：source_urls[2]<br>頁：— |
| 其他文件<br>— | [外部來源](https://www.ia.org.hk/tc/legislative_framework/files/GL29.pdf) | 文件版本：保監局指引29 §4.3(d)、§5.3–5.4<br>文件生效：2019-09-23<br>送達與發出的差異、按現有保單行使轉換權的範圍，非本產品條款。 | 查閱：2026-12-24<br>外部來源 | 欄位：citations[12]、citations[13]、citations[18]、key_terms[10] 等 6 項，詳見 JSON<br>頁：6、7 |
| 網頁<br>— | [外部來源](https://www.generali.com.hk/EN_US/life-protection/lion-master-term-life-plan) | 文件版本：香港智勝產品頁（英文）<br>文件生效：未列明<br>官網同名不同PDF路徑，未見正式主約、公開牌價或可直接取得的即時試算。 | 查閱：2026-12-24<br>外部來源 | 欄位：source_urls[1]<br>頁：— |
| 網頁<br>— | [外部來源](https://www.generali.com.hk/ZH_HK/life-protection/lion-master-term-life-plan) | 文件版本：香港智勝產品頁（繁中）<br>文件生效：未列明<br>公開頁列續保至100歲。不能據產品頁確認是否接受新單或保費。 | 查閱：2026-12-24<br>外部來源 | 欄位：citations[0]、coverage[3]、official_buy_url、source_urls[0]<br>頁：— |

完整欄位、本機路徑及 SHA-256 請查看[本公司 JSON](generali.json) · [返回一覽](#一眼查版本)

<a id="policy-travel-generali"></a>

## 忠意旅遊保

- 產品 ID：`travel-generali` · 類別：travel
- 狀態：active · 已覆核，見限制 · 覆核日：2026-12-28
- 產品版本：保單 BTJ/202505；費表及保障表 AH/BTJ/EN/AUG24（另對中文 AUG24），版碼並非生效日期
- 官方產品頁：[來源 1](https://www.generali.com.hk/ZH_HK/travel-and-study-aboard/bravo-travel-protector)
- [premium_sample](https://cms.generali.com.hk/file-library/b144044a-864d-4189-a217-59bb17ead69b/BravoTravelProtector_brochure_0824_Eng_final.pdf) · 2026-12-24 · 一名香港居民，30歲或60歲，單次7天或全年個人基本保障。（6 行；假設詳見 JSON）

**本次變更**

- BTJ/202505 中英31頁官方正文與鏡像正規化逐字一致。補齊43行包括九項單次尊貴自選郵輪、黑警90/7日期限區分、懷孕意外例外及行李扣減，移除混入NovaCare。30日×10欄、額外日、全年價及六個個人表價格定位。 BRAVO 官網雙語 BTJ/202505 共31頁正文再核，116,864個規範字符全同（不等於遠端檔案位元比對）。補齊2a／2b殘疾比例、5a折舊、已存在病症時點、72歲續保限制及第16條退費與單張／條號差異。AUG24六個基本保費示例重算一致，12月26日QR仍轉通知頁但403，不判定仍維護，非新單報價。 2026-12-28：按BTJ/202505補指定傳染病的香港治療例外、隔離地點及時長、綁架及物品定義與重複保險限制。AUG24公開表價非實付，保留原檔比對日及版本疑問。

**限制及待確認**

- BRAVO 二維碼實測指向暫停服務通告，30/60歲採用AUG24個人表價，未計徵費及折扣。全文一致不代表原檔位元組或所有新單適用；同因行李損失與強制隔離等須核對附表、除外與批註。

**文件及來源**

| 類型／認可編號 | 官方文件／來源 | 版本及生效日期 | 查閱／來源狀態 | 涉及欄位及頁數 |
| --- | --- | --- | --- | --- |
| 條款<br>— | [官方文件](https://www.generali.com.hk/file-library/2397afd2-6099-45e9-b657-59e9889a1ad1/.pdf)<br>[來源頁](https://www.generali.com.hk/ZH_HK/travel-and-study-aboard/bravo-travel-protector) | 文件版本：BTJ/202505<br>文件生效：未列明<br>香港忠意旅遊保，英文1–15、中文16–31。官網31頁全文與既有鏡像相符（NFKC、去空白與軟連字、恢復五處連字號後116,864字符；正規化文字 SHA-256 920bc6380847d55098cb6cf357887b8b07615d4b7b642de9f07ce95132a7f093）。檔案雜湊屬既有鏡像；非當日再下載原檔。核查4d與5a同因扣減、6g及一般檢疫除外、11頁懷孕意外例外。 | 查閱：2026-12-24<br>核對時與官網相符 | 欄位：citations[105]、citations[106]、citations[107]、citations[108] 等 136 項，詳見 JSON<br>頁：5、6、8、11 等 18 項，詳見 JSON |
| 小冊子<br>— | [官方文件](https://cms.generali.com.hk/file-library/b144044a-864d-4189-a217-59bb17ead69b/BravoTravelProtector_brochure_0824_Eng_final.pdf)<br>[來源頁](https://www.generali.com.hk/ZH_HK/travel-and-study-aboard/bravo-travel-protector) | 文件版本：AH/BTJ/EN/AUG24<br>文件生效：未列明<br>香港正式CMS，p1三等級自尊貴至標準、各三欄，全年中欄不適用。單次1–30日及郵輪附加、額外天數和全年個人與家庭另核。p2限額，郵輪限單次尊貴另購。冊碼非費率生效日。 | 查閱：2026-12-24<br>核對時與官網相符 | 欄位：citations[0]、citations[100]、citations[101]、citations[102] 等 107 項，詳見 JSON<br>頁：1、2 |
| 小冊子<br>— | [外部來源](https://www.generali.com.hk/file-library/ef32648f-e3c9-4aff-9f2e-a00f7bd0a515/BravoTravelProtector_brochure_0824_Chi_final.pdf) | 文件版本：AH/BTJ/CH/AUG24<br>文件生效：未列明<br>繁中官網單張對照英文版；不混用其他渠道或測試站舊價。 | 查閱：2026-12-24<br>外部來源 | 欄位：source_urls[1]<br>頁：— |
| 即時試算<br>— | [外部來源](https://bravo.generali.com.hk/gtravel1) | 文件版本：單張 Buy Now 二維碼<br>文件生效：未列明<br>實際追蹤至 BRAVO 暫停服務通告，非永久停售證據。未提交投保資料。 | 查閱：2026-12-24<br>外部來源 | 欄位：source_urls[2]<br>頁：— |
| 網頁<br>— | [外部來源](https://www.generali.com.hk/EN_US/campaign/bravo-notice) | 文件版本：BRAVO 維護通告<br>文件生效：未列明<br>旅遊及人身意外投保入口核對時導往維護通知，網上報價暫停。單張列個人參考表價，非即時優惠成交價。 | 查閱：2026-12-24<br>外部來源 | 欄位：citations[104]、premium_notes、source_urls[3]<br>頁：— |
| 網頁<br>— | [外部來源](https://www.generali.com.hk/ZH_HK/travel-and-study-aboard/bravo-travel-protector) | 文件版本：Bravo Travel Protector<br>文件生效：未列明<br>香港一般保險，非忠意人壽。重查產品入口是否有更新條款、批註或費表。 | 查閱：未列明<br>外部來源 | 欄位：official_buy_url、source_urls[0]<br>頁：— |

完整欄位、本機路徑及 SHA-256 請查看[本公司 JSON](generali.json) · [返回一覽](#一眼查版本)
