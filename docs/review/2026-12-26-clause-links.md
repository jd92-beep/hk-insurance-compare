# 同一條款有幾處原文時如何維護

產品頁「主要條款」與「不保事項」的原文按鈕須連到完整對應的條款，不能因同頁、同公司、金額相同或索引相近就合併。資料來源為 `public/data/insurance-data.json`，畫面關聯登記為 `src/lib/generated/reviewed-clause-links.json`。後者只用於已覆核的一對多關聯，不把外部網址當成已核對高亮的本機 PDF。

1. 在公司維護頁找到產品、版本及適用級別。先檢查官網與保單／批單各自的適用日期、語言效力、保障限額及除外項，並於實體 PDF 頁面檢查高亮。不同版本或語言不符時，摘要保留差異及適用限制。
2. `citations[].claim_field` 使用精確的 `key_terms[n]` 或 `exclusions[n]`（由 0 起）。至少一項 `claim_summary` 與該列全文相符，第一項完全相符的作主引用；不同頁、同頁不同段、定義或版本對照逐條保留。不要為了令連結生效而把不適用的來源改成同一索引。
3. 更新版本記錄、鏡像及摘錄後，先執行以下第一行檢閱該產品的候選組，逐組核實是否正確；只有核對後才用第二行記錄。這兩行以友邦自願醫保作例。

   ```sh
   node --experimental-strip-types scripts/review_clause_links.mjs medical-aia
   node --experimental-strip-types scripts/review_clause_links.mjs --record medical-aia
   node --experimental-strip-types --test tests/clause-source.test.mjs
   ```

4. 核對記錄差異，打開產品頁及單一級別，試按主連結和「補充原文」內各項，檢查檔案、頁碼、文字與金額。測試鍵盤及手機。PDF 版本、頁碼、摘錄、索引或關聯文字變更時，舊組不沿用；不完整時顯示待核實。外部頁面不一定更改網址，仍要手動核對內容。最後重建產品審核記錄、保單索引和 evidence ledger。

## 需特別留意的例子

- [友邦尊耀中文產品頁](https://www.aia.com.hk/zh-hk/products/health/vhis-privilege-ultra)於 F00074-15 列 US$3,150；[英文產品頁](https://www.aia.com.hk/en/products/health/vhis-privilege-ultra)及[認可條款 p44](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00074/F00074-15-000-01-PlanDoc-c.pdf#page=44)為 US$3,125。另對照 p20 及 p38，勿把長者指定癌症豁免套用於其他傷病。
- 周大福人壽 S00028 同一費表 p2 包含不同用途的摘錄（欄名、70–71 歲、99 歲及續保註），不要按相同頁碼合併。生效時 71–75 歲須改查 p4。
- 安達 MyHomeGuard 第 5 頁關於取消的說明與第 22 頁第 8.6(a) 條用字不一，第 26 頁遲交例外將個人責任寫為第 3 節，但該章實為第 2 節。以上來自 [09/2022 中介存檔](https://www.sunflowervip.com/uploads/20221102/fe1c86713bab9ecfd8a61868d555b0c9.pdf)，未證實為現售完整條款。[一般保險產品頁](https://www.chubb.com/hk-en/personal/home-insurance.html)個人責任最高 HK$1,000 萬；[另一安達頁](https://www.chubb.com/hk-en/personal/myhomeguard.html)列 HK$500 萬，該頁有 Chubb Life 說明，未證實渠道／版本相同。比較頁按 10/2022 代理冊 A / B / C 各級列出，不把最高額套用到所有計劃。

## 有官網文字但未取得原 PDF

- 產品頁、比較頁與匯出共用 `productEvidence`。例如 Blue 的官方條款文字索引、大新銀行意外保障表搭配保險公司保單索引。已下載的表格可有精確高亮；官網文字只作**原文位置**，不代表已取得 PDF、已驗證實體頁或現售版本。無頁碼網頁不可補第 1 頁。
- 對照最新官網、欄位內容及保障級別，確認每項 `coverage[n]` 主引用與同一 `claim_field` 的每一條外部引文均相符。有頁碼的外部引文須先以原文及頁碼核對 `external-page-cues.json`，重複字句要核實所在的標題／次序。網站內的 PDF 另按檔案與摘錄雜湊核對，不混入外部清單。
- 以 JSON 列出**同一產品所有已覆核組別**（如 `{"產品ID":{"0":[4,5],"2":[6,7]}}`，數字均為從 0 計的資料索引），再執行 `node --experimental-strip-types scripts/review_external_coverage.mjs --record <檔名.json>`。核對 `src/lib/generated/external-coverage-links.json` 的差異。傳空組代表撤銷該產品綁定。版本、級別、主引用或任何一項相關引文變動，整組外部連結失效，須重新覆核，不能單靠重算指紋。未變更的本機表格仍獨立可查。
- 發行前執行 `node --experimental-strip-types --test tests/compare-*.test.mjs tests/clause-source.test.mjs tests/external-page-cue.test.mjs`，另外在手機及桌面實按該組主引用、同頁不同段、外部文字和「開啟來源網站」核對。
