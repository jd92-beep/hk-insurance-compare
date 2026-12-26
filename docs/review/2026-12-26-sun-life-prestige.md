# 永明港卓越醫療保｜高端醫療與自願醫保兩個入口

香港 2026-12-26。產品 high-end-sun-life-prestige 與 [永明自願醫保](2026-12-26-sun-life-vhis.md) 的 F00063 是同一份靈活計劃。更新時先核 [政府認可名單](https://www.vhis.gov.hk/tc/consumer_corner/flexi-plan.html) 與 [永明單項頁](https://www.sunlife.com.hk/zh-hant/insurance/health/voluntary-health-insurance-scheme/wehealth-prestige/)，再同時更新兩處，不能把兩者的保障相加。認可資料與現費表生效日 2026-04-01，不等於首發日期 2022-01-21，也不等於所有舊單的續保日。逐檔版本、來源及指紋共用 [144-sun-life.json](../maintenance/policy-metadata/144-sun-life.json)。

| 完整認可編號及政府費表 | 每年自付費 | 30歲年費 | 60歲年費 |
|---|---:|---:|---:|
| [F00063-01-000-01](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00063/F00063-01-000-01-StandardPremium-Bilingual.pdf) | 0 | 13,577 | 40,932 |
| [F00063-02-000-01](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00063/F00063-02-000-01-StandardPremium-Bilingual.pdf) | 20,000 | 6,170 | 20,341 |
| [F00063-03-000-01](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00063/F00063-03-000-01-StandardPremium-Bilingual.pdf) | 50,000 | 4,336 | 14,508 |
| [F00063-04-000-01](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00063/F00063-04-000-01-StandardPremium-Bilingual.pdf) | 80,000 | 3,548 | 12,189 |

港元，按已屆年齡，非個人核保價；不含徵費、附加保費及折扣。用單項頁再試兩個年齡，8項與[產品冊 9010265/04-2026 實體 p.23](https://www.sunlife.com.hk/content/dam/sunlife/regional/hong-kong/documents/WeHealth_Prestige_TC.pdf#page=23)一致。半年及月繳見 p.24–25，不用年費除算。四級共 1,452 個年、半年、月金額與系列覆核時所用的相同版本核對。季度回贈看[通則及第51–54條](https://www.sunlife.com.hk/content/dam/sunlife/regional/hong-kong/documents/ClientOffer_TC.pdf#page=20)，不能將回贈當即時五折。[VHISGuide 四款](https://vhisguide.com/en/plan/sun-life-hong-kong-limited-f00063-%E6%B0%B8%E6%98%8E%E6%B8%AF%E5%8D%93%E8%B6%8A%E9%86%AB%E7%99%82%E4%BF%9D)的30歲價一致，屬分銷平台；[10Life](https://www.10life.com/zh-HK/products/medical/SUN-WeHealthPrestige-SEMIPRIVATE-ASIA-80000d-HKD-Male-NS)特定索償情景不可代替條款。MoneyHero／MoneySmart 未取得相同版本的完整比較。

- [政府第4級原文 p.45](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00063/F00063-04-000-01-PlanDoc-c.pdf#page=45) 與 [公司同級樣本 p.46](https://www.sunlife.com.hk/content/dam/sunlife/regional/hong-kong/documents/WeHealth%20Prestige%20-%20Plan%204%20Chi.pdf#page=46) 版面不同，勿通用頁碼。每年1,000萬、終身4,000萬須看保障表所列合計項目；亞洲包括澳紐，半私家房，區外非急症、升房、內地指定醫院／預先批准及合資格開支均有限制。醫院定義補充 2023-02-10、稅項補充 2022-02-17 分開核。未知已有病症按首個保單年度起算，指定嚴重疾病的自付費豁免不等於增加保額。
- 兩個入口共用證據而非共用陣列序號。四級重讀政府中英文條款、費表及輔件，對照實際檔案指紋。高端頁由5項增至47項保障、另20項條件及14項不保；逐個檢查124個定位。共用保障留在清單；按級別顯示限額、保費及各自的文件連結。原本按價錢排序會顯示第4級價格搭上第1級保障來源，現由完整認可編號與文件網址綁定兩個抽屜。
- 回歸：`node --experimental-strip-types --test tests/sun-life-vhis.test.mjs tests/vhis-levels.test.mjs tests/vhis-price-examples.test.mjs`。換版還要驗政府 4 × 121 年齡、年繳／月繳定位、名單與高端入口、手機及桌面按價排序、四級表格及抽屜，不得只改一張卡。
