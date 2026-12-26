# 保誠香港｜「守護家人」定期人壽保（life-prudential）

2026-12-26 香港核對。[官網](https://www.prudential.com.hk/tc/products/life/life-protection/pruterm-family-protector/)列出兩個市場；採用香港 [繁中](https://www.prudential.com.hk/content/dam/prudential-phkl/pdf/tc/brochure/pruterm-family-protector-product-brochure.pdf)／[英文](https://www.prudential.com.hk/content/dam/prudential-phkl/pdf/en/brochure/pruterm-family-protector-product-brochure.pdf) 06/25 印次，[指紋及來源](../maintenance/policy-metadata/133-prudential.json)。日期較新的[澳門版](https://www.prudential.com.hk/content/dam/prudential-phkl/pdf/tc/macau/brochure/pruterm-family-protector-product-brochure.pdf)（03/26）不含相同的附加投保、幼兒扣減等安排，不用來覆蓋香港版。完整保單樣本須另向保誠索取。

- 第5及7頁：末期疾病是基本計劃的預支，不是另加一次身故全賠。發單特別條款、保障期最後12個月確診、復效日期及90日例外要同時查。幼兒扣減須結合第6頁附加保障投保年齡。自殺限制另見第10頁，不能由此推斷一年後必賠。
- 第6–7頁：按下次生日年齡分開1／5年及10／20年續保的投保年齡。增保須看180日、60歲生日後周年日、按揭及原保額限制；其新增的附加保障無計劃轉換權。
- 第8頁示例：5年續保，下次生日30歲男性非吸煙，保額500萬港元；折前5,100元、折後4,100元，未標繳費頻率。20%是「折扣因素」，如直接乘5,100會得1,020元，與印列折扣1,000元不符。折扣基數未交代，不代算、也不當成年繳保費或即時報價。現時[登記頁](https://www.prudential.com.hk/tc/general/contact-us/make-appointment/?prom_cd=pd-life-plt-pop)要聯絡資料及驗證，不提供匿名30／60歲報價。未見舊目錄所稱的首年保費回贈有本產品現行條款支持，已移除。
- [10Life 五年續保頁](https://www.10life.com/zh-HK/products/term-life/PRU-PRUTermFamilyProtector-5P5-Standard-NA-HKD-F45-1M)可讀版本泛列18–74歲，未註明歲數口徑，並非所有續保期的年齡上限。首5年每年1,140元及其後5年每年1,460元平均1,300元，頁首卻列2,435元。或涉情景、動態資料或快照差別，不能確定哪個是現價。[一年續保](https://www.10life.com/en/products/term-life/PRU-PRUTermFamilyProtector-1P1-Standard-NA-HKD-M25-1M)和[十年續保](https://www.10life.com/en/products/term-life/PRU-PRUTermFamilyProtector-10P10-Standard-NA-HKD-M45-1M)頁的平均數亦有類似問題。MoneyHero／MoneySmart 未找到足以判定的同版報價。
- 更新時重新核對港版地區、編碼、續保年齡、索償扣減及折扣基數。測試 `tests/prudential-pruterm.test.mjs` 確保示例不跨續保期，附加保障條件及來源不混用。
