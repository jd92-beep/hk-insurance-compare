# 永明香港自願醫保｜2026-12-26（香港）

先對[政府標準計劃](https://www.vhis.gov.hk/tc/consumer_corner/standard-plan.html)、[靈活計劃](https://www.vhis.gov.hk/tc/consumer_corner/flexi-plan.html)、[永明總覽](https://www.sunlife.com.hk/zh-hant/insurance/health/voluntary-health-insurance-scheme/)與下列個別頁，再按完整認可編號、適用條款及保單批註揀文件。主記錄 `medical-sun-life`，文件版本及指紋見 [144-sun-life](../maintenance/policy-metadata/144-sun-life.json) 及認可計劃索引。日期是**標準保費表生效日**，不是每一項合約條文的修訂日。

|計劃及適用的政府編號|費表及永明小冊子|重查重點|
|---|---|---|
|[港健康](https://www.sunlife.com.hk/zh-hant/insurance/health/voluntary-health-insurance-scheme/wehealth/) S00018-01-000-02|2026-04-01 · 9010249/04-2026|政府條款 p.30 合計(a)至(l) HK$420,000。其他現金項目另計。未知已有病症首年不保，其後25%、50%、第4年起按限額全賠。|
|[港稱心](https://www.sunlife.com.hk/zh-hant/insurance/health/voluntary-health-insurance-scheme/wehealth-plus/) F00026-01-000-03 及 -001-03|2026-10-01 · 9010250/10-2026|**總覽仍列 -02**；政府、單項頁及新冊均為 -03。[計劃二 p.38](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00026/F00026-01-001-03-PlanDoc-c.pdf#page=38) 的額外醫療30萬計入年度80萬，須扣20%共同保險及適用升房折算。計劃一年度50萬。無索償折扣不預扣。|
|[港卓越](https://www.sunlife.com.hk/zh-hant/insurance/health/voluntary-health-insurance-scheme/wehealth-prestige/) F00063-01 至 -04，均 -000-01|2026-04-01 · 9010265/04-2026|p.45 亞洲（包括澳、紐），半私家，受限項目年度1,000萬／終身4,000萬。特定重疾可免該次自付餘額，零自付不適用，不等於重設年度餘額。|
|[港無憂](https://www.sunlife.com.hk/zh-hant/insurance/health/voluntary-health-insurance-scheme/wehealth-preferred/) F00066-01 至 -04，均 -000-01|2026-04-01 · 9010266/04-2026|p.40 大中華、普通房，受限項目年度500萬／終身2,000萬。勿套用港卓越的重疾自付費豁免。|

- 「永明滿心」不是這四款認可計劃的一級。四款均按實際年齡15日至80歲新投保。港健康、港稱心續保至100歲，另兩款終身續保；不保證費率不變。
- [港無憂獨立稅項補充](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00066/F00066-VATGST-c.pdf) 列2022-02-17；[政府保單 p.39](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00066/F00066-01-000-01-PlanDoc-c.pdf#page=39) 及公司內附文字為保單生效日。退還稅款不賠，不代舊單判定起算日。四款另核2023-02-10醫院定義；公司及政府中英文版面、附錄位置、樣本保單資料頁、頁碼不同，不能套用頁數或宣稱檔案相同。港卓越及港無憂公司本後附標準表。
- [10Life 港健康](https://www.10life.com/zh-HK/products/medical/SUN-WeHealth-WARD-NIL-0d-HKD-Male-NS)、[稱心一](https://www.10life.com/en/products/medical/SUN-WeHealthPlusScheme1-WARD-GLOBAL-0d-HKD-Female-NS)／[二](https://www.10life.com/zh-HK/products/medical/SUN-WeHealthPlusScheme2-WARD-GLOBAL-0d-HKD-Female-NS)、[卓越](https://www.10life.com/zh-HK/products/medical/SUN-WeHealthPrestige-SEMIPRIVATE-ASIA-0d-HKD-Male-NS)、[無憂](https://www.10life.com/zh-HK/products/medical/SUN-WeHealthPreferred-WARD-GREATERCHINA-0d-HKD-Male-NS) 的主要限額可對照。指定地域外急症和非急症不同；內地指定醫院、事前批准、升房及已賠金額亦影響賠償。[8萬自付示例](https://www.10life.com/zh-HK/products/medical/SUN-WeHealthPrestige-SEMIPRIVATE-ASIA-80000d-HKD-Male-NS) 未知其他抵扣或豁免，不能由模擬百分比斷言首次入院全賠。MoneyHero／MoneySmart 未取得同版本同參數的全部報價。
- [季度回贈](https://www.sunlife.com.hk/content/dam/sunlife/regional/hong-kong/documents/ClientOffer_TC.pdf#page=20)：先看第15頁一般規則，再看第20–21頁51–54條，三款靈活計劃特定發單限期2027-02-28優先於通則；不是現在扣減年費或只憑報價便可享用。

## 重跑與防錯

政府11份費表與永明四冊中、英版的年、半年、月各1,568個金額均相符；港健康另以截至2026-11-30政府男女一覽 AO 欄各100格核對。永明單項頁「我要報價」輸入30、60歲（港健康、港稱心再分性別），12次試算共28個年費相符，未交聯絡或投保資料。標準價未計徵費、個別核保及優惠。

執行 `node --experimental-strip-types --test tests/sun-life-vhis.test.mjs` 及 `node --experimental-strip-types scripts/verify_vhis_highlights.mjs S00018 F00026 F00063 F00066`。費表年繳 p.1、月繳 p.3，不由年繳推算。分男女表左側 PDF 物件順序為男、年齡、女；單一費率表每行有兩至三組，51歲及102歲轉欄，120+只供續保。實際雙寬度逐齡核對2,536行／3,136個年費，另有357次名單抽點、395個產品原文連結逐一驗證。這是費表、證據及介面測試，不是個人承保或理賠承諾。
