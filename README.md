# 保險明選 · HK InsureCompare

香港保險資料比較工具。揀選旅程類型或保障條件，再並排比較最多三份資料。可儲存和分享比較，亦可沿保障連結查閱原文及頁碼。

網站收錄歷史同待核對記錄。保費只供參考。投保前請向保險公司核對適用條款、保障限制同個別報價。

## 本機開發

```sh
npm ci
npm run dev
```

Node 版本見 [.nvmrc](.nvmrc)。

## 資料覆核

```sh
npm run audit:inventory --silent
npm run check:maintenance
```

更改快照或 PDF 後，用實際香港查閱日重建審核帳冊。Python 版本同依賴見 [審核工作流程](.github/workflows/evidence-audit.yml)。

```sh
npm run audit:evidence -- --as-of YYYY-MM-DD
```
