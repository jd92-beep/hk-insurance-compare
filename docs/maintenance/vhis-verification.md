# VHIS 離線發布完整性檢查

## 執行

在持有已登記原檔的本機 checkout 根目錄執行（離線讀取 `public/docs/brochures/`，請勿提交或公開原件）：

```sh
node scripts/check_vhis_baseline.mjs
node --test tests/vhis-baseline.test.mjs
```

成功會列出證書、文件、實體鏡像及費率資料行數；缺檔、錯誤映射、資料或 SHA 不符會以非零狀態退出。此命令已包含在私有核查的 `npm run check:maintenance`。公開 checkout／CI 使用 `npm run check:public`、`npm run test:public` 及建置前的 `npm run check:attestation`；僅核對目錄、對應資料及已記錄的輸入指紋，不會重讀保單原件。詳見[資料交付及檢查](catalogue-delivery.md)。

## 檢查內容

- 按 `docs/maintenance/vhis-baseline.json` 的 `offline_snapshots` SHA-256 比對 `vhis-plans.json`、`vhis-premiums.json`、`vhis-flexi-premium-overrides.json` **原始位元組**。即使僅改格式也會報 drift；不能只更新 hash 而不重新驗證來源。
- 核對四個政府 CSV／XLSX 的固定 URL、baseline 記錄的 SHA／大小是否等於程式中的已審核發布錨；兩本 XLSX 的 SHA 及其標準保費匯總表截至日須與 app metadata 一致，名冊及保費資料的檢查日期亦須與 baseline 一致。離線未持原始 CSV／XLSX，故不能重新計算它們的 SHA；核對 33 個標準、70 個靈活認可基礎產品、546 個靈活級別及獨立證書編號、狀態和文件 URL 格式。包含只供續保及已撤銷註冊級別。
- 依 registry 逐項配對 579 個認可證書的政府 `PlanDoc` 和 `StandardPremium` 共 1,158 個網址，從 `docs/review/pdf-version-evidence.json` 尋找 `matches-current-official-link` 的鏡像。檢查實際本地檔案的 PDF 標頭及 SHA-256，並對 `(完整認可編號, 文件欄位, 官方網址, SHA-256)` 按字典序排序後 UTF-8 JSON 的 SHA-256，與 baseline 的 `ordered_json_sha256` 比對。相同 URL 的同 SHA 鏡像別名可共存，但會全部驗證；不同 SHA 的多個現行映射為衝突，必須失敗。明確標記為歷史的鏡像不當現行映射。
- 標準費率和靈活費率須對應 registry；缺少費率只容許相關證書標記 withdrawn，仍須檢查其兩份文件鏡像。靈活費率及完整 metadata 必須與 overrides 深度一致；核對文件 URL／SHA、生日計齡口徑、入保年齡範圍、基本／附加形式互斥與總數，以及標準及靈活年齡列數。已鎖定的快照 digest 同時涵蓋費率、年齡、`policy_rates`、`rider_only` 和其他附加 metadata。
- 2026-12-26 baseline：579 個證書、1,158 份政府中文／雙語文件；30 個標準費率、542 個靈活級別費率，分別 6,004 與 57,666 個年齡列。3 個標準與4個靈活 withdrawn 證書沒有費率，不等於不檢查其保單文件。

## 來源、更新與限制

政府原始來源：

- [標準計劃 CSV](https://www.vhis.gov.hk/public/data/standard-plans.csv)、[靈活計劃 CSV](https://www.vhis.gov.hk/public/data/flexi-plans.csv)
- [男性標準保費 XLSX](https://www.vhis.gov.hk/doc/en/information_centre/Standard_Plan_Premium_Summary_Male.xlsx)、[女性標準保費 XLSX](https://www.vhis.gov.hk/doc/en/information_centre/Standard_Plan_Premium_Summary_Female.xlsx)

更新 baseline 必須先重新取得政府原件，核對 URL、檔案 SHA／長度、as-of、認可級別、保單與保費表，以及公司版本、級別、計齡、附加契約和適用限制；人工檢查差異，重建 app 的 snapshot／鏡像／版本證據及 baseline 四份原始來源與三份 app snapshot 的 SHA，按審核結果一併更新程式內 `RELEASE_SOURCE_FINGERPRINTS` 發布錨，再執行本命令及相關費率、PDF 和 UI 測試。Git review 應同時審查資料及 baseline 的差異。上述政府原檔可存放於本機審核材料，但**執行 gate 不依賴 repo 外資料**。

基準只是同一已審核快照的一致性錨，非簽署／獨立外部信任根；若同時更改 baseline 及資料，必須靠審查和重新核對官方來源發現。離線檢查不能證明政府網站今天未更新、歷史快照下載曾經成功、單個 PDF 每個保費數字／疾病條款解讀正確，也不涵蓋英文合約、補充批單、個人核保或新單可售狀態。`checked_hk` 是名冊及資料檢查日；`as_of` 是標準保費 XLSX 匯總表的資料截至日，並非名冊日期或各級保費表生效日，各級生效日須看該費表。

`build_vhis.py` 舊版完整重建（包括 `--skip-download`）已停用，不能直接覆寫現時產品目錄或名冊，也不依賴可被 `python -O` 關閉的 assert。使用 `python3 -B scripts/build_vhis.py --registry-from-csv STANDARD_CSV FLEXI_CSV` 可輸出獨立 JSON 候選至 stdout；兩份 CSV SHA 均與 baseline 相同時沿用其已記錄查閱日，否則未知道日期會輸出 `fetched_at: null`，亦可用 `--retrieved-date YYYY-MM-DD` 提供有證據的原始查閱日。候選不可因生成日期被當作已核實快照；指定日期是維護者的證據聲明，程式不能證實其真確性。正式資料更新須按上述來源核對及發布檢查流程另行處理。
