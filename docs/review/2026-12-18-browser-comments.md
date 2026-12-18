# 保險明選｜2026-12-18 標註覆核

本機版本 v1.9.0 / 20261218.01。今次係介面同指定資料修正，唔係全站保單重新簽證。原始資料快照日保留為 2026-09-02，各文件版本同其後核對日期分開記錄。未推送、合併或部署。

## 27 項標註點樣驗收

| 標註 | 路徑 | 改動及核對 |
|---|---|---|
| 1 | /#example | 富衛、藍十字、恒生三張不同保障表。按年齡分段，每級一行，金額靠右。回港覆診同海外醫療分開，避免以覆診分項代替整體保障。 |
| 2、9 | /insurers、/category/home | 40 間公司各自一組識別色；公司卡、產品卡、報價卡、表格沿用，公司名中英別名一致。上沿加色，下面淡出。同色系用深淺區別，係介面配色，唔當官方商標標準。 |
| 3–8、24 | /vhis | 預設摺起標準、靈活兩個表格；33 項標準直接列明，70 項靈活先按公司分組，展開查產品與級別。認可編號按數字、公司按英文名、年費按指定年齡排序，第三次按還原。標準可選男女；靈活範圍取下限，港元、美元分開，月繳或缺資料排尾。來源集中頁底。官方表在右側開啟。 |
| 10–12 | /category/home | 移除副題，保留「情景快捷」。先租客、自住業主、毛孩／家傭，再出租業主、漏水／爆水管。卡面顯示名次、分數、首選／次選及主要差距；展開逐項睇條款、來源及加購限制。 |
| 13–15 | /product/medical-bolttech | 第 31 頁只標明 (a)–(l) 年度限額同每保單年度金額，唔包括上方「其他限額」。逐段按字位定位，縮放後重算。工具列同開原檔同行，細屏可換行；核對範圍可開合。 |
| 16–19 | /product/medical-bolttech | 左方放大重點一覽，右方細卡保留自願醫保編號；移除重複編號。快照、核實狀態、覆核說明及文件列表移至下方官方來源，保留有實際用途嘅來源連結。 |
| 20、23 | /category/high-end-medical | 安盛 Global Elite 用可查證嘅預先授權安排，冇借用另一版本上限。每張正常產品卡至少一個連來源重點。7 個表頭可來回排序及還原；保費區分需個別報價、有參考例子與待核。文件按獨立鏡像數目，其他項數不等於保障質素。 |
| 21、22、25–27 | /category/travel | 篩選列縮窄；基本條件、保險公司、可搜尋保障項目按組別展開，冇額外一行保障篩選。展開用漸進形狀及高度過渡，支援減少動態、鍵盤、觸控。 |

## 家居評分

比較單位係列明級別及情境，唔係全間公司，更唔係報價或承保推薦。預設由左至右、由上至下按分數排列；改表頭排序唔改評分。各項以固定基準計算，唔會因為縮窄篩選而改變單項得分。金額按上限 ÷ 基準 × 權重，最高為該項滿分；有冇指明某類條款同金額分開。未有完整可比資料唔排名，唔當零。少過兩款可比唔會選出首選，同分並列。附加保障會列明須加購。

| 情境 | 核對項目及權重 | 可計分款數（未另加篩選） |
|---|---|---:|
| 租客 | 財物 40、第三者責任 30、臨時住宿 10、指明租客保障 20 | 5 |
| 自住業主 | 財物 50、第三者責任 35、臨時住宿 15 | 9 |
| 毛孩／家傭 | 指明寵物保障 30、家傭財物 20、家傭僱員補償 50 | 2 |
| 出租業主 | 事故租金損失 40、欠租 15、租客蓄意破壞財物 30、第三者責任 15 | 2 |
| 漏水／爆水管 | 樓齡 10 年、突發受保家居財物損失 HK$10,000，扣自負額後嘅比例；唔推論慢性滲漏或修喉費 | 7 |

[逐項證據與頁碼](../../src/lib/homeRankingEvidence.ts) · [分數計算、缺項與並列規則](../../src/lib/homeRanking.ts) · [藍十字家居至專寶+](https://www.bluecross.com.hk/en/HomeInsurance/homesafe-protection-plus-online/Information) · [滙豐家居保障](https://www.hsbc.com.hk/insurance/products/home/homesurance/) · [安盛直銷版保單](../../public/docs/brochures/home-axa-hk.pdf)。安盛直銷 SHZ0523D V1 第 7–8、11、17–19 頁：A／B 自住、佔用人或租客，C／D 出租業主，受保事故嘅臨時住宿只限 B；不套用其他渠道。

## 原文、賣點及限制

- [富衛旅保保障表](https://www.fwd.com.hk/images/v3/assets/blta9d684affff23c8c/bltade5ad140f8deca1/6a41ec3e84cd7f03b433f905/MyTravel_Insurance_TMT.B.2026.003.pdf)及[藍十字保障表](https://www.bluecross.com.hk/en/Travel-Smart/BenefitSchedule)：年齡及級別限額各自顯示。保特同富衛旅保共用一份保障表，示例只放一次。
- [恒生單次旅程保單](https://www.hangseng.com/content/dam/wpb/hase/rwd/personal/insurance-and-mpf/pdfs/policywording_single_travelsure.pdf)：按安達 04/2026 版本重整 12 項舊保障，唔再混用 QBE 或全年計劃。[滙豐旅保保單](https://www.hsbc.com.hk/content/dam/hsbc/hk/docs/insurance/travel/the-policy.pdf)：修正旅程延誤、取消、租車自負額、深潛及職業活動限制。
- [安盛預先授權](https://www.axa.com.hk/zh/pre-authorisation) · [保特智適簡](https://bolttechinsurance.hk/brochure/VHIS.pdf) · [保泰危疾保障](https://www.bowtie.com.hk/en/insurance/critical-illness)。150 款非歷史且產品身份可辨嘅資料全部有具來源重點，另 2 份歷史資料有原版重點。6 份產品身份待核、4 份歸檔資料無足夠證據，不補作賣點；可透過「包括停售、歷史及身份待核資料」查閱。
- 162 款、11 類、2,091 條保障欄位做過結構核對；本機 [證據核對表](../../public/data/evidence-audit.json) 包括未有引文、缺少來源、未能匹配同外部連結。唔應將頁碼或網址存在視為條款語義、現時售價或銷售狀態已確認。
- [PDF 定位測試](../../scripts/verify_pdf_highlights.mjs) 按實際閱讀器先匹配完整原文、再定位指定片段。148 款、195 份鏡像、1,118 條已核准引用：1,082 條逐字定位，36 條沿用人工標記掃描範圍。掃描區只驗證位置格式同頁面可讀取，唔等於今次重新逐幅視讀。未批核摘錄唔自動高亮。
- [自願醫保官方名單](https://www.vhis.gov.hk/) 33 項標準及 546 個靈活級別，共 579 個編號對應官方文件路徑；唔代表逐份重新下載。官方表經同源限域路徑讀取，PDF 不可用時保留原檔連結。正式環境需同時提供 [Pages Function](../../functions/api/vhis-premium/%5Bcert%5D.ts)，單靠靜態 dist 唔會有轉送功能。
- 本機版本檢查、維護檢查、ESLint、281 項 Node 測試、9 項 Python 測試、正式構建、2,605 項篩選及 84,253 項邊界斷言通過。Chromium 視窗闊度 390、900、1,440 像素，保單及官方表抽屜另測 390、1,440 像素；唔係實機或正式站驗收。

## 官方來源可達性（首輪快照）

> 後續 [67 條來源逐項覆核與修訂](2026-12-18-source-recheck-67.md) 已更新產品、引文、PDF 同漏水情境可比數量。以下數字保留作首輪對照。

首次檢查 516 條網址，22 條 404 及 2 條回傳錯誤頁；24 條均已換成對應來源或撤除。修正後檢查嘅 509 條 HTTPS 目錄網址同最終目錄一致，442 條 HTTP 200，未再發現 404 或錯誤頁。其餘 67 條包括 403 × 40、412 × 5、502 × 10、無回應 × 12。檢查限於公開讀取，唔繞過網站限制；未能讀取並不等同失效、停售或不受保。下列為未完成線上重核嘅範圍：

| 網域 | 回應及數量 | 涉及紀錄 |
|---|---|---|
| ap.bluecross.com.hk | 無回應 × 6 | accident-blue-cross, domestic-helper-blue-cross, home-blue-cross, pet-blue-cross, travel-blue-cross |
| axa-prod.s3.amazonaws.com | 403 × 1 | motor-axa |
| b2c.cntaiping.com.hk | 412 × 1 | motor-china-taiping |
| bravo.generali.com.hk | 403 × 1 | accident-generali |
| buy.zurich.com.hk | 403 × 1 | domestic-helper-zurich, home-zurich |
| cms.generali.com.hk | 403 × 1 | domestic-helper-generali |
| eshop.zurich.com.hk | 無回應 × 2 | critical-illness-zurich-care, life-zurich-term |
| gi.zurich.com.hk | 403 × 1 | travel-zurich |
| life.hk.cntaiping.com | 無回應 × 1 | medical-china-taiping-life |
| www.allianz-travel.com.hk | 403 × 4 | travel-allianz |
| www.blue.com.hk | 403 × 12 | accident-blue, critical-illness-blue, life-blue |
| www.bluecross.com.hk | 502 × 10、無回應 × 1 | accident-blue-cross, domestic-helper-blue-cross, home-blue-cross, medical-blue-cross, motor-blue-cross, pet-blue-cross, travel-blue-cross |
| www.generali.com.hk | 403 × 12 | accident-generali, critical-illness-generali, domestic-helper-generali, life-generali, travel-generali |
| www.hk.cntaiping.com | 412 × 4 | domestic-helper-cntaiping, home-china-taiping, medical-china-taiping, motor-china-taiping |
| www.ia.org.hk | 403 × 1 | motor-bowtie, pet-bowtie |
| www.kaifung.hk | 403 × 2 | home-china-taiping |
| www.qbe.com | 403 × 3 | domestic-helper-qbe, home-qbe, motor-qbe |
| www.wll.com.hk | 無回應 × 1 | medical-well-link-life |
| www.yflife.com.hk | 無回應 × 1 | medical-yf-life |
| www.zurichcare.com.hk | 403 × 1 | medical-zurich |
