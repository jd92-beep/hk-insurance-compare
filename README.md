# 保險明選 · HK InsureCompare

香港保險資料比較工具。揀選旅程類型或保障條件，再並排比較最多三份資料。可儲存和分享比較，亦可沿保障連結查閱原文及頁碼。

網站收錄歷史同待核對記錄。保費只供參考。投保前請向保險公司核對適用條款、保障限制同個別報價。

**更新保單前先查** [分公司維護索引（Markdown／JSON）](docs/maintenance/policies/README.md) · [版本比對與更新步驟](docs/maintenance/policy-register.md) · [收費、轉介及贊助披露](docs/maintenance/operator-disclosure.md)。

## 公開版：開發及檢查

Node 版本見 [.nvmrc](.nvmrc)。公開 checkout 不包含完整保單副本。

```sh
npm ci
npm run dev:public
```

按條款時，閱讀器從[獨立 PDF 鏡像](docs/maintenance/pdf-mirror.md)讀取收錄版本；**整份檔案的 SHA-256 與核對版本相符**才顯示指定頁及已核對的高亮。官網連結只供主動查閱，不會自動向發布機構取檔。鏡像缺檔、未配置或版本不符時，保留原文摘錄、頁碼及本機選檔；本機檔案不會上載，可選擇在目前分頁記住最後一份核對成功的檔案，重新載入後清除。歷史 `/docs/brochures/` 和保費代理不供應副本。勿公開開發伺服器。

```sh
npm run check:public
npm run check:attestation
npm run test:public
npm run lint -- --max-warnings=0
npm run build
npm run test:filters
npm run preview
```

`check:public` 檢查目錄、引用及版本對照。公開測試會略過需要完整原件的個案。`check:attestation` 比對[原件核查紀錄](docs/review/release-evidence-attestation.json)的輸入指紋；**不是**重跑私有檔案測試、獨立簽署、轉載許可或條款正確性保證。提交前亦須用 `npm run check:version -- <base-commit>` 比對發布前基準。

## 保單及資料覆核

[第 25 輪全站驗收及待核項目](docs/review/2026-12-29-round-25.md) · [覆核輪次及進度](docs/maintenance/review-rounds.md) · [第二十四輪蘇黎世保險覆核](docs/review/2026-12-28-round-24.md) · [資料分檔及發佈排查](docs/maintenance/catalogue-delivery.md) · [第二輪結果及限制](docs/review/2026-12-26-round-2.md) · [逐間保險公司覆核](docs/review/2026-12-19-sequential-audit.md) · [按公司查保單及日期](docs/maintenance/policies/README.md) · [更新及版本比對方法](docs/maintenance/policy-register.md) · [收費、轉介及贊助披露](docs/maintenance/operator-disclosure.md)。

維護者有完整、獲准用於核對的私有原件時，按索引放入本機 `public/docs/brochures/`（Git 忽略），使用 `npm run dev`。請勿把這個資料夾加入 Git 或複製到公開部署。索引的本機路徑是核查鍵，不代表網站提供檔案。使用 Python 3.12、PyMuPDF 1.26.7 及 lockfile 指定版本。每次先查官方產品、銷售狀態與實際適用條款，更新頁碼／逐字引文及驗證畫面；不能只更改日期或指紋。

```sh
npm run audit:inventory --silent
npm run audit:evidence -- --as-of YYYY-MM-DD
node scripts/build_pdf_manifest.mjs
node scripts/build_pdf_sources.mjs
node --experimental-strip-types scripts/build_pdf_display_spacing.mjs --out src/lib/generated/pdf-display-spacing.json
python3 -B scripts/build_policy_register.py
npm run check:maintenance
npm run audit:policies
npm test
PYTHON="$(command -v python3)" node --experimental-strip-types scripts/check_release_attestation.mjs --record
npm run check:attestation
```

用實際香港核查日取代 `YYYY-MM-DD`。在資料、原文定位、相關程式及版本凍結後才執行 `--record`；輸入變更則須重新生成及檢查。最後從不含私有原件的乾淨 checkout 重跑公開版檢查。
