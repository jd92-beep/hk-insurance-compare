# 161 · 蘇黎世人壽保險（香港）有限公司｜網售「至安心」

香港 2026-12-26 · `life-zurich-term` · [保單及版本雜湊](../maintenance/policy-metadata/161-zurich-term.json)。對照[中文](https://www.zurich.com.hk/zh-hk/products/term-life/zurich-term-life-insurance-plan)及[英文頁](https://www.zurich.com.hk/en/products/term-life/zurich-term-life-insurance-plan)**現連**文件；勿用顧問渠道「瑞安心」。本計劃為非分紅純人壽。以下均按 PDF 實體頁，條款版號不是生效日。

| 文件 | 核對位置 |
|---|---|
| ZLI-DTL-PRO-LIT-01407-ET-1026 [中](https://edge.sitecorecloud.io/zurichinsurf8c0-zwpshared-prod-d824/media/project/zurich-headless/hongkong/docs/individuals/life-insurance/zurich-term-life-insurance-plan/policy-provision-tc.pdf)／[英](https://edge.sitecorecloud.io/zurichinsurf8c0-zwpshared-prod-d824/media/project/zurich-headless/hongkong/docs/individuals/life-insurance/zurich-term-life-insurance-plan/product_provision_en.pdf) | 中 4–5、英 5–6：身故保額扣已付末期預支及欠款，末期保障只付一次；保證續保非保證保費。中 7：兩類索償證明提交的 90 日起點不同。中 8、9–10、英 9、11：冷靜期、退費、移居及付款。 |
| ZLI-DTL-PRO-1PB-01410-ET-1026 [中](https://edge.sitecorecloud.io/zurichinsurf8c0-zwpshared-prod-d824/media/project/zurich-headless/hongkong/docs/individuals/life-insurance/zurich-term-life-insurance-plan/product-brochure-tc.pdf)／[英](https://edge.sitecorecloud.io/zurichinsurf8c0-zwpshared-prod-d824/media/project/zurich-headless/hongkong/docs/individuals/life-insurance/zurich-term-life-insurance-plan/factsheet_en.pdf) | 第 1 頁繕發及最高保額按下次生日年齡。第 2 頁終止日、豁免及自殺條款。第 3–4 頁重要資訊、調價及風險。 |
| [ZLI-DTL-CAP-TNC-02737-ET-0425](https://edge.sitecorecloud.io/zurichinsurf8c0-zwpshared-prod-d824/media/project/zurich-headless/hongkong/docs/individuals/life-insurance/zurich-term-life-insurance-plan/tnc-2026/ds-eg-dtl-26-01.pdf) | 第 1 頁。URL 有 2026 不等於適用期。指定期申請及簽發、DS-EG-DTL-35P；首年 65 折，徵費按折後保費計。細則沒有確實截止日期，不由浮動倒數推定。 |

## 重要差異

- [10Life](https://www.10life.com/zh-HK/products/term-life/ZUR-ZurichTermLife-10P10-Online-NA-HKD-F25-1M)曾列 1 年。英文頁舊搜尋快照也曾顯示 1 年，但重取原頁及加 `?section=quote` 亦為 2 年，與中英保單第 6.15 條一致。繕發或復效日較後者起兩年內自殺，只無息退費；中文主約用「總保費」，英文第 11 頁、中文概要第 2 頁與產品頁均把退費計算起點寫明為較後日。舊約看實際版本，不可一概回套。
- 第 6.6 條說未索償者可用登記電郵取消，提及通知書遞送。官網另提保單交付。[保監局 GL29 5.3–5.4](https://www.ia.org.hk/tc/legislative_framework/files/GL29.pdf)以保單或通知書交付本人或指定代表的較早日翌日起計 21 個曆日，最後一日非工作天則延至下一工作天。直接下載本次回應 403，已對照中英文索引，非本地原件。
- 移居條文有 30 日用字差別，應事前核對，不作移居後保證繼續受保的描述。第 6.18 條的付款戶口及美國居民限制不可省略。

## 示價不進排序

1. 香港官網部分瀏覽器工作階段見底部橫額：30 歲非吸煙男性、100 萬港元，原示每月 66.43，首年每月 43.18。66.43 × 65% 四捨五入到仙相符；沒有列明續保年期、生日算法及是否含徵費，只放於總覽。點進「立即報價」（編輯圖示連向相同報價途徑），報價頁回覆 HTTP 403，明示須身處香港；沒有取得 30 或 60 歲個別試算。
2. 官網「每日低至 5.4」只按 19 歲（下次生日）非吸煙女性、300 萬保額、首個 1 年續保期標準價。不可換算為 30 歲年費。1、5、10 年是保費續保年期。
3. [MoneyHero](https://www.moneyhero.com.hk/zh/insurance/life-insurance/zurichtermlife)約 673.30 的例子指定 10 年期，不能以網上示例月費乘 12 來比。10Life 的 25 歲女性頁上首十年每年 940 與十年平均 734 的計算基礎未能重現，均不當作已核實官價。

[回歸測試](../../tests/zurich-term.test.mjs)：核對付款期、各年期獨立示價、雙語頁次、保費排序、退費起點及末期預支條件。
