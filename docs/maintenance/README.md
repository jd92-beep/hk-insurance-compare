<!-- review-2026-09-18 -->
> **2026-09-18 documentation review:** Current scope and remaining limitations: [delivery review](../review/2026-09-18-release.md). No blanket policy-currentness certificate.
<!-- /review-2026-09-18 -->

# 維護入口

講「check update」或更新香港保險資料，先讀 [保險更新操作手冊](check-insurance-updates.md)，再按需要跟 [PDF 及引文實作](workflows/update-pdf-terms-and-quotes.md)。上次改過咩、用過邊啲官方資料、網站邊度驗收，見 [網站及保單核查交接](../review/2026-12-03-insurance-update-handover.md)。

舊嘅 [2026-10-02 更新與架構覆核](2026-10-02-update-workflow.md) 記錄當時架構、數字和限制。現行工作跟 [AGENTS.md](../../AGENTS.md)，保險條款由今次實際來源核對。

## 四種工作

- [新增記錄](workflows/add-new-product.md)：先核實產品及計劃身份。
- [保費及優惠](workflows/update-pricing-and-promo.md)：參考保費不等於個別報價；優惠要有日期及條件。
- [PDF／原文](workflows/update-pdf-terms-and-quotes.md)：頁碼、版本、計劃及引文逐條匹配。
- [停止銷售／資料隔離](workflows/deprecate-product.md)：渠道停售和產品停保不可混為一談。

## 類別清單

類別手冊列出 JSON 中的記錄，包含歷史／待核資料。數量不是市場覆蓋率。每項的詳細問題見逐項審核頁及來源報告。

- [01-travel](categories/01-travel.md)
- [02-medical](categories/02-medical.md)
- [03-high-end-medical](categories/03-high-end-medical.md)
- [04-top-up-medical](categories/04-top-up-medical.md)
- [05-life](categories/05-life.md)
- [06-critical-illness](categories/06-critical-illness.md)
- [07-accident](categories/07-accident.md)
- [08-home](categories/08-home.md)
- [09-pet](categories/09-pet.md)
- [10-motor](categories/10-motor.md)
- [11-domestic-helper](categories/11-domestic-helper.md)
