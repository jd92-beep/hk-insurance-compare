# 原先未有高亮嘅保單核查

查閱日為 2026-12-03（香港），比對基底係正式站 Build `20261203.06` 同 Git `a164927`。本站當時有 162 款產品，其中 14 款有已核對摘錄。本輪處理其餘 **148 款**。下表分開列已核對嘅條款同仍需逐條核實嘅產品。

| 本輪結果 | 產品 | 可確認嘅範圍 |
| --- | ---: | --- |
| 已新增精準高亮 | 37 | 291 條，包括 240 條保障、5 條主要條款、46 條不保。每條都有指定版本、頁碼同原文。其餘條款仍按各自證據狀態顯示。 |
| 有可讀候選入口 | 90 | 已重查網站宣告嘅入口，仍欠逐項條款對照或候選文件身份確認。 |
| 宣告入口讀取失敗 | 16 | 有阻擋、失效網址或網絡錯誤。另找嘅候選連結留在清單，待確認產品及版本。 |
| 歷史或已停售記錄 | 5 | 核對以原適用範圍及舊版本為準。現行新投保狀態只採用已獲證實嘅資料。 |

[逐款清單](2026-12-03-unreviewed-highlights-register.csv) 記錄原狀態、每款新增嘅高亮數、各欄已核對條數、官方文件、當日 HTTP 結果同後續待核範圍。從 catalogue 嘅產品、保障同引文欄掃描咗 475 個不重複 HTTPS 來源。HTTP 通訊同政策語義分開記錄。有 3 條安達家居保障嘅 PDF 文字抽取結果未一致，保留來源及頁碼，暫時冇高亮。

## 更正例子

- 大新寵寶寶 PET042026 概括表列 HK$500，而第八節另外列明首次生效未滿四歲、其後六歲或以上續保嘅合資格上限係 HK$800。網站已按第八節補返條件，並加上既有、遺傳及先天情況嘅不保原文。同一保單另核對等候期、共同保險、分項限額及海外旅程不保。 [大新銀行產品頁](https://www.dahsing.com/html/tc/insurance/general_insurance/pet_insurance.html) · [承保人香港保單](https://www.dahsing.com/pdf/wm/WMD_GI_PetSure_provision.pdf#page=22)
- 安達 MyHomeGuard 香港小冊子保障表列明 A、B、C 及自選計劃嘅冷凍食品限額均為 HK$10,000，亦將儲物設施限額逐級列明。附錄所列嘅首三日熱帶氣旋不保已加上原文。 [安達香港產品頁](https://www.chubb.com/hk-zh/personal/home-insurance.html) · [安達小冊子](https://www.chubb.com/content/dam/chubb-sites/chubb-com/hk-en/personal/home-insurance/documents/pdf/mhg-brochure-2022-revamp-agent-version_20220928.pdf#page=4)
- 蘇黎世 Breezy Care 長者指定疾病所致意外津貼按所持保單區分。個人長者每宗 HK$1,000、每保單年度 HK$2,000；家庭保單所列受保長者每宗 HK$1,500、每保單年度 HK$3,000。 [蘇黎世產品及文件](https://www.zurich.com.hk/zh-hk/products/accident-and-health/personal-accident/breezy-care-personal-accident-insurance-plan)
- 友邦守康易定期壽險已按香港版本補正身故賠償、保單貨幣及首年自殺條款。冊子載明首年自殺只退還扣除欠款後嘅已繳保費，一切按正式合約。 [香港產品頁及小冊子](https://www.aia.com.hk/zh-hk/products/life/easyguard-term-life-plan)
- Avo 全球暢行單次旅遊用 TRS01 保障表核對 Lite／Plus 所列十一項保障，例如海外醫療總額、個人行李分項及電話保障。緊急支援事先書面審批及一般不保另連相應條文。 [Avo 香港產品頁及文件](https://www.heyavo.com/zh-hk/products/travel)
- 自願醫保以政府當日名單所列認可編號、級別和對應保單 PDF 核對。一個系列有多個級別時，只批已找到直接證據嘅條款。滙豐五個零自付費版本按各自保障表核對，並無將每款文件套落其他自付費級別。 [標準計劃清單](https://www.vhis.gov.hk/public/data/standard-plans.csv) · [靈活計劃清單](https://www.vhis.gov.hk/public/data/flexi-plans.csv)

## 如何追溯

保單和產品冊子嘅來源、SHA-256、用途及適用範圍見 [文件版本證據](pdf-version-evidence.json)。逐條已確認摘錄見 [高亮登記](../../public/data/pdf-reviewed-excerpts.json)。[保單維護手冊](../maintenance/workflows/update-pdf-terms-and-quotes.md#高亮必須支持網站嗰一行) 列出機械檢查同瀏覽器實測流程。沒有已核對摘錄嘅欄目繼續顯示待核對。
