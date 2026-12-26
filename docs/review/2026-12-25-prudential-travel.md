# 保誠精選「旅遊樂」｜2026-12-25 香港

只涵蓋保誠財險有限公司 PRUChoice Travel 的亞洲及指定島嶼單次、全球單次和全年。勿套用「閃遊樂」、郵輪或留學產品。比對用的 PDF、內容指紋和再查入口見 [維護記錄](../maintenance/policy-metadata/129-prudential.json)。

## 哪一版

- [香港產品頁](https://www.prudential.com.hk/tc/products/travel-and-leisure/pruchoice-travel-insurance-series/) 中英文連結的 [小冊子](https://www.prudential.com.hk/content/dam/prudential-phkl/pdf/tc/brochure/pruchoice-travel-product-brochure.pdf) 同檔；明列 2026-08-01 起適用。不可把網頁提及的 2025-06-26 新申請日期當作所有文件的修訂日。
- [保誠公開樣本 GI3/PO0004E/P01 08/26](https://www.prudential.com.hk/eselling/pru/tpc/PRUchoice_Travel_Policy_0826.pdf) 是本次找到的較新樣本（官網可直接讀取，產品頁則提示索取）。不用舊 06/25 的實體醫療卡補領安排；第 13 節核對 MedPass。未見可一概套用到舊單的生效日，應查所發保險憑證、附表及批單。
- [索償表](https://www.prudential.com.hk/content/dam/prudential-phkl/pdf/tc/form/general-insurance-claim/pruchoice-travel-claim-form.pdf#page=5) 08/26 第 5 頁與合約第 9、17 頁核對 31 日通知和交表期限；財物損失另有更早報告時限。
- 08/26 小冊子第 7 頁 QR 仍指向 [完整費表 GI3/SR00269B/P01 06/25](https://www.prudential.com.hk/scws/pages/download/others/202506-PRUChoice-Travel-Premium-Table.pdf)。按兩地區 × 四組合 ×（32 天數 + 額外週）及全年兩組合逐格核過；小冊子所列 98 格全相符。每次更新要重讀 QR、比對原列與頁碼。30/60 歲不分價，非保證實付價。香港以外無法完成網上報價，未以推算徵費或折扣代替實測。

## 特別容易出錯

| 位置（實體 PDF 頁） | 今次採用的口徑 |
|---|---|
| 1、10 | 醫療 HK$120 萬，受傷或患病時已屆 71 歲降至 HK$60 萬，並非用投保人年齡。 |
| 2、10 與小冊子 | 主約人身意外合共 HK$120 萬，簡介總項列 HK$124 萬；身故不展示為一筆 124 萬，兩項附帶費用能否疊加待承保人書面確認。 |
| 3、4、6 對照 11–14、17 | 依英文優先。損失時不超過兩年並符合重置條件；指定惡劣天氣取消至少一半行程受影響；改程逾 8 小時、旅程延誤逾 5 小時、行李延誤至少 8 小時；租車 9 座起除外而非 10 座起。 |
| 19–21 | 新冠批單取代一般不保 XIV；取消限出發前 7 天內確診等，另有出證後 3 天內確診除外，不能單靠 FAQ 推報。 |

[MoneyHero](https://www.moneyhero.com.hk/zh/travel-insurance/provider/prudential?jid=Ja5f4dc04abe1a821) 和 [MoneySmart](https://www.moneysmart.hk/en/travel-insurance/prudential-choice-travel-single?adults=1&countries=CN&duration=3) 可核對醫療、行李、取消上限，不是條款。亞洲 5 天表列 HK$235，HK$235.24 的差額不足以證明徵費已包含；HK$379 則等於全球 4 天表價，不可按不一致的查詢參數當年費。沒有把過期推廣當現價。

回歸：[tests/pruchoice-travel.test.mjs](../../tests/pruchoice-travel.test.mjs) 將日數、家庭、地區及英文優先條件分開測。另在 390 和 1366 px 開產品、比較及三級別，逐個日數切換和核對連結；抽取實際點擊的高亮中心與原頁橫列和欄座標核對。實付、個別舊單及未知批單不屬此結果。
