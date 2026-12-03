# 香港保險產品、保單同 PDF 更新手冊

由 repo 根目錄開始。只講「check update」時，按目前全庫嘅產品、PDF 鏡像及相關網站展示做核查。指定公司、產品、類別或文件，就查指定範圍及其他引用同一份證據嘅記錄。核查交付前後差異及待核事項；已要求更正或更新時，再按證據修改本地資料。發佈權限見 [AGENTS.md](../../AGENTS.md)。

- 想知上次改過咩、實際點樣查，睇 [網站改動及核查交接](../review/2026-12-03-insurance-update-handover.md)。
- 想繼續補齊未有高亮嘅產品，睇 [最新逐款結果及未完成原因](../review/2026-12-04-policy-highlights-round-23.md)。上一輪見 [Build 20261204.10 核對紀錄](../review/2026-12-04-policy-highlights-round-22.md)。
- 逐份文件操作，包括版本、實體頁碼、逐字引文、OCR 同 PDF 中心實測，睇 [PDF 及引文操作](workflows/update-pdf-terms-and-quotes.md)。
- 有關報價及優惠、停賣或新增產品，睇 [維護入口](README.md) 下面嘅專項流程。

## 開工到交付

| 階段 | 完成後應該見到 |
|---|---|
| 1. 定範圍 | 以今次 checkout 為準嘅產品 ID、PDF 檔案、Git 基底及資料雜湊。全庫與指定範圍分開計。 |
| 2. 比官方資料 | 每份文件已對身份、適用版本及日期。每項需更新嘅主張有相符條款、費率表或公告作依據。 |
| 3. 記結果 | 各自列出已核無變、已核有變、歷史、待核及不適用。待核要有具體原因；部分已核就寫明覆蓋邊幾欄。 |
| 4. 驗收及交接 | 有改動就檢查受影響嘅頁面及生成檔。交接附證據、實際分母、改動前後值和測試結果。 |

如改到保障摘要、主要條款、不保或 PDF，逐條跟 [高亮證據及網站驗收](workflows/update-pdf-terms-and-quotes.md#高亮必須支持網站嗰一行) 檢查原文範圍、頁碼、已核對摘錄記錄同待核入口。

## 1. 建立本輪清單

1. 記下 Git 基底、已暫存及未暫存改動、香港查閱日期、站內 Build 和資料 SHA-256。用今次工作樹嘅資料做前值，避免早一輪未提交嘅修訂被算入今輪。舊報告和正式網站可能係其他快照。
2. 從 [產品 catalogue](../../public/data/insurance-data.json) 列出 `id`、公司、類別、產品、版本和 `record_status`，從 [PDF 目錄](../../public/docs/brochures/) 列出每個檔名，再對照 [PDF 版本證據](../review/pdf-version-evidence.json)。全庫要包括未標狀態嘅產品同未掛到產品頁嘅本機 PDF；只查「未核實」時，亦要列出狀態缺失嘅記錄，避免漏算。已確認嘅歷史文件查歷史標記、版號、原來適用範圍同公開入口即可。
3. 翻 [產品核查清單](../review/2026-12-03-product-verification-register.csv) 和 [PDF 版本清單](../review/2026-12-03-pdf-version-register.csv) 取上輪線索，再按今次資料清單建新表。優先查高流量、可投保連結、到期優惠、錯地區、錯級別、無來源嘅高保額或「全數賠償」、同一引文多處重用。除特別指定排序外，最後要交代所有範圍內條目。
4. 分開記錄 **網址可達、產品與渠道相符、文件版本相符、個別條款有證據、保費／優惠適用、新單／續保狀態**。每個欄目可填 `未查`、`已核相同`、`已核有變`、`歷史`、`資料互相矛盾`、`未取得` 或 `不適用（附理由）`。已嘗試但搵唔到來源同未查係兩個結果。

以下指令用 `jq` 產生可排序嘅初始清單。沒有 `jq` 時可直接從上述 JSON 同 PDF 目錄記錄相同欄位。執行後記低最後一行嘅目錄，用同一目錄保存當輪前值同暫存證據。

```sh
review_dir=$(mktemp -d "${TMPDIR:-/tmp}/hk-insurance-update.XXXXXX")
git status --short
git rev-parse HEAD
git diff --name-status HEAD
rg 'export const BUILD_(NUMBER|DATE)' src/lib/version.ts
TZ=Asia/Hong_Kong date +%F
cp public/data/insurance-data.json "$review_dir/catalogue.before.json"
shasum -a 256 "$review_dir/catalogue.before.json"
{
  printf 'id\t類別\t公司\t產品\t記錄狀態\t文件版本\n'
  jq -r '.products[] | [.id, .category, .insurer, .product_name_zh, (.record_status // "未標"), (.source_document_version // "")] | @tsv' \
    "$review_dir/catalogue.before.json"
} > "$review_dir/products.tsv"
find public/docs/brochures -type f -name '*.pdf' -print | LC_ALL=C sort > "$review_dir/pdfs.txt"
printf '本輪工作目錄：%s\n' "$review_dir"
```

## 2. 去邊度搵、點樣確定有冇變

| 先後 | 去邊度 | 要留低咩 |
|---|---|---|
| 1 | 本站產品頁嘅「官方資料來源」、catalogue 嘅 `source_urls` 同上輪逐項報告 | 原網址、由邊個產品／欄位引用、上輪查閱日和舊版號 |
| 2 | 香港承保公司嘅個別產品頁 → 文件下載、policy wording、schedule of benefits、premium table、重要資料、批註、停售／續保公告 | 官方產品頁、實際 PDF 最終網址、版號、生效日、文件用途及適用人群。產品頁連結去正式 CDN 可以作出處；要保留兩個網址 |
| 3 | 僅該渠道售賣時，對照銀行、經紀、代理或合作商之香港產品頁及承保人文件。直銷、經紀、HKBN、銀行、單次、全年等分開 | 分銷商、承保人、銷售／續保資格、產品／版本代碼及發售渠道 |
| 4 | VHIS 到 [政府認可產品入口](https://www.vhis.gov.hk/en/consumer_corner/list-plans.html)、[標準計劃 CSV](https://www.vhis.gov.hk/public/data/standard-plans.csv)、[靈活計劃 CSV](https://www.vhis.gov.hk/public/data/flexi-plans.csv)；公司牌照有疑問才查保監局名單 | 完整認可編號及級別、版本末段、日期、備註、保單及保費文件網址；政府認可、保險公司仍接新單、同舊保單適用版本需各自核實 |
| 5 | 無明確入口，用「公司＋完整中／英產品名＋Hong Kong＋policy wording／條款／版號」搜尋，限定官方網域。頁面由 JavaScript 載入時用正常瀏覽器打開文件下載區 | 由原頁跟下載連結。只找到快取、舊報價頁或首頁，或者遇到登入要求、阻擋、404、超時，就記低限制同試過嘅其他入口。 |

有全庫或多公司工作時，可先跑一次只讀來源掃描。只查一款可以直接打開官方產品頁。輸出預設在 `artifacts/official-sources/<UTC時間>/`，或者用 `--output` 指定新目錄。按有無上一輪嘅 `report.json`，揀下面其中一個做法。

```sh
npm run audit:sources -- --output "$review_dir/source-scan"
```

有上一輪掃描報告就加入比較，先換成實際路徑。

```sh
npm run audit:sources -- --output "$review_dir/source-scan" --baseline "/實際路徑/report.json"
```

讀 `report.json`／`review.md` 嘅 HTTP 狀態、轉址、soft 404、雜湊同截取文字。`changed_fields` 只標前後同一 URL 而兩邊都有值嘅差異。網址增減、截斷、第一次見或之前讀唔到嘅資料要另對兩輪 URL 清單；空白 `changed_fields` 留待人手確認。`--baseline` 用掃描的 `report.json`，即有 `results` 的版本。

掃描只讀現有 HTTPS 入口，每份回應 2 MB 上限。新產品頁、完整 PDF、本機鏡像、`promo.source_url` 同文字語義要另外查。hash 不同先睇係條款、排版定 metadata 改咗；hash 相同仍要核實官方入口、產品及用途。讀唔到就記實際嘗試，唔好改用類似產品補位。

## 3. 每個產品必查項目

先確定同一 **香港地區＋承保公司＋產品＋渠道＋計劃級別／版本＋適用日期**，再逐項把舊網站值與文件表格、條文、定義及腳註擺埋對。保單、保障表、補充批註同宣傳冊用途不同；完整條款、正式批註及相應保費表用來核對各自欄位。來源有矛盾時記低兩邊嘅範圍同差異，暫停將有爭議數字當作現行。

| 欄目 | 實際核對 | 資料位置 |
|---|---|---|
| 產品身份及銷售 | 中英文名、承保人、品牌／分銷商、香港版、級別、單次／全年／主約／附加、公司是否接新單、續保／停售日期和影響渠道 | `id`、`category`、`insurer`／`insurer_zh`、`product_name`／`product_name_zh`、`plan_tiers`、`record_status`、`review_notes` |
| 保障表 | 每項嘅原文標題、最高額度／分項限額、幣種、每次／每程／每年／終身、自負額、共同保險、等候期、年齡、地域、觸發及例外，同一合計額有冇分開用 | `coverage[].item`、`limit`、`source_url`、`document_name`、`page`、`quote` |
| 主要條款、不保及定義 | 保單定義、何時生效、受保資格、等待期、既有病症、地域／活動、賠償時點、續保、批註例外。用「明確不保／有條件／本輪未能核實」貼近原證據 | `key_terms`、`exclusions`、`citations[]` 嘅 `claim_field`、`claim_summary`、`document`、`page`、`quote`、`url` |
| 基本／參考保費 | 選定相同級別、年齡算法、性別／吸煙狀況、保額、房型、自負額、地域、日數和付款期；記低徵費、附加保費、報價日或保費表生效日。官網只提供實時計算，或者冊子金額表未註明繳付頻率時，保留要報價嘅狀態。歷史推廣例子按當時條件另記 | `premium_available`、`premium_range`、`premium_notes`。舊 `original_price`／`discounted_price` 未有同一基準時不可作現行價錢或排名 |
| 優惠 | 官網條款頁核對起訖、香港時間、渠道、對象、指定產品、是否只限第一年／指定保費、代碼及例外。公開條款有效同優惠仲顯示分別實測 | `promo` 內 `valid_from`、`valid_until`、`reviewed_at`、`source_url`、`conditions`、`code`、`buy_url` |
| 投保及文件連結 | 點開相符產品入口和下載，確認無跳錯地區／產品／渠道或假404。確定失效後按需要停用，逐一查 `official_buy_url` 和可作回退嘅 `promo.buy_url`，若兩者都無適用入口則一併停用 | `official_buy_url`、`promo.buy_url`、`source_urls`、`documents_found` |
| 版本、行程搜尋條件 | 登記保單／費率表各自日期和版號，旅保有證據才填單次／全年、地區或必要條件 | `source_document_version`、`last_verified_at`、`review_notes`、`trip_type`、`destination_scope` |
| 網站描述及例子 | 追蹤產品卡、比較欄、指南、FAQ、首頁或「關於」引用嘅保額、保費、資格、數字、例子同更新日期。改動嘅事實要沿資料來源查到各個呈現位置，固定文案有受影響先更新 | 搜產品 ID、中英文名、變動數字或簡稱，對照 [網站驗收矩陣](../review/2026-12-03-insurance-update-handover.md#2-網站逐個位置) |

資料型別見 [insurance.ts](../../src/types/insurance.ts)。缺項保留未知，金額唔填 0。`record_status: active` 表示網站收錄中，銷售狀態仍要查；只核過部分欄目就記 `review_notes`，有逐項覆核可用 `coverage[].reviewed_at`／`review_scope`（按實際資料填），唔刷新整款嘅 `last_verified_at` 或全庫日期。文件生效日、查閱日、資料快照 `generated_at` 同程式 Build 日期分開。更新產品名時保留穩定 ID，避免舊收藏、分享網址和歷史引用斷開。

更新時留舊值、理由及依據。舊費率表不適用就同步處理 `premium_range` 和可被介面解析嘅 `premium_notes`，單改 `premium_available` 可能仲顯示舊表。優惠另查香港起訖、覆核日是否在優惠期內、距今是否超過 31 日，同埋來源及適用條件；實際展示門檻見 [premium-display.ts](../../src/lib/premium-display.ts)。有條件、未列明或局部不保仍保留用戶查問嘅位置。旅保「一定要有」只喺單一級別、整項明確排除、原文與頁碼及覆核日期齊備時排除，實際文字對應見 [travel-priorities.ts](../../src/lib/travel-priorities.ts)。

### 產品總覽同個別級別點對

1. 先睇欄標題同入口範圍。產品總覽及跨產品比較可以列各級差異，同一格相同文字列一次，保留適用級別、保障名稱及條件。站內同款級別表、指定級別產品頁同保費排序卡，要逐格確認只顯示對應嘅保障、保費同描述。
2. 對返保單及保費表欄頭，區分級別、渠道、單次／全年、選購保障、年齡、自付額、繳費期同幣種。只有原文清楚標籤，或者欄頭順序同數量都對得上，先拆入個別級別。遇合併欄格，用 PDF 原頁畫面確認共用值覆蓋邊幾個級別。保單內另收費嘅自選保障要標喺相應保障行同報價條件。只有官方確實列為獨立計劃或級別，先加到 `plan_tiers`。改動級別定義後，重新核對已登記 PDF 摘錄嘅適用範圍。全產品起價、價錢範圍或未列級別嘅數字留喺總覽。無法確定就標該級未列明。明確不適用要保留。
3. 用同一產品兩至三個級別開桌面同手機。先睇總覽，再選一級或者開級別連結，查產品頁頭、重點一覽、保障／保費、條款及不保，再睇保費排序卡展開內容。至少驗一個數字有年齡分界、一個只適用單次／全年、一個欠該級資料。VHIS 每列按完整認可編號對費率，站內系列介紹用產品總覽入口。再開跨產品比較，查有重複原文時合併後仍保留所有適用級別和來源。 [級別資料範圍規則](../../src/lib/plan-scope.ts) · [級別回歸測試](../../tests/plan-scope.test.mjs)

### 各類特別要睇

| 類別 | 額外對照 |
|---|---|
| [旅遊](categories/01-travel.md) | 單次／全年、旅程長度、地區、長者、醫療、行李及手機、延誤、運動、退團原因、自負額、地區／單位保費 |
| [醫療／VHIS](categories/02-medical.md) | 標準與靈活、完整認可號碼、病房、手術等級、未診斷／已披露既有病症、年齡及自付額、合資格保費表 |
| [高端醫療](categories/03-high-end-medical.md) | 年度／終身限額、國家和網絡限制、病房、自付額、全額賠償條件、預先批核 |
| [補充醫療](categories/04-top-up-medical.md) | 是否需主約、開始賠償門檻、共同保險、不同保障項目有冇分項及扣除 |
| [人壽](categories/05-life.md) | 保障年期、保額、死亡／續保、年齡、吸煙狀態、投保金額、冷靜期資料 |
| [危疾](categories/06-critical-illness.md) | 病種定義、嚴重程度、等待／存活期、多重賠償及間距，不把疾病數當保額 |
| [意外](categories/07-accident.md) | 職業級別、意外定義、醫療 vs 身故／傷殘分項、運動及地域、香港／澳門分開 |
| [家居](categories/08-home.md) | 住戶／業主／出租、樓齡、面積、每宗限額、貴重物品和第三者責任 |
| [寵物](categories/09-pet.md) | 物種年齡、續保、既有／先天／遺傳、每年限額、每項或每次、墊底費 |
| [汽車](categories/10-motor.md) | 第三者與全保、司機／用途限制、免賠、自負額、折扣及跨境版本 |
| [家傭](categories/11-domestic-helper.md) | 僱員補償、醫療和送返、替補／重新聘用條件、一年或兩年、續保 |

### VHIS 資料檔另查

政府標準計劃摘要嘅日期可能比個別新費率表舊。下載當前 CSV 到獨立目錄，對照 [vhis-plans.json](../../public/data/vhis-plans.json) 和 [vhis-premiums.json](../../public/data/vhis-premiums.json)，逐完整編號和級別比對保單、費率表網址、日期、備註和撤回狀態。計劃總數相同都要睇認可編號末段及續保備註，匯總的產品狀態不足以判斷某級別。再下載適用費率 PDF，逐列核對變動級別、年齡邊界和代表性例子。最近生日／下次生日計齡、入保年齡、月繳／年繳和不適用列要分開，不能用乘 12 補造年繳價。留意 [標準覆核資料](../../public/data/vhis-premium-overrides.json) 和 [靈活覆核資料](../../public/data/vhis-flexi-premium-overrides.json)。靈活備援值綁定政府文件網址與完整 SHA-256，來源改了就重新對表。

`scripts/build_vhis.py` 直接跑會重建部分既有 catalogue 記錄，舊斷言亦可能在寫檔後才失敗。在工作目錄以外建立候選，先用政府 CSV 比對。需要用 Python 產生候選時，可從 [build_vhis.py](../../scripts/build_vhis.py) 匯入 `download_all`、`read_csv_rows`、`build_registry` 等既有函數，候選輸出寫在隔離位置，核對欄位後才合入。實際重建費率時在隔離副本先跑 [標準保費 builder](../../scripts/build_vhis_premiums.py)，再跑 [靈活保費 builder](../../scripts/build_vhis_flexi_premiums.py)；先檢查下載、覆核、失敗輸出及同原本 JSON 差異。標準 builder 會覆寫綜合費率檔案，單獨執行可能清走 flexi；`--skip-download` 只用於已存檔重現。任何失敗都先檢查檔案有冇已被部分寫入，唔好直接同步。

以下會建立可比較嘅 VHIS 名單候選檔，現有 catalogue 同正式 JSON 保持原樣：

```sh
(
  set -eu
  vhis_review_dir=$(mktemp -d "${TMPDIR:-/tmp}/hk-insurance-vhis.XXXXXX")
  printf 'VHIS 工作目錄 %s\n' "$vhis_review_dir"
  curl -fLsS --max-time 30 https://www.vhis.gov.hk/public/data/standard-plans.csv -o "$vhis_review_dir/standard-plans.csv"
  curl -fLsS --max-time 30 https://www.vhis.gov.hk/public/data/flexi-plans.csv -o "$vhis_review_dir/flexi-plans.csv"
  PYTHONDONTWRITEBYTECODE=1 PYTHONPATH=scripts python3 - "$vhis_review_dir" <<'PYCODE'
import json
import sys
from pathlib import Path
from build_vhis import build_registry, read_csv_rows

work = Path(sys.argv[1])
registry = build_registry(
    read_csv_rows(work / "standard-plans.csv"),
    read_csv_rows(work / "flexi-plans.csv"),
)
(work / "vhis-plans.json").write_text(
    json.dumps(registry, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
)
PYCODE
  diff -u public/data/vhis-plans.json "$vhis_review_dir/vhis-plans.json" > "$vhis_review_dir/vhis-plans.diff" || {
    diff_status=$?
    test "$diff_status" -eq 1 || exit "$diff_status"
  }
  printf '名單差異見 %s\n' "$vhis_review_dir/vhis-plans.diff"
)
```

如果差異只見到 `fetched_at`，代表候選名單同站內名單嘅其他欄位相同。費率要另開個別正式費率表核對，可由認可入口和政府匯總表入手。 [男性標準費率摘要](https://www.vhis.gov.hk/doc/en/information_centre/Standard_Plan_Premium_Summary_Male.xlsx) · [女性標準費率摘要](https://www.vhis.gov.hk/doc/en/information_centre/Standard_Plan_Premium_Summary_Female.xlsx)

## 4. 邊啲平時可以略過

- 日常資料更新可略過設計、插畫、動畫、SEO、技術依賴、無關法律指南和未用元件嘅重做。改動數據流、UI、法例／指南或依賴時，再加對應測試。網站由共用資料載入，產品資料變要抽查呈現；觸及排序或搜尋規則時，逐項查相關用家路徑。
- 已確認同一適用官方版本且所有相關欄目有可重現覆核、PDF bytes 和條文都相同，記「重查相同」可沿用舊結論。未知、只有來源網址、只有字句命中嘅欄目仍然要查。封面、目錄、頁底裝飾同純排版只在確認版本或頁碼／引文受影響時詳細比；修訂記錄、章節、表頭、腳註、批註、限額及例外一定要睇。
- 只作文件核對或產品資料更新，毋須登入、索取個人資料、填投保申請、送表、申請實時核保或提交個人報價。本地驗收用非個人例子和公開來源。正式站和部署有獨立範圍。

## 5. 寫入、測試、留底

1. 已有授權更新時，按 [PDF 操作](workflows/update-pdf-terms-and-quotes.md) 校對文件及引文。逐條對今輪前值（如 `$review_dir/catalogue.before.json`）同新值，留意其他產品有冇用同一份改動文件；同步檢查 `git diff` 有無碰到無關工作。改咗資料、鏡像或版本證據就按 PDF 手冊重建相應檔案，同步 [AGENTS.md](../../AGENTS.md) 嘅版本要求。
2. 用 Node 22 及 `npm ci` 鎖定依賴。資料／PDF 更新先跑 `npm run check:maintenance`、`node scripts/build_pdf_manifest.mjs --check`、`git diff --check` 同本機 `npm run build`；改資料邏輯、搜尋、排序或 UI，再按影響範圍跑 `npm test`、`npm run lint -- --max-warnings=0` 及 `npm run test:filters`。證據審核和引文工具用不同 Python 依賴，跟 PDF 手冊分開執行。記清楚通過、失敗及未跑。
3. 用桌面及手機寬度開變更產品同相關類別、比較、文件中心或資料核查；涉及旅保、VHIS、公司、搜尋、收藏就按 [網站驗收矩陣](../review/2026-12-03-insurance-update-handover.md#2-網站逐個位置) 重走。睇實際頁面保留付費期、計劃、年齡、例外及原文，相關分享重新開啟會落到啱嘅位置或提示引用已改。記錄瀏覽器版本、route、真機或 viewport、結果及錯誤畫面。
4. 新增本輪帶日期嘅報告。寫實際分母、已核有變數目、已核無變數目、更新記錄數，另列待核／未查。PDF 版本、產品欄位同網站載入係獨立驗收。附安全可共用嘅來源、查閱日期、前後差異、測試命令和結果。未解決項目更新 [問題登記](../review/problem-register-2026-09-06.md)，寫下一步或需要取得嘅正式文件。

### 可複製嘅逐項記錄

| 產品 ID／PDF | 市場／渠道／級別／文件性質 | 欄目或頁碼 | 舊值 → 核實的新值 | 官方產品頁及 PDF | 版號、實體頁、短引文和條件 | 查閱／生效日期 | 結果及尚欠 |
|---|---|---|---|---|---|---|---|
| 實際 ID 或檔名 | HK／指定渠道／指定級別 | 例如保額、費率或全文版號 | 實際變動或待核 | 至少保留官方入口及實際文件網址 | 見 PDF 操作 | 分開記錄 | 誰適用、證據限制、下一步 |
