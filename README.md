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

公開版顯示原文摘錄、核對頁碼及可用的官方連結。可在裝置上選擇原檔，**整個檔案的 SHA-256 與核對版本相符**才進行本機 PDF 標示；不會上載所選文件。官網可能已換版、要求登入或只提供產品頁，不能單憑網址相同確認版本。歷史 `/docs/brochures/` 路徑和保費 PDF 代理不再供應副本。請勿公開本機開發伺服器；只發布建置後的 `dist` 和 Pages Functions。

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

[第八輪亞洲保險三系列醫保與旅保](docs/review/2026-12-27-round-8.md) · [第七輪安聯直銷條款及歷史醫保](docs/review/2026-12-27-round-7.md) · [第六輪美亞保單、選級及定位](docs/review/2026-12-27-round-6.md) · [第五輪友邦保障及保費核對](docs/review/2026-12-27-round-5.md) · [第四輪友邦分級核對](docs/review/2026-12-27-round-4.md) · [第三輪交付驗證](docs/review/2026-12-27-round-3.md) · [資料分檔及發佈排查](docs/maintenance/catalogue-delivery.md) · [第二輪結果及限制](docs/review/2026-12-26-round-2.md) · [逐間保險公司覆核](docs/review/2026-12-19-sequential-audit.md) · [按公司查保單及日期](docs/maintenance/policies/README.md) · [更新及版本比對方法](docs/maintenance/policy-register.md) · [收費、轉介及贊助披露](docs/maintenance/operator-disclosure.md)。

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
