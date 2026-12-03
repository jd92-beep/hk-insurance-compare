# 2026-12-03 保單條款高亮跟進

今輪接住 [上次 111 款清單](2026-12-03-unreviewed-highlights-register.csv)，以 `49bfa8e23549c30705544c70d3992db40bbb9f8f`（Build `20261203.08`）做前值。先查已有候選嘅 90 款，再核對其餘 21 款嘅入口同歷史狀態。每款查過嘅網址、下載結果、已建立嘅高亮及待查原因在 [逐款結果 CSV](2026-12-03-policy-highlights-followup.csv)。候選文件可以用嚟繼續核對，已核實嘅原文以 `verified_official_pdfs` 同 `verified_scope` 為準。

## 高亮同網站資料

截至 Build `20261203.10`，優先清單有 49 款新增高亮，其餘 21 款之中有 1 款新增高亮。合共 50 款、228 處，其中 139 處保障、30 處主要條款、59 處不保事項。部分產品只取得香港官網小冊子，報告會寫明文件類型。涵蓋範圍只計入本輪已定位嘅條文、保單版本及級別。

| 產品 | 更正或已核對範圍 | 原文 |
|---|---|---|
| 蘇黎世定期壽險 | 自殺條款以繕發或復效較遲者起計兩年，符合條款時退還已繳總保費而不計利息。 | [保單實體第 9 頁](https://edge.sitecorecloud.io/zurichinsurf8c0-zwpshared-prod-d824/media/project/zurich-headless/hongkong/docs/individuals/life-insurance/zurich-term-life-insurance-plan/policy-provision-tc.pdf#page=9) |
| 中銀人壽非凡守護 | `F00057-01-000-02` 在美國嘅基本保障按標準計劃相應限額，額外保障及當地身體檢查不保。 | [政府認可保單實體第 40 頁](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00057/F00057-01-000-02-PlanDoc-c.pdf#page=40) |
| 恒生安達旅遊綜合保障 | 指定單次旅程保單可在符合警示與投保時限下賠合資格取消損失。潛水上限及須持證或由合資格導師陪同嘅條件逐項對返條款。 | [單次旅程官方產品入口](https://www.hangseng.com/zh-cn/personal/insurance-mpf/travel-ins/travelsure/) |
| 滙豐旅遊萬全保 | 報告分開大灣區、亞洲及全球基本／標準方案嘅意外和醫療限額；標準方案醫療及其他費用每人每旅程上限 HK$5,000,000。 | [香港官方保單及保障下載入口](https://www.hsbc.com.hk/insurance/products/travel/coverage/) |
| 安達 TravelWell | 從官方 edocs 取回單次及全年保單，兩份英文正文均印行於 08/2025。單次廣東及澳門計劃無回港覆診保障，其他指定單次計劃按返港 90 日或用盡保額較早者；全年另列三個保障額。 | [單次保單](https://edocs.chubbtravelinsurance.com/app/documents/alias/HKTPS_PW_EN/download#page=12)、[全年保單](https://edocs.chubbtravelinsurance.com/app/documents/alias/HKTPA_PW/download#page=3) |
| 忠意旅程安心 | 在官方投保文件庫取得 BTJ/202505，核實單次／全年旅程上限及不同保障判斷已有病症嘅時點。 | [香港保單實體第 2 頁](https://repository.generali.com.hk/bravo/short/p/share_files/Product_provision/Product_Provision_Generali_Travel_Policy_Insurance_Policy_zh.pdf#page=2) |
| 保泰粉紅自願醫保 | 普通、半私家及私家房三份零自付費認可版本分開列年度同終身限額；各自不保事項亦分開引用。 | [香港自願醫保計劃名單](https://www.vhis.gov.hk/en/consumer_corner/list-plans.html) |

## 仍須查嘅產品及條款

優先 90 款中 41 款仍未建立已核對高亮，其中 24 款有可讀候選未完成逐條比對。其餘 21 款中有 20 款未建立高亮，當中 5 款係停賣或封存紀錄。CSV 逐款保留入口及原因。已新增高亮嘅 50 款，其餘未引用保障、限額、批註或保費仍按對應文件核對。

- `有可讀候選，條款待查` 由已下載嘅文件開始，先核產品、版本、級別，再逐欄比對網站。
- `未建立高亮`、`欠正式保單來源` 或 `下載或版本待查` 睇 `pending_or_blocker`、`document_candidates` 同 `download_issues`。例如大新 Personal Protector 保單回覆 403，保柏 CarePro 回覆網頁，忠意家傭合約已定位版本但未取得可下載原檔。
- 停賣或封存產品跟當時版本查歷史，現行同名產品須核實後先可以連到有關紀錄。

## 重做同驗收

1. 由 [更新手冊](../maintenance/check-insurance-updates.md) 記錄原 Build、產品識別碼及舊資料。由香港官網產品頁、投保頁或官方認可名單找下載，核對承保人、銷售渠道、方案、適用期及批註。銀行頁只引用該渠道正式承保文件。
2. 逐個網站比較欄及詳情段落查保障額、幣值、每宗／每年計法、分項限額、受保對象、等候期、一般及個別不保。單一級別只配該級別原文。跨級別總覽須列清適用款額及版本。
3. 確立文字支持網站聲稱後，保存來源網址及 PDF 雜湊、實體頁碼同逐字引文。用 PDF.js 同 PyMuPDF 核對頁上引文唯一，按 [PDF 維護流程](../maintenance/workflows/update-pdf-terms-and-quotes.md) 更新摘錄及審核檔。
4. 跑 `npm run check:maintenance` 及 release 檢查。由產品入口點保障、條款或不保事項，驗證 PDF 內嘅頁碼、右側引文及頁內標記相符。部署後重新比對正式 Build、資料及新 PDF 位元，再喺正式 URL 重做高亮檢查。
