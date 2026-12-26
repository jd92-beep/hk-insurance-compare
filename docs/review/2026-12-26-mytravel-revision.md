# 自寫意旅遊保｜同一版號、不同刊載檔

2026-12-26 核對。保特承保、富衛金融代理，`travel-bolttech` 及 `travel-fwd` 屬同一產品。下列是檔案識別資料，不是保單生效日，亦不假定舊客適用新版。

| 官網檔 | SHA-256 | 實際使用 |
|---|---|---|
| [TMT(C).2026.003 中文（10月檔）](https://www.fwd.com.hk/images/v3/assets/blt563fac53dd3a847c/bltd4ab5cb7fb241a24/MyTravel_Insurance_Term%26Condition_TC.pdf#page=24) | `f1086931515765b3a8d62a91a7c28c365714f72ed681cd62bee9fd79ef1f9ebf` | 現行中文引文；**可見**第24頁第17條刪去舊址，頁腳列鰂魚涌。 |
| [TMT(C).2026.003 中文（6月檔）](https://www.fwd.com.hk/images/v3/assets/blt563fac53dd3a847c/bltd4ab5cb7fb241a24/6a41ecc8575978e0f0ff6c6f/TMT%28C%29.2026.003.pdf#page=24) | `5225cbc862c83a650a4c16f06da577048bf47c7c8a3ed3db43f0bed932442f59` | 只對照舊版第17條。該頁地址不要用於寄件。 |
| [TMT.2026.003 英文](https://www.fwd.com.hk/images/v3/assets/blt563fac53dd3a847c/blt1ca261fd9bc8c0f7/MyTravel_Insurance_Term%26Condition_EN.pdf#page=24) | `e744c72bdf9aee2670f7ef836defd7a9837cc012a7cde94240dd57c20489fa86` | 中英文不一致，以英文條款為準，仍須核對適用批註。 |
| [TMT.B.2026.003 單頁版小冊](https://www.fwd.com.hk/images/v3/assets/blt563fac53dd3a847c/bltade5ad140f8deca1/6a41ec3e84cd7f03b433f905/MyTravel_Insurance_TMT.B.2026.003.pdf#page=9) | `9b9081b71b5be57009faffd5ee7156a0d1cbf657d5f3466773df665d0dcafc4a` | p9，70歲或以下成人亞洲組：單次7日每人 HK$207 / 292 / 440；全年亞洲 HK$1,403 / 2,063 / 3,713。不含徵費及折扣，並非即時報價。 |

## 下次如何比對

1. 先從[富衛產品頁](https://www.fwd.com.hk/online-insurance/mytravel-insurance/)重新找兩種語言的連結，再比較最終檔案內容及[保特索償頁](https://bolttechinsurance.hk/en/claims/)。官方網址仍可下載、版號相同，不代表內容相同。未核實搬遷精確生效日；勿由檔案建立日期倒推。
2. 中文兩檔各27頁。比較正文的字型、字形編號和次序，注意第24頁刪去地址、頁腳改動、版面位移；這不是位元、像素或法律效果相同的聲明。新檔文字層有錯碼及被遮蓋的舊址。本次在**實際新頁**逐處檢視19個不同中文選區（含第17條），以原檔 SHA、實體頁、摘錄和頁面相對座標綁定，重複引用不重複計。不可將6月檔的文字層或舊座標直接套用到新檔。
3. 查第8頁住院無明細上限及疫情交叉編號、第17頁行李延誤6小時與外遊警示時間、第18頁任何原因取消及改期除外、第22頁回港延誤寄養及第24頁辦事處。標記在 `public/data/pdf-reviewed-excerpts.json`，版本在 `docs/review/pdf-version-evidence.json`。兩個入口的27行保額、時限與例外必須一致，價目及試算則以各渠道實際資料為準。
4. 跑 `node --experimental-strip-types --test tests/fwd-policies.test.mjs tests/explicit-benefit-tiers.test.mjs` 及全站摘錄、PDF、瀏覽器核對；更新 [富衛](../maintenance/policies/fwd.md) 及 [保特](../maintenance/policies/bolttech.md) 兩頁。
