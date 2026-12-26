# 三井住友香港｜iTravel Go 旅遊保險

香港時間 2026-12-25，在庫編號 `travel-msig`。對照入口、版本、發現及重查步驟如下。指紋及更新索引見 [政策資料](../maintenance/policy-metadata/120-msig.json)。下文均為實體 PDF 頁碼；未取得個別簽發的承保表或批註。

|範圍|本次官網連結與版本|下次先查|
|---|---|---|
|[單次](https://www.msig.com.hk/zh-hant/personal-insurance/itravel-go-single-trip)|[英文直銷入口](https://insure.msig.hk/Direct/en/GetLatestPDF?code=IST-S5) → [ISTCG07](https://insure.msig.hk/direct/upload/pdf/ISTCG07_20260922174832.PDF)，附 APNTWAS14；[H1044](https://www.msig.com.hk/sites/msig_hk/files/H1044_iTravel_Go_%28Single%29_20260917.pdf) 印 GL/09-26|中英文保單表 254 個限額數字對照，計劃 A／B／C；投保至 85 歲，主要分界 70 歲，最長 182 天。單次自選不可套到全年。|
|[全年](https://www.msig.com.hk/zh-hant/personal-insurance/itravel-go-annual)|[英文直銷入口](https://insure.msig.hk/Direct/en/GetLatestPDF?code=IAT-Q1) → [IATCG06](https://insure.msig.hk/direct/upload/pdf/IATCG06.PDF)，附 APNTWAS14；[H1045](https://www.msig.com.hk/sites/msig_hk/files/H1045_iTravel_Go_%28Annual%29_23.4.2026_7.pdf) 印 GL/10-25|中英文保單表 237 個限額數字對照；投保至 75 歲，主要分界 65 歲，每程限 90 天，不是超長旅程首 90 天受保。全年另有騎劫、商業文件或貨辦。|

1. 每次先從直銷入口重新下載。單次英文第 1 頁內文另見 360、全年第 1 頁另見 Go Plus，封面、直銷連結及中文則為 Go；切勿合併同名或類似產品。以簽發文件、承保表及批註確認適用版本。網址日期及冊子印碼不等同承保生效日。
2. 保費：H1044 第 10 頁 30 個日數及續日、12 欄，共 372 個數值與中英文官網表相符。7 日亞洲個人 HK$411／308／237。H1045 第 10 頁（原先索引的另一排序版本在第 19 頁），全年全球個人 HK$2,426／2,092／1,151，全球家庭 HK$6,065／5,231／2,877。表內沒有 30／60 歲分欄，並非結帳報價。另加徵費，未計自選、推廣。[單次 12 月優惠](https://insure.msig.hk/Direct/en/promotion/tc_20261201) 與 [全年 12 月 11–31 日 A／B 首年優惠](https://insure.msig.hk/direct/zh/promotion/atgiftselection202612) 不混算，不把首年折扣或贈品延伸至續保或計劃 C。
3. 單次：C 錯過轉乘 H1044 第 7 頁每 5 小時 300，保單第 5／29 頁及網頁為 250；用 250。自選運動器材延誤英文第 6／16 頁為 6 小時，中文表另印 12；英文優先，保留差異。覆診是回港後 90 天內延續境外治療。既有狀況下運返遺體／骨灰 A、B 上限 30,000，非一般概述的 50,000。
4. 全年：中文網頁醫療 B 的數字少一個零，英文保單第 3 頁為 100 萬（逾 65 歲 50 萬）。第 3 頁覆診組包括剛 65 歲，中文第 26 頁分組未清楚表達。綁架中文表第 28 頁每 5 小時，英文表及條文第 5、15 頁和中文第 39 頁均為連續 6 小時。全年保單第 3 頁按每程，冊第 6–9、15–18 頁按每年；第 30、32 頁另有給付終止、家庭未成年總限額，不能保證每程重置。黃警繞道費第 11／34 頁英中措辭不同，不保證可賠。
5. 兩版：業餘危險運動年齡分界保單包含 70／65 歲，冊子醫療註 8 寫未滿；請核對適用合約。B 紅警表列 12,250，非自行乘算的 12,500。第 3.6、3.7 節涉及保險期開始前及付款時序，尤其全年生效後新訂行程，不承諾每次出發前都可按此取消。

## 非承保依據的交叉檢查

- [MoneyHero](https://www.moneyhero.com.hk/zh/travel-insurance/provider/msig) 的單次 A、B 核心限額大致一致，但 B 摘要提及任何原因取消；兩份保單此項均僅 A，最高 25,000 或合資格損失 50% 取低，並有投保時限與其他條件。
- [經濟一週](https://www.edigest.hk/%E7%90%86%E8%B2%A1/%E4%B8%89%E4%BA%95%E4%BD%8F%E5%8F%8B%E6%97%85%E9%81%8A%E4%BF%9D%E9%9A%AA%E5%A5%BD%E5%94%94%E5%A5%BD-2029648/) 手機保障與現行保單 A／B／C 的 3,000／1,000／不適用不符，全年價兩欄亦不能當作亞洲、全球。另查 [10Life 全年 A](https://www.10life.com/en/products/travel/MSIG-MSIG-iTravel-Go-Annual-A-WW-Adult)，通路折扣不替代原價或合約。

更新測試：`tests/compare-annotations.test.mjs` 對照兩份費表、適用條件、分級金額及錯源拒收；再執行 PDF 文字及瀏覽器標示檢查。價目驗證不是核保承諾。

## 2026-12-26 第二輪：每程與全年分開

本次重取 ISTCG07、IATCG06、兩份產品冊及支援服務附頁，與上一輪保存的檔案指紋相同。保障由 76 行補至 88 行，新增的 12 行是兩種期間各自的子女送返、出院後酒店療養、醫院傳譯、至親身故返國、緊急電話費及旅遊資訊／行政轉介。服務不等於無條件現金賠償；表內保留觸發條件及相應原文。

[分銷頁](https://insure.msig.hk/Channels/zh/travel-insurance?company=mhgl&tab=tab3)與保單對覆診起算的措辭不同。兩種期間均以回港後 **90 天內** 延續境外治療為準，不是等 90 天後才開始。單次、全年適用年齡和分項限制分開。未以推廣折扣自行重算前次取得的即時報價；先前的試算日期和輸入條件保留。

另見 `tests/terms-and-sources26-msig.test.mjs` 逐項核對級別、時限、原文及舊版差異。
