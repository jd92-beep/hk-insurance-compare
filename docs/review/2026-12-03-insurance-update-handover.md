# 網站改動及保險核查交接｜2026-12-03

下次講「check update」就由 [操作手冊](../maintenance/check-insurance-updates.md) 開始。逐份 PDF 跟 [版本及字眼核查](../maintenance/workflows/update-pdf-terms-and-quotes.md)。本交接記錄過往改動、官方來源同網站驗收位置。

## 1. 實際改過邊啲資料

按 Git 基底 `4ca2bab6843a6e2530217431f2c51bc14b60cad1` 同本地 [catalogue](../../public/data/insurance-data.json) 逐產品 ID 對照，**116 款記錄有改動，162 個 ID 冇增減**。三輪報告分別涉及 70、71 同 5 個記錄，同一產品可以重複出現。去重後 116，與 Git 對照一致。產品總數、類別目錄及原有資料快照日期 `2026-09-02` 冇變。不同日期代表不同檢查，唔好將報告數字加埋叫做「驗證咗嘅產品」。

| 輪次 | 實際範圍及證據 |
|---|---|
| 12 月 2 日第一輪 | 搜過全庫官方來源，再改或隔離 70 款記錄嘅部分保障、費率、資格或入口。核對政府標準／靈活名單和費率表，更新 [VHIS 名單](../../public/data/vhis-plans.json)、[費率](../../public/data/vhis-premiums.json) 和已覆核例外。只有政府名單的級別，保費唔一定有生效日期；有自動擷取和抽樣邊界限制。見 [第一輪報告](2026-12-02-policy-currency-followup.md) 同 [舊值](2026-12-02-policy-retired-values.json)。 |
| 12 月 2 日第二輪 | 再覆核 71 款嘅指定欄目，包括旅保、家居、醫療、事故、壽險同危疾。移走錯級別或來源不足的摘要，按產品條款加入適用條件，亦處理網站呈現。見 [第二輪報告](2026-12-02-policy-investigation.md)、[醫療／寵物／家傭](2026-12-02-medical-pet-helper-investigation.md) 同 [人壽／危疾／意外](2026-12-02-life-accident-investigation.md)。 |
| 12 月 2–3 日 | 重查 154 款標記 unverified 嘅來源。改咗 `accident-aia`、`travel-axa`、`medical-hsbc-life`、`medical-prudential` 同 `medical-zurich` 嘅部分欄目；其他按來源及缺口登記。替換 AIA PDF 同更新 PDF 版本證據。見 [詳細報告](2026-12-03-policy-and-pdf-verification.md) 同 [五款嘅更改前資料](2026-12-02-policy-recheck-previous-values.json)。 |

按欄目，最常改過嘅係覆核備註 116、保障 111、條款 95、引文 82、不保 67、保費說明 67、保費範圍 64、來源網址 61、優惠物件 53、級別 46、是否提供保費 44、記錄狀態 36、文件清單 29、投保網址 21。合計有重複，部分改動係清除或降為待核實。要查某產品嘅前後值，先睇上述三份報告及備份，或者：

```sh
baseline_dir=$(mktemp -d "${TMPDIR:-/tmp}/hk-insurance-baseline.XXXXXX")
git show 4ca2bab:public/data/insurance-data.json > "$baseline_dir/catalogue.json"
git diff 4ca2bab -- public/data/insurance-data.json
# 有 jq 時，只顯示指定 id；先換成需要核對的產品。
jq --arg id travel-axa '.products[] | select(.id == $id)' "$baseline_dir/catalogue.json"
jq --arg id travel-axa '.products[] | select(.id == $id)' public/data/insurance-data.json
```

<details>
<summary>全部 116 個改動 ID，按類別</summary>

<!-- Product IDs generated from a one-time comparison of historical Git and catalogue snapshots. -->
- **旅遊保險（16/20）** `travel-aig`, `travel-allianz`, `travel-asia-insurance`, `travel-avo`, `travel-axa`, `travel-blue-cross`, `travel-bolttech`, `travel-cntaiping`, `travel-fwd`, `travel-generali`, `travel-hang-seng`, `travel-hsbc`, `travel-msig`, `travel-prudential`, `travel-starr`, `travel-zurich`
- **醫療保險（自願醫保）（27/28）** `medical-aia`, `medical-asia-insurance`, `medical-avo`, `medical-axa`, `medical-blue-cross`, `medical-boc-group-insurance`, `medical-boc-life`, `medical-bolttech`, `medical-bowtie`, `medical-bupa`, `medical-china-life-overseas`, `medical-china-taiping`, `medical-china-taiping-life`, `medical-chow-tai-fook-life`, `medical-chubb-life`, `medical-cigna`, `medical-dah-sing`, `medical-fwd`, `medical-hong-kong-life`, `medical-hsbc-life`, `medical-liberty-international`, `medical-msig`, `medical-prudential`, `medical-sun-life`, `medical-well-link-life`, `medical-yf-life`, `medical-zurich`
- **高端醫療保險（5/10）** `high-end-aia-ceo`, `high-end-bupa-elite`, `high-end-prudential-apex`, `high-end-sun-life-prestige`, `high-end-zurich-medelite`
- **Top-up 醫療保險（2/7）** `topup-aia-extra-medic`, `topup-prudential-mediextra`
- **家居保險（10/16）** `home-axa`, `home-blue-cross`, `home-fwd`, `home-hsbc`, `home-liberty`, `home-msig`, `home-onedegree`, `home-prudential`, `home-starr`, `home-zurich`
- **人壽保險（14/15）** `life-aia`, `life-axa`, `life-blue`, `life-boc-life`, `life-bowtie`, `life-china-life-overseas`, `life-chubb-life`, `life-fwd`, `life-generali`, `life-hsbc-life`, `life-manulife`, `life-prudential`, `life-sun-life`, `life-za-insure`
- **危疾保險（13/14）** `critical-illness-aia`, `critical-illness-axa`, `critical-illness-blue`, `critical-illness-boc-life`, `critical-illness-bowtie`, `critical-illness-chubb-life`, `critical-illness-fwd`, `critical-illness-generali`, `critical-illness-hsbc-life`, `critical-illness-manulife`, `critical-illness-prudential`, `critical-illness-sun-life`, `critical-illness-za-insure`
- **意外保險（14/16）** `accident-aia`, `accident-axa`, `accident-blue`, `accident-blue-cross`, `accident-boc-group-insurance`, `accident-bowtie`, `accident-chubb`, `accident-dah-sing`, `accident-fwd`, `accident-generali`, `accident-msig`, `accident-prudential`, `accident-sun-life`, `accident-zurich`
- **汽車保險（3/13）** `motor-blue-cross`, `motor-directasia`, `motor-fwd`
- **家傭保險（6/12）** `domestic-helper-cntaiping`, `domestic-helper-fwd`, `domestic-helper-generali`, `domestic-helper-hsbc`, `domestic-helper-msig`, `domestic-helper-starr`
- **寵物保險（6/11）** `pet-allianz`, `pet-avo`, `pet-bolttech`, `pet-fwd`, `pet-prudential`, `pet-zurich`

</details>

## 2. 網站逐個位置

以下係整個網站路線圖。實際程式改動、由資料間接更新、同 11 月較早功能分開。各位置第三欄亦係下次驗收嘅基本步驟。

| 頁面／功能 | 上次具體改動 | 下次更新點驗收 |
|---|---|---|
| 首頁 `/`、全站導覽及頁底 | 12 月改 [MethodStory](../../src/pages/home/MethodStory.tsx) 和 [Promises](../../src/pages/home/Promises.tsx) 嘅來源說明，用明示虛構嘅公司作例子。Hero／Layout 嘅旅保、導覽和分享入口屬較早 11 月流程。頁底可因 Build／共用資料變動。 | 睇數字、例子、入口及頁尾資訊；有涉及共享導覽或首頁文案才詳測鍵盤、手機和頁尾。 |
| 旅保問答 `/travel/start` 及旅保類別 `/category/travel` | 11 月加多選、一定要有、跳過、價錢按旅程單位及分享；12 月強化未知、排除、保費例子排序。舊 `TravelFlagshipBanner` 計算元件改用輸入報價，但現行旅保頁沒有掛載它。 | 核對單次／全年、地區、手機多選、價格分組及分享重開。有條件或無來源嘅項目仍顯示待核。 |
| 分類目錄 `/categories`、11 個 `/category/:categoryId` | 改分類卡顯示，移除容易令人誤會嘅保費光譜；不明保費同例子分清，例子按每日、指定日數、每程、全年等單位分流。卡片、表格同篩選亦承接 11 月旅保改動。 | 開變更類別，核對產品數、卡片／表格同一欄、未知和已標歷史資料、來源、優惠日期及排序；看手機橫向溢出。 |
| 產品 `/product/:productId`、別名 `/products/:productId` | 加資料未逐項核實提示；[保障區](../../src/components/product/CoverageSection.tsx) 保留資料原有完整限定文字，移除推斷至其他級別嘅欄；移除誤導嘅保費分佈；醫保資格提示應查正式名單。例子：Allianz 單次條款唔再被套落全年欄。 | 逐個改動產品讀標題、級別、保障／條款／不保、保費、優惠、核實狀態及官方來源；試桌面／手機。別名至少抽一款。 |
| 比較 `/compare`、比較托盤、分享 | 12 月避免只得待核佔位嘅產品被當作有可用摘要嘅比較示例，保費例子有清楚標示；11 月分享可帶產品和旅保關注項目。 | 用兩三款適用產品，對齊欄目、限制和保價單位，重開分享在乾淨瀏覽器工作階段核對。資料更新無需每次重做比較儲存／匯出回歸，只有相關行為變動才逐項測。 |
| PDF 中心 `/documents` | 12 月保留外部 PDF 官方頁錨；AIA 澳門版換香港版，重建本機 PDF 指紋及資料清單。 | 開所有變更引用，對所選文件、實體頁、原文、舊分享及失敗提示。詳見 [PDF 驗收步驟](../maintenance/workflows/update-pdf-terms-and-quotes.md)。 |
| 資料核查 `/data-quality` | 頁面沿用現有介面。更新咗資料背後嘅機械核查 JSON 同來源缺口。頁面顯示總數、機械核查日、資料 SHA-256、逐項摘錄狀態及重用標記。 | 選實際改動產品，核對欄目、頁碼同摘錄狀態。逐份 PDF 嘅指紋、查閱日及版本證據睇 [審核 JSON `documents[]`](../../public/data/evidence-audit.json)、[版本證據 JSON](pdf-version-evidence.json) 同 [PDF 版本 CSV](2026-12-03-pdf-version-register.csv)。 |
| VHIS `/vhis` | 名單及費率分開，級別續保備註、月年繳、最近生日年齡範圍及費率來源日期更清楚。 | 抽標準及靈活、零／不同自付額、入保年齡邊界及續保限制。逐變動級別核對主張原表，測頁面只顯示適用基準。 |
| 指南 `/guides`、關於 `/about` | 調整 [指南資料](../../src/components/guides/guides-data.ts) 嘅無條件保證語句，About／首頁來源用字配合可追溯證據。 | 只有保單更新令指南例子或規則不再對時才改內容，再開受影響頁；不借用單一產品泛化整個市場。 |
| 收藏 `/favorites`、公司 `/insurers`、公司詳情 `/insurers/:insurerKey`／`/insurer/:insurerKey`、全域搜尋、404 | 收藏頁、公司頁、404 元件本身無直接保險維護改動。公司／收藏／搜尋顯示產品資料可間接變。 | 改到公司名、ID、路由或分享才詳查歷史連結、鍵盤搜尋、收藏重開和 404；一般資料更新抽一款。 |

前期旅保新流程與瀏覽器腳本見 [2026-11-06 交付](2026-11-06-travel-release.md)。工作樹亦有 package／router 同 Vite 維護差異，保單更新唔包含該等依賴改動。

## 3. 上次去邊度搵、點知變咗

1. 以 catalogue 同歷史資料列出候選網址，跑 `scripts/check_official_sources.py` 查回應、重定向、假404、快照差異，並跟官方產品頁同文件下載區。12 月 3 日佔 461 個已宣告入口，353 個 HTTP 200 且未被標為 soft 404。其餘保留阻擋、已移動、超時等證據。掃描先建立清單，之後另做文件同條款對照。
2. 批量從可讀的官方產品／分銷商頁面收集 PDF 下載，驗證實際檔案並比較 SHA-256。當次擷取 252 個可讀頁面，再試 760 個 PDF 入口，取到 674 個 PDF 回應；另外對取自政府表嘅 68 份 VHIS 候選條款比對。廣泛搜集同定向下載在當輪用了臨時研究腳本，repo 唯一常用來源掃描指令未包同樣功能，將來按 [手冊](../maintenance/check-insurance-updates.md) 從官方入口再找。
3. 對上身份後先比對 **舊版與現行連結嘅下載檔**，用實體頁、頁腳碼、文字擷取及視覺表格比較，再對照網站原有值。頁面快取可以留為輔助證據；Blue／Generali 舊報告有直接網址阻擋，現行文件狀態保持待核。如頁面標示已終止渠道，查產品名稱、續保及歷史保單範圍，唔從 404 推斷停售。
4. 最終 80 份本機 PDF 入面 31 份與當時適用官方連結逐 byte 相符、1 份係確認停售嘅歷史資料、18 份搵到同樣 bytes 但未能確認現行適用性、30 份未能確認現行同款。產品表篩選 catalogue 入面明確標為 `record_status: unverified` 嘅 154 款。另有 3 款無狀態、4 款已封存、1 款停售。機械審核覆蓋全部 162 款，每款仍標「內容最新性：未核實」，逐欄證據要查產品核查記錄。 [PDF 版本表](2026-12-03-pdf-version-register.csv) · [產品待查表](2026-12-03-product-verification-register.csv) · [機械核查報告](05-evidence-audit.md)

| 檢查例子 | 官方入口及實際對照方法 |
|---|---|
| AIA 添意保 | 從香港「Xtra Protect」產品頁／小冊子目錄分開 Hong Kong Only 同 Macau Only。對照文件地區、香港版 `PTA999947.0426` 第 3–5 頁、當地徵費、冷靜期同索償資料，換香港鏡像。 [AIA 產品頁](https://www.aia.com.hk/en/products/health/xtra-protect) · [香港版 PDF](https://www.aia.com.hk/content/dam/hk/en/pdf/product-brochure/individuals/xtraprotect/XtraProtect_en.pdf) |
| AXA 豐盛優遊樂 | 直銷當時連 N-H901，舊鏡像係 N-H902 代理／經紀版，香港寬頻另外有 Plan 1／2。用直銷 PDF 實體第 48–51 頁和 HKBN 英文小冊子第 4 頁分寫已核保障；語言或渠道唔同就唔直接覆蓋。 [AXA 直銷](https://www.axa.com.hk/en/travel-insurance-protection) · [HKBN](https://www.hkbn.net/personal/travelinsurance/en) |
| HSBC、Prudential、Zurich VHIS | 官方名單逐完整認可編號／級別對文件。HSBC 五個零自付費 F00049 版本睇第 62 頁；Prudential 標準 S00026 第 29 頁；Zurich S00024 第 39 頁，另對第 30 歲費率示例。 [政府 VHIS 名單](https://www.vhis.gov.hk/en/consumer_corner/list-plans.html) · [五個 HSBC 版本及兩個標準保障表](2026-12-03-policy-and-pdf-verification.md) |
| Allianz、Avo、MSIG 旅保 | 分清單次／全年、政策 PDF 同保障表，保留地區／長者／手機等條件。MSIG 9 月小冊子只適用該單次旅程。 [Allianz 單次](https://www.allianz-travel.com.hk/zh_HK/products/single-trip.html) · [Avo 條款及保障表](https://www.avo.hk/en/travel-insurance/) · [MSIG iTravel Go](https://www.msig.com.hk/en/personal-insurance/itravel-go-single-trip) |
| OneDegree、Prudential 寵物／家居 | 從產品頁實際下載 OneDegree Home v8／Pet CEO v11 核對 bytes，標清係樣本保單。Prudential Furkid 再睇級別同遺傳／先天不保。 [OneDegree 家居](https://www.onedegree.hk/zh-hk/home-insurance) · [OneDegree 寵物](https://www.onedegree.hk/zh-hk/pet-insurance) · [Prudential Furkid](https://www.prudential.com.hk/en/products/home-and-pet/pruchoice-furkid-care-insurance/) |
| AIG TravelWise | 根據公司官方停賣／不再續保公告保留歷史資料，其他渠道旅保或歷史保障另外處理。 [AIG 香港](https://www.aig.com.hk/personal/travel-insurance) |

下一輪由以上官方入口重新打開，查實際下載連結及完整適用條款。未完成嘅文件和條文見各清單。

## 4. 網站驗收證據

- 11 月候選曾做全產品桌面及多條路線兩個 viewport 測試，12 月 2 日係 Allianz 產品同 VHIS 局部桌面／手機覆核；12 月 3 日上輪係 250 測試、86,179 個篩選斷言、7 個 Python 測試、lint、maintenance、manifest 及正式建置。
- 本交接再以執行前嘅本機成品 `20261203.01` 做網站入口覆核。只檢查本機網站及此次所列行為，實際保單仍由官網和文件逐條核對。結果見下方記錄。

| 今次覆核 | 本機結果 |
|---|---|
| `browser_review.mjs` | Chromium 131.0.6778.33，1440×960／390×844，20 條路線 40 次載入全過，含全部 11 個保險類別、首頁、比較、公司目錄、指南、VHIS、關於及 404。 |
| `browser_complete_review.mjs` | 同一 Chromium。162 個桌面產品頁核對標題、身份、JS 錯誤及頁面溢出。另抽查首頁、公司目錄、證據頁和資料載入重試，合共 165 項全過。 |
| 補充路線抽查 | Chromium 151.0.7922.34，57 次載入全過。包括全部公司詳情桌面、三間公司手機，以及兩個寬度嘅旅保問答、收藏、產品／公司別名、證據頁同 AIA PDF 中心。AIA 香港版顯示第 5 頁及引文高亮。 |
| PDF 操作及完整性 | 在 Chromium 131 出現 `n.toHex is not a function`，PDF 高亮逾時。用 Chromium 151 重跑，FWD 嘅桌面／手機頁碼跳轉、高亮、縮放、過時分享提示都通過。替換測試檔被拒載，恢復官方鏡像後可以呈現。遇到舊版載入問題可用「鏡像原檔」手動讀，另記站內定位及高亮失敗。 |

覆核對象係未部署嘅本機版，catalogue SHA-256 `0b4963d920725c0d408245f3b2f1b2f123ea4a78075d12be6b45b8c59d991c65`，亦無逐份用瀏覽器核查 80 份鏡像。手機係桌面瀏覽器 viewport，真機、正式主機、外站投保及實際報價另計。

### 下次點樣重跑

先依 [Browser CI](../../.github/workflows/browser-review.yml) 喺隔離位置準備 Playwright 同 Chromium，從 repo 執行 `npm run build`，啟動本機 `npm run preview -- --host 127.0.0.1 --port 4173 --strictPort`。再喺另一個 terminal 從 repo 根目錄跑：

```sh
export PLAYWRIGHT_MODULE="/實際/隔離工具/node_modules/playwright/index.mjs"
AUDIT_STRICT=true node scripts/browser_review.mjs
node scripts/browser_complete_review.mjs
node scripts/browser_pdf_review.mjs
node scripts/browser_pdf_integrity_review.mjs
```

上述腳本寫入 `browser-evidence/`／`complete-evidence/`。讀 JSON 同睇失敗畫面，記低測試影響同連結。想避免在 repo 留 screenshots，可喺臨時目錄 link 同一份 `public`，再用 repo 腳本絕對路徑執行。旅保、收藏、比較分享及儲存行為若有變，選用對應 `scripts/browser_*.mjs`，先看腳本開頭嘅參數及本機入口。完成後關閉今次啟動嘅 preview。

## 5. 手冊重試｜Build `20261203.03`

- 由 Git 基底 `4ca2bab` 同現有 catalogue 重算，116 個改動 ID 同交接清單完全一致。手冊清單指令列出 162 款產品、80 份鏡像。
- AIA 香港產品頁仍指向上輪香港小冊子。實跑下載比對，SHA-256 同鏡像相同，實體第 5 頁找到範例引文；用舊澳門 PDF 重跑，成功輸出文字差異。由兩份政府 VHIS CSV 重建嘅候選名單只差 `fetched_at`。個別費率屬獨立核查。 [PDF 操作](../maintenance/workflows/update-pdf-terms-and-quotes.md) · [VHIS 名單比對](../maintenance/check-insurance-updates.md#vhis-資料檔另查)
- 用 Python 3.12／PyMuPDF 1.26.7 喺臨時目錄重建審核 JSON 同 Markdown，兩份同現有檔案逐 byte 相同。三個證據審核測試、`npm run check:maintenance`、manifest 檢查及 Node 22 本機建置通過。瀏覽器實測沿用第 4 節嘅記錄。
