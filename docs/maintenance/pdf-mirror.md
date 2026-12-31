# 條款閱讀器：獨立 PDF 鏡像

正式網站的 `.env.production` 指向獨立 Cloudflare Pages 專案 `hk-insurance-policy-mirror`（`https://hk-insurance-policy-mirror.pages.dev`，正式分支 `master`）。鏡像採用 Direct Upload，不會隨主網站的 Git push 更新。部署時在沒有主站 Functions 的目錄執行 `wrangler pages deploy <鏡像目錄> --project-name hk-insurance-policy-mirror --branch master`；不要將主站一起上載。

**網站版本與儲存分開。** 網頁只傳送索引；點擊產品條款、比較引用或自願醫保表格後，閱讀器用 `src/lib/generated/pdf-manifest.ts` 的版本指紋讀取 `/policy-mirror/v1/<sha256>.bin`。不從 query string 接受主機或原檔地址。官網換版不會令舊頁碼套到新檔案。檔案指紋一致只證明版本相同，並不保證條款仍然適用。

## 維護

1. 按[保單維護流程](policy-register.md)核對版本、頁碼、引文、掃描位置及來源。核對檔留在 Git 忽略的 `public/docs/brochures/`。勿把該資料夾、鏡像輸出或瀏覽器截圖放入公開儲存庫或網站 `dist`。
2. 只在 checkout 外的**新目錄**建立鏡像。例：`node --experimental-strip-types scripts/stage_pdf_mirror.mjs ../mirror-new ../allowed-hashes.json`。清單是有權供應的 SHA-256 字串 JSON 陣列，須包含要保留的舊版；相同檔案只存一次。腳本核對來源與寫入結果，不上載。失敗時勿發布半成品。改用 `--all-local` 取代清單可作全量本機測試，不代表取得公開轉載許可。
3. `node scripts/check_pages_files.mjs ../mirror-new`。超過 24 MiB 的文件分兩部分，須保留 `_headers` 內的 `X-PDF-Parts: 2` 和 CORS 設定。兩部分合併後才作 SHA-256 核對。不要將網站的 SPA fallback 套用到這個儲存空間。
4. 正式環境只在獲准時發布指定鏡像。獨立靜態站使用網站建置變數 `VITE_PDF_MIRROR_ORIGIN=https://實際鏡像主機`（只填 HTTPS origin，不加尾斜線）；留空則從同站上述路徑讀取。先驗鏡像、再建置網站。單獨部署 Git checkout 不會上載任何 PDF。副檔名、指紋網址和 noindex **不是**存取限制。停用某版本時，亦要處理快取、預覽及舊部署。
5. 缺檔時應見重試、摘錄、來源及本機選檔。檔案不符不得繪製頁面。更換條款或關閉抽屜後，舊請求不可覆蓋新內容。

## 本機重現（兩個服務均只綁定 loopback）

從鏡像目錄的上層（不含網站 Functions）啟動 `wrangler pages dev mirror-new --ip 127.0.0.1 --port 5271`。網站目錄：

```sh
VITE_PDF_MIRROR_ORIGIN=http://127.0.0.1:5271 npm run dev:public -- --host 127.0.0.1 --port 5272 --strictPort
```

另開終端，設 `PDF_UI_PLAYWRIGHT` 為本機 Playwright 模組路徑，執行：

```sh
PDF_OFFICIAL_UI_BASE=http://127.0.0.1:5272 PDF_TEST_MIRROR_ORIGIN=http://127.0.0.1:5271 \
  node --experimental-strip-types --test tests/pdf-mirror-ui.test.mjs
```

全量實測包括藍十字第 8 頁「10. 行李保障」、Bolttech 第 31 頁每年保障限額、S00012 保費表、AIA 比較引用及 AIG 雙分檔。手機與桌面均須檢查高亮，而非只檢查下載成功。
