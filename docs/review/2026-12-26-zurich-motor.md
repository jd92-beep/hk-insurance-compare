# 157 · 蘇黎世私家汽車保險計劃｜2026-12-26 香港

鍵：`motor-zurich`。依[中介渠道官網](https://www.zurich.com.hk/zh-hk/products/motor/private-motor-car-insurance-plan)及附表，僅比較第三者責任與綜合兩級。舊「車護保」名留作辨識，不假設舊單已改約。[版本及完整 SHA-256](../maintenance/policy-metadata/157-zurich-motor.json)；版本碼並非保單生效日。

| 官網所連文件 | 版本及本次對照 | 下次優先查 |
|---|---|---|
| [雙語保單](https://info.zurich.com.hk/policy/ZPP-002-07-2022.pdf) | ZPP-002-07-2022，14 頁，原檔與鏡像一致 | 第 3、8、13、15、16、18、20 項及附表／批單 |
| [中文冊](https://edge.sitecorecloud.io/zurichinsurf8c0-zwpshared-prod-d824/media/project/zurich-headless/hongkong/docs/individuals/motor-insurance/private-motor-car-insurance/nev_fs_zh.pdf) | ZPP-003-06-2024C，3 頁，原檔與鏡像一致 | 第 1–2 頁五個財損額、全保勾號與三保轉介 |
| [港車北上綜合保障](https://edge.sitecorecloud.io/zurichinsurf8c0-zwpshared-prod-d824/media/project/zurich-headless/hongkong/docs/individuals/motor-insurance/motorplus-insurance-plan/g22112-gba-motor-product_fs_ch.pdf) | ZPP-003-03-2025C-02 | 獨立計劃，第 2 頁每單位、投保條件、幣別 |
| [港車北上表](https://edge.sitecorecloud.io/zurichinsurf8c0-zwpshared-prod-d824/media/project/zurich-headless/hongkong/docs/individuals/motor-insurance/motorplus-insurance-plan/gba-motor-premium-table.pdf) | PGB-BRO-FBS-11-2023C | 只引家庭自用交強險等效年費，未計徵費；不是整套北上或香港主險售價 |

網上[「自在駕駛」](https://www.zurich.com.hk/zh-hk/products/motor/breezy-motor-private-motor-car-insurance-plan)另用 [ZPP-DIR-002-05-2026](https://info.zurich.com.hk/policy/ZPP-DIR-002-05-2026.pdf)，不可因年份較新替換中介合約。電動車專屬產品亦另列。第 20(k) 充電器第三者責任並非保電池本身。網約車延伸需中介辦理；本約第 4 項不自動包收費載客。

## 核對結果與差異

- 第 8(d)(ii)、13(c)(i)：中文第 9–10 頁講保險公司「負責」的首筆款額；英文第 2–3 頁就其**不負責**的適用部分明定累加。查閱兩種原頁，第 7、14 頁指定英文優先。車損盜竊及獨立火災等另按第 8 條處理。
- [Kwiksure 中文](https://www.kwiksure.com/zh/blog/zurich-car-insurance/)兩表分別列醫療 HK$4,000 及 5,000；[MoneyHero](https://www.moneyhero.com.hk/zh/car-insurance/blog/zurich-%E8%98%87%E9%BB%8E%E4%B8%96-%E6%B1%BD%E8%BB%8A%E4%BF%9D%E9%9A%AA-%E8%BB%8A%E8%AD%B7%E4%BF%9D)列 5,000。按第 15 項與第 20(e) 項合讀，全保受保人或受保司機的限額增至 5,000；不能套用至每名乘客。第 20(d) 列身故、指定截肢或失明，受保人及／或記名司機共 10 萬。車窗只有指定前擋風玻璃事故及指定維修可豁免，租車上限 4,000 並非玻璃額。
- 第 20(i)：逾 48 小時仍不能安全駕駛或失竊 48 小時內未尋回；租車自付 20%，或不租用而憑單報銷的士最高 2,000。三保只轉介急修、拖車及代用車，自付費用。全保追討自負額有定罪及已獲賠等條件。無有效原文支持原「24 小時調查」承諾。
- 第 16、20(a) 項的組別百分比不是保證折扣。第 18 項短期費率下最低年保費不是個人報價。舊[推廣單張](https://info.zurich.com.hk/general/agentdownload/news/201609_Motorplus_Insurance_Plan.pdf)影像有升級每日低至 0.42／0.56 港元，現行表未列；舊廣東附加費 2,500／10% 亦不等於現行北上安排。每單位自損津貼每事故 1,000、每期兩次，非全損全額賠付；全年等效先認另有先決投保要求。
- 實際點「讓蘇黎世聯絡您」未取得匿名試算表格，頁面見系統維修提示；銷售途徑只列中介或官網查詢。比較平台的車款、年齡、語言及價格快照不同，不採作 30 或 60 歲定價。

[回歸測試](../../tests/zurich-motor.test.mjs)覆蓋渠道、級別、自負額及附加項目；如頁腳或雜湊改變，要逐節重綁四份文件，分清兩種語言及保單級別。
