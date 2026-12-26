# 目錄與原文如何到達瀏覽器

**找某款保單的版本、日期及來源**：先查[保單索引](policies/README.md)及[更新流程](policy-register.md)。這一頁只處理「資料檔已更新，但畫面、引用或版本不對」的情況。建置日、整批資料日期、單項覆核日及保單生效日不是同一件事。

## 從錯誤畫面反查

| 現象 | 先檢查 |
| --- | --- |
| 公司找不到或狀態不符 | 在 `public/data/insurance-data.json` 搜尋產品 ID；核對公司、在售／存檔、身分待核及僅服務標記，再查 `src/lib/catalogue-release.ts` 的摘要及路由範圍。摘要只給導航及篩選，並非保障或價格。 |
| 個別產品、級別或原文錯配 | 以產品 ID、完整級別、文件版本、實體 PDF 頁碼及 `kind / entry / ref` 一起定位。核對 `public/data/pdf-reviewed-excerpts.json`、原檔指紋及引用次序；位置可能是標題、表列或掃描區，不能只搜一個數字。 |
| 自願醫保條款和保費不一致 | 檢查完整認可編號、標準／靈活、主約／附約、幣種、年齡／性別、繳費期、有效及停售日期。[原件核查](vhis-verification.md)與公開版 metadata 檢查不同。 |
| 只在舊分頁、比較或收藏出錯 | 記錄頁尾版本及路徑。對照 `/release.json`、JS 內的資料指紋、`src/lib/catalogue-loader.ts` 和 `src/hooks/use-policy-set.ts`。新資料不可混入舊頁；找不到 ID 不應換成另一款。用新分頁及舊分頁各測一次。 |
| 舊網址有異常 | 核對 `dist/_routes.json`、`scripts/split_catalogue.mjs`、`functions/data/insurance-data.json.js`。舊 PDF／保費代理已停用；有來源時提供官方入口，不應回傳完整本機 PDF。 |

## 重新建置及驗收

1. 在原始資料更新；不要手改 `dist`、雜湊檔名或單獨上傳其中一個分檔。按 [README](../../README.md) 在私有原件環境完成覆核記錄、版本遞增及測試；再在不含原件的 checkout 執行公開版 CI。要重查銷售狀態或條款，仍須查閱政府／公司最新適用版本。
2. `scripts/catalogue_packets.ts` 為同一份資料製作導航目錄及按需載入的 `/data/catalogue/<SHA-256>.json`。產品與已審摘錄在同一檔，保留原次序。程式內固定檔案位元組數和 SHA-256；費率、名冊和審核索引亦受核對。下載失敗可重試；若版本不一致，先核對發佈是否完整，勿移除雜湊驗證。分頁重回前景時的提示只建議重新整理，並非自動更新。
3. 新網站不靠 `/data/insurance-data.json` 開頁。為兼容舊連結，壓縮空白後達 24 MiB 的舊目錄會在建置時分成每份最多 8 MiB 的檔案，原路徑由 Pages Function 回傳。部署 `dist` **連同 Functions**；勿只用一般靜態伺服器測試舊路徑。
4. 本機用 `npm run preview -- --host 127.0.0.1 --port 4173 --strictPort` 開啟公開版，另在裝有 Playwright 和 Chromium 的環境執行以下測試（模擬損壞、取消、重試、舊分頁及鍵盤操作；勿對正式站注入故障）：

```sh
export INSURANCE_LOCAL_ORIGIN=http://127.0.0.1:4173
# Playwright 不在本專案時，另設 PLAYWRIGHT_MODULE 指向其 index.mjs。
node tests/catalogue-release.browser.mjs
node tests/dialog-focus.browser.mjs
```

5. 發佈後記錄實際 commit、CI、部署 ID 及時間。從**自訂網域**重新下載入口 JS、`release.json` 及各資料檔；按解壓後的 bytes 對照已驗收建置。分檔時要對舊路徑做完整 GET，確認為可解析 JSON、長度和 SHA-256 等於 `dist/data/legacy-catalogue-manifest.json`。單看 200 或 HEAD 不足以證明內容。再測手機及桌面上的產品、比較、來源、官方連結、收費披露。核查用私人 PDF 只在隔離的本機版本選取；不得上載或加入 Git。

建置與驗收通過只表示資料交付一致，不能證明所有條款適用、報價可重現或營運合規。涉及贊助、收費或轉介時另查[披露紀錄](operator-disclosure.md)。
