# 保單維護：由官網版本找回網站欄位

先開[公司索引](policies/README.md)，揀公司，再按產品 ID、認可編號（連級別和版本尾碼）或文件名搜尋。同名 JSON 是可供程式比對的版本。兩者按同一份網站資料離線產生，不是保險公司自動認證。

**原件與公開版分開驗證。** 在不含 PDF 的公開 checkout，用 `python3 -B scripts/build_policy_register.py --check --metadata-only` 對比已記錄的 SHA-256 及維護表；`PDF_TEST_SCOPE=public python3 -B -m unittest discover -s tests -p 'test_*.py'` 只以相同公開範圍驗證登記邏輯。此模式不能寫出新表、不重讀 PDF；不能據以確認原件或重設日期。私人核查不要設定 `PDF_TEST_SCOPE`。分銷商文件即使與官網資料相似，亦不會因此變成官方原檔。

本機用 `npm run audit:policies` 檢查已儲存的檔案、對照表及比對工具，毋須連網。此檢查不會判斷官網有沒有更新。同一份文件可影響多個分類，例如 F00060 同時影響 `medical-bowtie` 和 `high-end-bowtie-pink`，須對照每一項受影響的 `product_id`。

自願醫保嘅「一眼查版本」按認可計劃逐行列出，分開該組的認可版本、保費和另發補充文件生效日期。費表只列月份時保留 `YYYY-MM`，不假設為月初。例如 F00055／F00056 政府條款與公司批註不同步：用 `supplement_for` 連到**完整級別編號**，查閱原文、開始適用日期及對應網站欄位；不要為批註另增名冊級別、把它當作費率日期或重寫舊保單日期。JSON 的 `certifications` 可按編號查 `plan_name`、`registry_status`、`level_statuses`、`issuer_page` 和覆核日。名冊在列不等於每個級別都接受新申請；請開「逐組認可計劃」和「文件及來源」核對公司通知、批註、不同語言版本及個別限制。

一份批註可能同時適用於多個級別。JSON 的 `supplement_for` 單一編號用字串，多個編號用陣列；對照每個編號的 `vhis-supplements.json` 欄位，不要只更新首個級別。若文件寫「由保單生效日起」，例如利寶稅項補充，`effective_date` 保持 null，並列 `effective_basis: "policy-inception"`。這與文件沒有指明生效時間不同，亦不應抄入名冊或費表日期。

若產品冊明示內附參考費率的生效日期，填入 `embedded_premium_date`（只限 `brochure`，保留原來日或月份精度），不要改寫冊子或合約生效日。例如宏利「萬無一失」兩份 02/2026 產品冊，基本計劃及附加保障的參考表分別由 2018-11-05 及 2018-03-26 生效。下次應分別檢查表格、計劃及附加保障，勿視為現時實際核保價。

## 查一份新文件

先讀 `source_status`，不要只看網址欄名。若為 `distributor-copy-checked-against-issuer`，`official_url` 是原檔的**中介託管網址**，`source_url` 才是承保人的對照頁。核對過列明項目，不代表全份副本與承保人現行合約相同；先以官網或政府原件覆核，有新版即逐項複查。

若同一計劃在政府名冊和公司網站各有 PDF，兩份都要查。公司提供的另一份文件可在 `policy-metadata` 以官方 HTTPS URL 作鍵，填入 `cross_check_for`（網站產品 ID）、`compared_to`（適用時填認可計劃主編號）、`version`、`checked_at`、`sha256`、`note`、`role`、`source_url` 和 `pages`。這是曾核實的外部對照檔，並非多一份認可產品；用 `--official-url` 比對新檔。網頁上的適用日期、PDF 版次和實際保費生效日要分開記，不能因相同網址或編號便略過。

1. 由公司頁「官方產品頁」或政府[自願醫保認可產品](https://www.vhis.gov.hk/tc/consumer_corner/list-plans.html)重新進入。確認香港承保公司、分銷渠道、產品、房級／自付費、適用於新單或續保、語言優先次序，以及批單、補充文件、撤銷或替代版本。網搜到的舊 PDF 不一定仍適用。比價網只用來找差異。
2. 在同名 JSON 的 `documents` 找 `official_url`、`local_path`、`cert`、`version`、`sha256` 和 `pages`（PDF 實際頁，從 1 開始）。文件代碼、名冊認可版本生效日 `plan_effective_date`、文件／費率明示生效日 `effective_date`、來源查閱日 `checked_at` 各有不同用途。**null 是未能確定，不是沒有保障。** 不可把檔名、PDF metadata、查閱日、優惠截止日或其他級別生效日當保單生效日。
3. 另存最新原檔，先不要覆寫鏡本。例：

```sh
python3 -B scripts/diff_policy_register.py pdf docs/maintenance/policies/bolttech.json /tmp/new-pet-policy.pdf \
  --local-path /docs/brochures/bolttech-pet-care-policy-2023-06.pdf
```

4. 有原本核對過的舊 PDF 時，可加 `--baseline public/docs/brochures/bolttech-pet-care-policy-2023-06.pdf`（需要 PyMuPDF）。程式先核對舊檔雜湊，再比對逐頁文字和畫面，包括掃描頁與表格排位。報告列出有差異的實體頁、疑似移頁、對應的 `coverage[i]` 和 `citations[i]`，以及沒有逐頁引用、需要另外覆核的欄位。加 `--json` 可讀 `page_check.differences` 和 `matches[].affected_references`。這是提示，不會改資料或推定保障有變；新插頁、批註、細小字體或只改適用條件仍要逐份檢查。

先看 `other_recorded_copies`：若下載回來的文件與這間公司另一個網址的舊存檔完全相同，工具會提示版本、生效日和來源狀態。例：安達人壽 F00027-03-000-03 同一編號，2025-04-01 和 2026-10-01 費表不同；若新下載的 PDF 跟標為 `official-comparison-only` 的歷史檔一致，應先查費表印明日期、申請及續保安排，**不可只憑下載時間覆蓋現價**。

相同雜湊只代表檔案相同；網頁、另發批單或費表仍可能變。不同雜湊可只是排版，仍要對照實際條文、金額、分項、期間、例外及生效日期。新版本未生效時分開標記，勿提前套用。若無雜湊，按原文逐項核對。檔名已變可用舊的本機路徑作比對鍵。

### 同一編號出現不同說法

- 比對名冊日期、保費表生效日及條款版本時，先鎖定完整編號與渠道。公司另有明文適用日期時，在該份條款鏡本的 `policy-metadata` 記錄雜湊及 `effective_date`，不要以最新名冊日期回填。例如滙豐 S00042 的 2021 年條款另有稅項、醫院定義補充及 2026 年保費表。
- 網頁摘要與合約不同時，回到中英文公司和政府原文、查批註及有效時間。若正式合約仍有歧義，保留雙方實體頁與待確認範圍，不可選較有利說法。F00049 私人看護升房和 F00076 減免自付費是兩個不同情況，不能套用相同答案。
- `src/lib/generated/vhis-wording.json` 每個完整編號的主定位可另有 `clauses`（`label`、`caption`、`page`、`quote`）。只指向同一份、同一雜湊的條款。獨立補充文件請用 `vhis-supplements.json`，另記來源、頁數、生效日及對應證書。更換文件後重跑定位檢查，並在桌面與手機展開「條款差異及限制」逐一確認實際選字。不可把指向主條款的 URL 換作補充文件，反之亦然。

### 級別和排序卡

- 分開政府認可整組編號和完整級別編號。核對新保單可用狀態、投保年齡基準、性別、吸煙、基本或附加、每年自付額及貨幣；月繳不可當成年繳。換新表後用 `node --experimental-strip-types scripts/build_vhis_price_examples.mjs` 重建排序例子，再跑 `node --experimental-strip-types --test tests/vhis-price-examples.test.mjs tests/vhis-levels.test.mjs`。
- 到分類頁按價排序，先核對完整編號，再開「核對保費」及「核對保障」。兩者必須是同一級別，且頁碼各自正確。例：[港卓越](../review/2026-12-26-sun-life-prestige.md) 8 萬自付的例子，用第 4 級的條款，不是系列首份 PDF。再檢查產品頁、比較表、收藏、PDF 中心及政府名單；更新共用證據亦須重測其他入口。

## 修改哪裏

**旅遊舊匯入工具**：`scripts/build_travel_expansion.py` 內置早期靜態範例，執行會替換既有同 ID 的完整紀錄，並非從官網更新。日常換版應用現行資料和本指南逐項核對，不要用這份舊範例覆蓋已查核的保障、保費及引用。

例：某份文件換版時，按 JSON 的 `references` 就可直接查到「哪一頁 → 哪一個網站欄位 → 哪項保障」。`record_sha256` 和 `field_hashes` 可找出網站內容已改、但 PDF 位址未改的情況；網站紀錄指紋與原檔雜湊是兩回事。

| JSON 線索 | 核對位置 |
|---|---|
| `id`、`fields` | [主目錄](../../public/data/insurance-data.json) 先找 `products[].id`，再找同一產品內從 0 開始的 `coverage[i]`、`citations[i]`、`key_terms[i]`、`exclusions[i]` 等；更新摘要及所有相關來源。 |
| `premium_examples` | 分清表價、官方試算、畫面預設。沿 `source` 重做相同例子，記錄香港日期、年齡、性別、吸煙、保單期、幣別、付款頻率、級別、徵費、附加項和優惠。月費乘 12 不是年繳報價。 |
| `certifications` | 核對 [政府名冊快照](../../public/data/vhis-plans.json) 及 [保費快照](../../public/data/vhis-premiums.json)，同步覆核標準／靈活保費 overrides、[條款標記](../../src/lib/generated/vhis-wording.json)、[逐歲費率標記](../../src/lib/generated/vhis-anchors/) 和引用。 `medical-registry` 為名冊獨立項，沒有同名主目錄產品。 |
| `local_path`、`sha256` | 實體檔位於 `public` 下。同步 [來源版本證據](../review/pdf-version-evidence.json)、[引文證據](../../public/data/pdf-reviewed-excerpts.json)、PDF manifest；更換文件須重做頁碼及引用，勿只更新雜湊。 |
| `review_state`、`limits` | 讀明未證實事項，遇到衝突時保留兩邊來源、版本、可比較條件及處理理由。未能證實時標記限制，不按推算填補，不推斷「不保」。 |

### 家居情境：更改引文後檢查有沒有漏分

同一頁、同一金額，改了摘要或原文也可能令舊連結失效。以「產品 ID → 情境 → 項目」找 [評分依據](../../src/lib/homeRankingEvidence.ts)及[連結表](../../src/lib/generated/home-ranking-links.json)。逐項用 [evidenceEntries](../../src/lib/pdf-evidence.ts) 對照文件、頁碼、級別及條件，確定相同才換成該項的 `reviewKey`（網頁用 `web:` 加 `fingerprint`）。不要只按相近名稱或相同金額自動改鍵。

例如安達「漏水／爆水管」，第 5 頁列自負額，第 9 頁英文限制事故範圍。用 `requires` 連結兩項；缺證據時保留待核，不用零分補數。執行 `node --experimental-strip-types --test tests/home-ranking.test.mjs`，再在手機、桌面從「睇條款、分數同來源」點入兩份引文，檢查實際頁碼與標示。

### 如何重做匿名報價

以[大新](policies/dah-sing.md)為例：先由公司網站地圖確認「立即報價」可用。HTTP 200 仍可能顯示錯誤頁。只用公開計算器，不登入、不代填個人身份或聯絡資料、不提交投保。

- `travel-dah-sing`：按 `premium_examples` 分別選個人單次、全年、家庭。舊出發日不可選時，另記新日期，保持日數及人數可比。報價頁沒問年齡，用 `noAge`，不要複製成兩筆 30／60 歲結果；若確有年齡欄，才分開重試。
- `topup-fwd-supplementary`：費表按「下次生日」，實歲30／60看31／61列。先核對出單渠道、可投年齡，再核對第26、27頁智．升A／B／C年、月供；勿借用智．承費表。PDF的 `premium_age` 保留印刷值，`premium_age_basis` 為 `next-birthday` 時才按差一歲映射網站欄，`premium_cells` 標示實際金額欄。另查第14頁善終周期及個別保障表，優惠要獨立重查申請期、繕發期限及資格。
- `home-dah-sing`：核對樓齡分檔、建築／實用面積、物業類別及保安。保留 `premium_sample` 的未折表價及 PDF 格位；將有日期的直購試算放在 `premium_trials`。實收有否包括徵費、折扣是否自動套用要分清。不要再扣一次銀行渠道優惠。
- 勿把即時例子、最低不退款額或廣告當作一般起價。歷史補資料腳本會略過已有覆核紀錄的產品；更新已覆核保單請改有來源的欄位及相應例子，不要重播舊優惠碼。

### 試算和優惠到期後的處理

在公司 JSON 找出產品及保費例子的 `field`（主目錄內的欄位路徑）。按 `checked_at`、`source`、`scenario`、`conditions` 和頁碼回查，先確定渠道、對象、保單年期、計價單位及附加保障相同。

| 公司登記 | 主目錄 | 何時更新 |
| --- | --- | --- |
| `trial_offer` | `trialOffer` | 整組試算含限期優惠。以香港時間計至 `validUntil` 當日完結。分開推廣截止及投保／生效要求；同一份文件有多個優惠時須核對具體段落及 `evidence`。 |
| `table_offers` | `rows[i].tableOffer` | 只有指定表格行有期限。到期時移除優惠行，保留有獨立來源的原價。不可把整張表刪除，亦不要從折扣反推原價。 |
| `observation_only` | `observationOnly` | 有日期的網頁標價或折後試算未確認適用期。只在詳情頁作歷史記錄，不當作現價、排序依據或匯出比較價。 |

更改後用 [優惠期限測試](../../tests/release-tariff-expiry.test.mjs) 和 [跨日瀏覽器測試](../../tests/release-boundaries.browser.mjs) 核對截止日前後，留意已開啟的頁面、比較、匯出及最低價。費表年份不同於個別新單／續保生效日，不能見新年份便自動切換。

### 由失效網址或新版 PDF 找回要改的項目

1. 原有失聯連結先查 [67 條對照表](../review/2026-12-29-source-67.md) 或 [JSON](legacy-sources-67.json)。按編號查 `exact_current_fields`；`product_lookup` 的文件只是查證起點，不是替代保單。
2. 用 [第 25 輪原件比對](official-sources-2026-12-29.json) 的 `version_index_sha256` 確認所配對的 [文件清單](../review/pdf-version-evidence.json)。同網址換檔也要比 SHA-256；`unconfirmed` 列上次指紋、產品、拒絕／暫緩原因及只供搜尋的文字。不同快照不要套用舊結論。
3. 對新舊檔核對保險人、編號、控制碼、適用日期、文字版本、實體頁次及表格行列。單靠搜尋摘要或跳轉成功不能更新核證日。如只修正外部頁的摘要，亦要核對原句與頁碼，重建相應定位鍵並測試舊連結不會指錯條款。詳情見 [全站驗收](../review/2026-12-29-round-25.md)。

## 第二輪之後如何保留版本差異

- 以 [第二輪快照](../review/2026-12-26-round-2.json) 為歷史基準。產品內容真有改變才在 [catalogue-updates.json](../review/catalogue-updates.json) 的 `updates` 末尾加一筆，記 `snapshot_date`、`scope`，及 `decisions[產品 ID]` 的 `previous_sha256`、`catalogue_sha256`、`review_date`、`note`。前值取該產品最後一次已核對指紋，若未改過才取基準。保留舊紀錄，不把未覆核產品一併改日期。
- 指紋按 [build_policy_register.py](../../scripts/build_policy_register.py) 的有序 JSON 計算：`hashlib.sha256(json.dumps(row, ensure_ascii=False, sort_keys=True).encode()).hexdigest()`。核對差異及來源後才同步更新 `policy-audits.json`；日誌日期須與 `insurance-data.json` 的 `generated_at` 對得上。只得原件重新下載記錄，不等於所有資料另核一次。
- 參考 [友邦逐級對照](aia-vhis-levels.md)。有兩份官方來源指向不同數字的話，保存版本、語言、渠道及實體頁碼，勿把衝突寫成已解決。帳本須先更新再重建原件清單。執行順序見[專案說明](../../README.md)。

## 更新及驗收

- 手動核實的版號、角色、真正生效日、適用限制及雜湊寫到 [policy-metadata](policy-metadata/) 的 JSON，鍵為本機路徑或完整官方 URL。維護同一鍵請直接修正舊項，不能有兩個衝突版本。認可編號及逐級保費優先從名冊和對應的已驗證標記取得。
- 將獨立優惠條款 (`promotion`)、即時試算頁 (`calculator`) 與正式保費表 (`premium`) 分開。外部頁面的 `checked_at` 只填實際查閱日期；鏡像的查閱日只認該檔案對應的核對紀錄，不由外部頁面或產品日期推算。試算須記錄報價日期、年齡口徑、折扣碼、幣種、徵費及輸入條件；例如[富衛家傭全保](policies/fwd.md#policy-domestic-helper-fwd)，兩年期金額不能直接拿來當一年保費。若預填碼與優惠細則不符，保留畫面結果與差異，不要自動填入假定優惠。
- [policy-audits.json](policy-audits.json) 只保存已覆核產品及認可編號的結論。未覆核不加紀錄。主目錄或名冊紀錄變動時，舊覆核標記會變成 `changed-since-review`。只有重新核對官網及測試通過才更新 `status`、`checked_at`、`changes`、`limits` 與該筆 `catalogue_sha256` 或 `registry_sha256`（使用 `scripts/build_policy_register.py` 的 `fingerprint`）。此指紋辨識資料是否變更，不證明資料屬實。
- 先保留舊版，再執行以下命令。兩套表的差異用 [diff 工具](policy-diff.md) 檢查。Markdown 及 JSON 都是輸出，不要單獨修改其中一份。

```sh
old=$(mktemp -d)
cp -R docs/maintenance/policies "$old/before"
python3 -B scripts/build_policy_register.py
python3 -B scripts/build_policy_register.py --check
python3 -B scripts/diff_policy_register.py compare "$old/before" docs/maintenance/policies
```

最後依 CI 重建及核對資料和 PDF 標記；在電腦及手機闊度開公司頁、類別卡、產品級別、比較表和 PDF 抽屜，確認顯示和原文一致、點擊直達正確頁、標題或年齡／價格格，並檢查未知或不適用項目。更新日期或核對狀態不等於獲授權發佈。

### 同一產品跨分類、同一網址換版

例：[宏利 48 個認可版本對照](../review/2026-12-25-manulife-vhis.md) 把政府條款、費表、宏利下載頁、交叉核對頁數及未能直接讀取的文件列在一起。變更時先對完整認可編號與適用日，再按幣別及自付費核對。優選的私家看護日數不同於精選；不可把一段摘要複製到所有房級。保費表的「最接近生日年齡」也不等於可新投保的實際年齡。

例：[富衛](policies/fwd.md) 的 `F00067` 在 `medical-fwd` 和 `high-end-fwd-premier` 均有入口。修改其中一頁須反查另一頁，**不要重複計算保障**。按證書全碼、繳費期、年齡基準、地域、自付費和保單日期逐一配對；不可只憑公司、產品名或網址認定兩份文件一樣。兩個入口各有自己的 PDF 指紋，不能照搬索引。執行 `node --experimental-strip-types --test tests/fwd-policies.test.mjs` 檢查跨頁一致。

- 舊連結 404 不等於產品停售。若保留舊 PDF 作歷史查證，在 [版本證據](../review/pdf-version-evidence.json) 以 `superseded-edition` 和 `replaced_by` 記錄下一版鏡本路徑，保留原 URL、原 SHA、核對日期及適用期；不要覆寫舊檔。新舊版要能一路追查，不能互相循環。現行產品引用切換至已核實的新版本，舊單和批註另看。
- 同一保費表的「下次生日年齡」1–100 歲與「實歲」0–99 歲要分開；例如富衛實歲30歲要標記31歲的數字。標準費表、個人核保後報價和第三方服務費分列。網站只返回零值佔位、聯絡表格或需登入時，不推測保費。
- 公司與政府同版但有相反字句，留兩個文件及原文位置，記清異文、未決影響和查證方法。不要用比較網文章自行裁定。

### 針對不同原文的對照例子

- [自願醫保名冊及費表](vhis-verification.md)：政府來源、級別、條款及保費表雜湊、主約／附約、保費資格與更新檢查。
- [安盛醫保、危疾及意外條件差異](../review/2026-12-26-axa-conditions.md)：英中譯文、分期同意、認可房級及兩種推廣日期。
- [安盛旅遊兩個渠道](../review/2026-12-26-axa-travel-channels.md)：同名產品、不同合約、表列與正文的分界差異、替代報價入口。
- [蘇黎世危疾定義](zurich-care-definitions.md)：同版號不同檔案的定義及頁碼對照。
