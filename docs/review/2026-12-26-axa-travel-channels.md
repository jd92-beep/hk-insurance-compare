# AXA 旅遊｜同名產品分渠道維護

2026-12-26（香港）查核。網站 ID `travel-axa`。頁碼均指 PDF 實際頁，不是頁腳印刷頁。以下是當日官方連結所指的香港合約；文件編號或 PDF metadata 並不代表個別保單的生效日。

| 入口與保單 | 文件編號 | 本站 PDF | SHA-256 |
|---|---|---|---|
| [直銷](https://www.axa.com.hk/zh/travel-insurance-protection) → [下載保單](https://www.axa.com.hk/en/pdf?smart-travel-plus-policy-wording-direct-202403) | STV0324D_V1 (N-H901) | [82頁](../../public/docs/brochures/axa-smarttraveller-plus-direct-n-h901-stv0324d-v1.pdf) | `7b033be541280d4e4ad752a00848f86c65d5cd0b325751378258967b14ef8890` |
| [香港寬頻](https://www.hkbn.net/personal/travelinsurance/tc) → [保單內文](https://www.axa.com.hk/hkbn-smarttraveller-plus-policy-wording) | STV1124_V1 (W-H936) | [62頁](../../public/docs/brochures/axa-hkbn-smarttraveller-plus-w-h936-stv1124-v1.pdf) | `35366c2d5216f3707c9a5df635d02618e6909d6a688f3bfdadc51e8eed6f54f3` |

香港寬頻[英文小冊子](https://www.axa.com.hk/hkbn-smarttraveller-plus-product-brochure-en)與本站原有冊子相同；[中文小冊子](https://www.axa.com.hk/hkbn-smarttraveller-plus-product-brochure-zh)供對照。舊 CDN 有失效連結，請回到渠道產品頁跟「保單內文」，不要改用直銷、代理或他區版本。正式保單中文歧義分別依 N-H901 第81頁、W-H936 第61頁的英文優先說明。

| 核對項 | 直銷：至尊／至悠／至樂 | 香港寬頻：計劃1／2 |
|---|---|---|
| 回港覆診上限 | 相關醫療上限10%；另有境外感染、返港後7日內確診的傳染病例外。第49、53–54頁 | 2%，須在海外接受醫療諮詢。第39、43頁 |
| 入院保證金 | 第48、53頁 HK$40,000 | 第38、42頁 HK$40,000 |
| 第四節行李自負額 | 20%，第50、60頁 | 25%，第39、46頁 |
| 旅程受阻 | 表第11、51頁；正文第24–25、64–65頁 | 表第10、40頁；正文第20–21、50–51頁 |
| 取消與提早結束 | 第51、66–68頁，分章節看出發前及旅程期間發出的警示 | 第41、52–54頁；不要從別的渠道搬用金額 |
| 兒童同團、成人保費及 A2 | 第4、8、44、48–49、52、60、71頁；A2只適用至尊及至悠 | 第4、8、34、38–39、41、46、56頁；第35–36頁香港居民限制 |
| 內地按金保證卡 | 第70頁 | 第55頁 |

- 第八節(a)的現金津貼按至少6小時、每滿6小時計。(b)及(c)的保障表用「6小時或以上」，兩份中英文正文的延誤條件都用「超過6小時」。不可保證剛滿6小時即獲賠。(b)另列行程全部或部分取消；(c)須登記後延誤致取消、每程一次；(d)及(e)另看證明和補償，不套用同一門檻。直銷郵輪 B(1)也要核對表與內文（第12、31–32、52、71–72頁）。
- 第五節行李延誤中文內文有混合措辭。依直銷第22頁及香港寬頻第18頁英文，抵達海外目的地後至少6小時，另須符合原因及證明要求。
- A2 與非同團兒童須付成人保費的條文不是同一件事。一般條文、成人費率欄和可選保障適用範圍並非完全一致，不把升級結果一概套入所有兒童，須核對證書及批單。
- [MoneyHero 的文章](https://www.moneyhero.com.hk/zh/travel-insurance/blog/%E5%AE%89%E7%9B%9B-axa-%E6%97%85%E9%81%8A%E4%BF%9D%E9%9A%AA)曾將入院保證金列作 HK$4,000，與兩份所查合約的 HK$40,000 不符。沒有證據證明差異來自另一版保單。另購的 A1 按金卡不代表免付醫療費。
- 直銷 7 日試算保留 2026-12-20 實際預覽日期，未問年齡，並非兩個年齡的獨立核價。香港寬頻頁列單次、全年及報價入口，但本次即時報價未能完成；不沿用直銷價，不把促銷折扣當費表。

**更新入口**：[公司紀錄](../maintenance/policies/axa.md)及[逐欄 JSON](../maintenance/policies/axa.json) → `public/data/insurance-data.json` → `travel-axa`。保留「直銷｜」或「香港寬頻渠道｜」及每級獨立列名；比較表按經覆核的原始列讀出金額及完整條件，不另存第二套金額。換檔須同步查 `src/lib/travel-benefit-rows.ts`、`src/lib/travel-plan-rows.ts`、報價入口及 `tests/compare-annotations.test.mjs`，再重做原文頁碼與高亮測試。
