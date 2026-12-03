# 保單 PDF、條款字眼及逐字引文核查

返回 [「check update」操作手冊](../check-insurance-updates.md)。每份文件先認身份，再對版本同條款，最後驗收網站頁碼同原文。

## 1. 從官方產品頁入手

1. 找到本地 PDF 檔名、相關產品、網站引用及上輪證據。搜完整檔名、來源網址、產品 ID 和原文片段，找齊 catalogue 嘅 `coverage`、`citations`、`source_urls`、PDF 中心及舊分享定位。無引用嘅本機鏡像仍要查版本或歷史用途。
2. 由香港承保公司或適用分銷商嘅現行產品頁打開下載區。記下**該頁實際連去嘅 PDF 最終網址**、查閱日、標題、語言、地區、承保人、渠道、級別、文件類型（保單、保障表、費率表、批註、樣本或小冊子）、版號、生效日、新單／續保／歷史範圍。VHIS 加完整認可編號、適用級別及名單入面嘅保單或費率 URL。搜索引擎、舊網址和到期頁只作定位線索。
3. 下載到臨時目錄，檢查檔案以 `%PDF-` 開頭，並可開到合理頁數。若官網阻擋、要求登入、回傳錯誤頁或只有快取，沿同一官方產品頁、同一渠道及政府認可入口查替代來源，記低查閱日同限制。通用範本無法替代指定保單。
4. 對返檔案封面、頁腳同適用範圍，先按下表登記，再逐條對文字。放入本機鏡像嘅文件要係普通檔案，站內閱讀器同 manifest 上限係 32 MiB。超限可保留相符嘅官方連結同閱讀限制。

主產品頁嘅 PDF 開唔到時，亦要開同款香港正式報價入口嘅「產品冊子」同「保單條款」。例如忠意 Bravo 報價頁連到可下載嘅 IPZ/202407 原檔，而同公司忠意乘入口連到 BPA/202407。兩份合約要核頁腳、承保人、計劃名及級別先分配到對應產品。記低報價頁同實際檔案網址，保費表依職業、級別同定價單位逐欄核對。 [忠意報價入口](https://bravo.generali.com.hk/ipa1?lang=zh)

| 比對結果 | 今輪點記 |
|---|---|
| 適用嘅官方產品入口連到同一份 PDF，下載檔逐 byte 相同 | 記「與官方當日連結相符」，寫清實際渠道、語言、級別、文件類型同查閱日。保障內容按下一節另核。 |
| 適用入口連到另一份 PDF | 先比對改動屬條款、表格、頁碼、排版定 metadata。更新已獲授權時才換鏡像，換完要重新定位引文。 |
| 公開下載用命令列回403 | 用正常瀏覽器開保險公司香港產品頁，按頁內下載原檔，再核對檔案格式、版號同 SHA-256。正常入口仍遇到登入、驗證或無法下載時，記實際結果及可查渠道。 |
| 舊官方網址仍可下載，或只確認相同 bytes | 記「已取得檔案，現行性待核」同尚欠嘅官方入口、渠道或日期。 |
| 暫時下載唔到，或未能確定同款同級 | 記「未取得」或「現行適用性待核」，保留已試網址、遇到嘅限制同下一步。 |
| 官方有明確停售公告，文件屬該歷史版本 | 記「歷史」，對清楚停售日期、渠道同邊類舊保單適用。 |

```sh
# 從 repo 根目錄。先填今次嘅本機路徑同官網下載網址。
(
  set -eu
  pdf_old="public/docs/brochures/<現有檔名>.pdf"
  pdf_official="https://<已確認嘅官方文件網址>"
  pdf_review_dir=$(mktemp -d "${TMPDIR:-/tmp}/hk-insurance-pdf.XXXXXX")
  printf 'PDF 工作目錄 %s\n' "$pdf_review_dir"
  curl -fLsS --max-time 30 --proto '=https' --proto-redir '=https' \
    -w '%{url_effective}\n' -o "$pdf_review_dir/new.pdf" "$pdf_official" > "$pdf_review_dir/final-url.txt"
  cat "$pdf_review_dir/final-url.txt"
  test "$(head -c 5 "$pdf_review_dir/new.pdf")" = '%PDF-' || {
    printf '%s\n' '下載檔缺少 PDF 檔頭，請核對官網回應。' >&2
    exit 1
  }
  LC_ALL=C pdfinfo "$pdf_review_dir/new.pdf"
  shasum -a 256 "$pdf_old" "$pdf_review_dir/new.pdf"
  if cmp -s "$pdf_old" "$pdf_review_dir/new.pdf"; then
    printf '%s\n' 'PDF bytes 相同。請記錄已核對嘅官方入口同適用範圍。'
  else
    cmp_status=$?
    test "$cmp_status" -eq 1 || exit "$cmp_status"
    pdftotext -layout "$pdf_old" "$pdf_review_dir/old.txt"
    pdftotext -layout "$pdf_review_dir/new.pdf" "$pdf_review_dir/new.txt"
    diff -u "$pdf_review_dir/old.txt" "$pdf_review_dir/new.txt" > "$pdf_review_dir/wording.diff" || {
      diff_status=$?
      test "$diff_status" -eq 1 || exit "$diff_status"
    }
    printf 'PDF bytes 有變。文字差異見 %s，另開兩份原檔對照。\n' "$pdf_review_dir/wording.diff"
  fi
)
```

`pdfinfo`、`pdftotext` 來自 Poppler。未有舊檔就先完成官網下載、身份同適用版本核對，記錄「無可比舊檔」，再處理相關條文。取得多個候選時保留每個來源頁並逐一比較，檔名近似只用來排優先次序。批量查找可由官方產品頁列出嘅下載連結開始，本地用 hash 去重，再人工確認路徑、文件性質及條款。舊嘅猜測來源腳本已停用。 [audit_and_mirror_pdfs.py](../../../scripts/audit_and_mirror_pdfs.py)

## 2. 字眼逐條對照

| 要睇 | 點查 |
|---|---|
| 版本、適用範圍、附表／批註 | 打開封面／頁腳／版次表，對日期及代碼。找修訂、批註、附件及語言優先條款，查主約同附加險關係。 |
| 保障表 | 視覺核對列名、級別列、表頭幣種、數字、符號、上標腳註同續頁。文字擷取有機會重排欄位，唔好抄隔離級別或將年限額當每程。 |
| 定義、例外、不保 | 核實包含／排除嘅否定字、前置條件、最低時數、等待／存活期、先有病、地域、活動、選購保障及例外。條文或批註改一個字但改變保障，都要記錄。 |
| 保費表 | 核實費率表日期及適用年齡、級別、付款期、幣種、地域、渠道、徵費、特惠。小冊子推廣例子應標明條件並另查正式費率表。 |
| 無字、表格亂序、圖像頁 | 用原 PDF 視覺核對。OCR 可用來定位，逐字對返原頁才作引文，睇唔清就留待核實。文字 diff 無變亦要查以圖片表示嘅表格和腳註。 |
| 純排版、封面或 metadata | 若文件身份、日期、適用範圍、條款、表格和必要頁碼不變，記「版面／metadata 有變」，毋須重寫未變嘅保障摘要。頁碼移動仍要重新定位。 |

### 一行保障或引文點樣填

1. 先記低**實體 PDF 頁碼**（第一頁＝1，按 PDF viewer 計），另記印刷頁標籤方便對照。兩者可能因封面或雙語頁而不同。`page: N` 同 PDF 支援嘅 `#page=N` 要一致。普通網頁無 PDF 頁碼時留空。
2. 抄一段足夠識別該頁嘅**短逐字原文**，對返同頁該行、級別、單位同附近腳註。摘要放 `limit`／`claim_summary`。跨頁例外用各自頁碼和獨立證據，唔拼成一句。機械核查會按 NFKC、忽略大小寫、空白及軟連字號做比對。規一化後少過 8 個字元、無可抽取文字或多處相同，要再查原頁。
3. 擺返原文限制：年齡、分項上限、單位、幣種、自負額、地區、同一事故／同一旅程、條件、排除同腳註。抽樣得到某一版某一級，只適用該版該級。
4. 更新 `coverage[].source_url/document_name/page/quote` 或 `citations[].url/document/page/quote`，同步查 `claim_field/claim_summary`、產品嘅 `source_document_version`、`review_notes` 及其他用同一文件嘅引用。保留舊值和對照記錄。
5. 只對舊版成立嘅引用應註明歷史用途。新版本用可識別嘅版本化檔名，明確更新引用與對應頁碼。無相關用途及錯誤公開嘅版本可從公開鏡像移除，確認舊版可從 Git 或審核記錄追溯，並查無其他有效引用。舊分享如因資料／文件指紋變動而顯示引用已改，應用新版分享連結。

### 高亮必須支持網站嗰一行

1. 喺產品頁抄低完整顯示文字同計劃，連同金額、比率、單位、上限、賠償觸發條件同例外對照 PDF。要睇高亮範圍實際罩住邊段，亦要睇同一表嘅欄頭同腳註。只係項目標題、同頁另一列、續保價錢或另一個級別，都先記待核。小冊子可核保障表個別數字，賠償百分比表同例外可能在獨立保單合約。
2. 有頁碼但冇高亮，先睇 `/data-quality?product=<ID>` 同 [審核 JSON](../../../public/data/evidence-audit.json) 嘅相應列。遇到 `not-found`，開同一份 PDF 搜原文片段，再視覺核對新頁碼；跨頁或掃描頁可以用文字擷取／OCR 找位置，再對返原檔。找中其他頁只係候選。只有原文支持網站摘要、版次同範圍清楚，先更正頁碼或摘錄。多次命中用同頁具辨識度嘅上下文；證據分開在兩份文件時，清楚分開摘要及來源，逐條核對。
3. 喺 [catalogue](../../../public/data/insurance-data.json) 填好相同條款嘅來源、實體頁、逐字引文和摘要。主要條款／不保嘅 `citations[].claim_field` 對應 `key_terms`／`exclusions`，`claim_summary` 要同產品頁當行文字一致。[引文選擇規則](../../../src/components/product/citation/clause-source.ts) 會將來源未能對上的行帶去同一款產品嘅來源清單，並顯示待核。
4. 有直接證據先在 [高亮核對記錄](../../../public/data/pdf-reviewed-excerpts.json) 登記。先確認鏡像指紋已生成，再用下面指令查正確 `reviewKey`。用產品 ID 為第一層鍵、`reviewKey` 為第二層鍵，填 `source`（官方文件網址）、`scope`（適用市場、文件、級別及覆核範圍）同 `checked_at`（實際查閱日）。摘要、級別、引文、頁碼、文件版本或鏡像 bytes 有變，就用新證據重新核對，移除舊鍵。維護檢查會抓失效嘅核對記錄及非唯一文字命中。
5. 同一頁嘅證據若散落喺兩個位置，例如活動條款同深度限制，可喺核對記錄用 `highlight_segments` 列出要標示嘅逐字段落。逐段確認屬同一項保障，並喺完整引文同指定頁唯一出現。實測產品頁、分類表格抽屜同 PDF 中心，確認夾喺中間嘅保費、其他保障或其他損傷項目無被標示。

```sh
node --experimental-strip-types scripts/check_pdf_excerpts.mjs --ref travel-fwd coverage 1
```

例子可開 FWD 回港後覆診，核對意外與疾病兩個百分比和治療限額都有落在指定摘錄。AIA 意外身故及斷肢要分清香港小冊子保障額同合約內各項損傷嘅賠償百分比。 [FWD 官方資料](https://www.fwd.com.hk/online-insurance/mytravel-insurance/) · [AIA 保單合約](https://www.aia.com.hk/content/dam/hk-ecom/en/pdf/provisions/xtra_protect.pdf)

## 3. 版本證據、重建及檢查

在 [pdf-version-evidence.json](../../review/pdf-version-evidence.json) 用 `/docs/brochures/<檔名>.pdf` 作鍵。`source_url` 係官方產品頁或認可名單，`document_url` 係下載所得嘅最終 PDF 網址。`scope` 記渠道、語言、級別、文件類型同已確認嘅適用期。`sha256` 係對上嘅本機檔案指紋，`checked_at` 係實際查閱日。按上述結果揀 `status`。

- `matches-current-official-link` 只記該查閱日及範圍內嘅官方連結同檔案相符。 官網可以提早發布下一年度保障表，例如保柏 VTop 2027年1月1日版。分開記查閱日、版號同適用日；比較現行保障用對應版本，新版原文標明起用日。
- `historical-product-withdrawn` 要有停售證據。無法提供現行 `document_url` 時保留空字串。
- 其他結果寫入本輪版本清單，參考 [上輪 CSV](../../review/2026-12-03-pdf-version-register.csv)。生成審核表會維持 `unverified`。改咗檔案 bytes 要重新核實，再寫入新 SHA-256。

### 已更新資料後重建

兩個工具環境分開準備。證據審核用 Python 3.12 和 PyMuPDF 1.26.7，與 [證據審核 CI](../../../.github/workflows/evidence-audit.yml) 一致。另用批量引文工具時，按 [curation-requirements.txt](../../../scripts/curation-requirements.txt) 開獨立 Python 3.12 環境，執行 [引文 CI](../../../.github/workflows/citation-curation.yml) 嘅測試。 [引文工具操作](../../review/citation-ingestion-safety.md)

先從 repo 根目錄準備審核用 Python。若 Python 3.12 無喺 PATH，要用該版本嘅實際執行檔路徑。

```sh
pdf_audit_venv=$(mktemp -d "${TMPDIR:-/tmp}/hk-insurance-python.XXXXXX")
python3.12 -m venv "$pdf_audit_venv" &&
  "$pdf_audit_venv/bin/python" -m pip install 'PyMuPDF==1.26.7'
```

本機 PDF 檔名、集合或 bytes 有改時，先重建 manifest。

```sh
node scripts/build_pdf_manifest.mjs
```

catalogue（包括格式）、鏡像或版本證據有改，就用實際香港審核日重建下面兩份衍生檔。先換掉 `YYYY-MM-DD`。

```sh
PYTHONDONTWRITEBYTECODE=1 "$pdf_audit_venv/bin/python" scripts/audit_evidence.py --as-of YYYY-MM-DD &&
  node scripts/build_pdf_manifest.mjs --check &&
  npm run check:maintenance
```

審核腳本覆寫 [evidence-audit.json](../../../public/data/evidence-audit.json) 同 [05-evidence-audit.md](../../review/05-evidence-audit.md)。對照生成前後差異。按產品查 JSON 嘅 `products[].entries`，按檔名查 `documents[]` 嘅 SHA-256、版本狀態及證據。網站 `/data-quality` 可搜產品和查看逐項摘錄狀態；每份 PDF 嘅指紋、查閱日同版本證據喺 JSON 同上輪版本清單。

| 機械結果 | 跟進 |
|---|---|
| `literal-match` | 原句喺指定本機頁出現一次。人手再核承保範圍、欄位、腳註及適用版本。 |
| `not-found`、`ambiguous`、`no-quote`、`invalid-or-missing-page` | 重新開 PDF，按實體頁核對原句、上下文同頁錨。 |
| `no-text`、`unreadable-pdf`、`missing-mirror` | 先查檔案、路徑同可讀性。掃描頁可用 OCR 定位，再逐字對原圖。 |
| `missing-source`、`external-only` | 找對應官方來源，或用瀏覽器打開已列嘅外站，按版本及條款核對。 |
| `quote-reused-for-different-benefits` | 呢個係獨立旗標。每條保障要對返各自適用原句，即使文字命中都要覆核。 |

原頁係掃描、文字層缺漏，或者表格文字層按欄擷取而費率需要按列對照，並且結果為 `no-text` 或 `not-found` 時，可用已人手覆核嘅 `scan_regions`。保留官方 PDF 原始位元及原有效證據鍵，逐字對原頁後寫入摘錄。每個框只包相應字行或表格欄位。年齡格同相應級別保費分開框，確認旁邊級別同其他年齡無入框。使用 PDF 閱讀器所顯示頁面裁切範圍，由左上角起以 0 至 1 嘅比例記錄 `x`、`y`、`width`、`height`。OCR 只供找位置，原句同範圍要睇原圖確認。新版 PDF 要重做位置核對。驗收時由產品入 PDF 中心，核對跳頁、縮放同返回引用頁後框仍蓋著同一行文字。

### 只重現現有審核結果

用上面已準備好嘅 Python 環境，讀現有 `audited_at`，喺臨時目錄比對兩份輸出。成功時兩個 `cmp` 都無輸出。此步用現有 catalogue、PDF 同版本證據重現機械結果。

```sh
(
  set -eu
  audit_copy=$(mktemp -d "${TMPDIR:-/tmp}/hk-insurance-audit.XXXXXX")
  mkdir -p "$audit_copy/public/data" "$audit_copy/public/docs" "$audit_copy/docs/review"
  cp public/data/insurance-data.json "$audit_copy/public/data/"
  cp docs/review/pdf-version-evidence.json "$audit_copy/docs/review/"
  ln -s "$PWD/public/docs/brochures" "$audit_copy/public/docs/brochures"
  PYTHONDONTWRITEBYTECODE=1 "$pdf_audit_venv/bin/python" - "$audit_copy" <<'PYCODE'
import json
import sys
from pathlib import Path
from scripts.audit_evidence import build

recorded = json.loads(Path("public/data/evidence-audit.json").read_text())
build(Path(sys.argv[1]), recorded["audited_at"])
PYCODE
  cmp public/data/evidence-audit.json "$audit_copy/public/data/evidence-audit.json"
  cmp docs/review/05-evidence-audit.md "$audit_copy/docs/review/05-evidence-audit.md"
)
```

### 最後喺網站點驗收

- 開每個改動產品、相關比較及 `/documents`，核對產品、文件名、實體頁、前後頁、跳頁、高亮，同「鏡像原檔」或「官方來源網站」實際開向邊度。資料有頁碼時，網站會為路徑以 `.pdf` 結尾嘅外站連結帶上相應頁錨。其他下載入口按實際開檔行為測試，無自動定位就人手翻到實體頁。
- 用桌面和手機寬度測引用、縮放、翻頁同鍵盤返回。空引文、搵唔到或舊引用要有相符提示。即使 viewer 顯示第 1 頁，都要確認真係讀到目標原文。若見到 PDF 載入錯誤，記低瀏覽器版本及錯誤字句，再用「鏡像原檔」或「官方來源網站」手動核對，兩種結果分開記。
- [Browser CI](../../../.github/workflows/browser-review.yml) 包含 PDF 打開、定位及故障 fixture。`scripts/browser_pdf_review.mjs` 和 `scripts/browser_pdf_integrity_review.mjs` 測 fixture 嘅縮放、翻頁、舊引用、替換檔案時拒載及復原。另要實際點開本輪每份改動的來源。
- 喺產品頁逐點改動嘅保障、主要條款及不保。確認引用去啱產品、同一行同頁碼，清單換項目會更新選中狀態。高亮要喺打開後可見，桌面同手機各試；手動翻到其他頁時舊高亮要清走，返回引用頁時要重新定位。對照至少一個有核對記錄、一個未有對應來源、一個只有外部 PDF、一條受版本變動影響嘅舊連結。
- 要宣稱正式站已修復，先喺實際正式網址確認 Build／資料快照同本機成品相符，再重做抽屜、PDF 中心、外部頁錨同代表知名錯配案例。記低測試到嘅產品及引用數，分開記「開到 PDF」、「有高亮」同「高亮支持摘要」。
- 本輪報告記低查閱日、前後檔名、來源頁、下載 URL、前後 hash、頁碼重對清單、條款／金額修訂、未能確認項目及驗收結果。HTML 200、hash 一致、字句命中同 browser pass 各自支持唔同嘅結論。
