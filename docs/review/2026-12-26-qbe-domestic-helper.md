# QBE 香港家傭全險｜2026-12-26

`domestic-helper-qbe`：香港個人保險的 Domestic Helper Protector，不包括其他產品線。見[版本、雜湊及重查點](../maintenance/policy-metadata/140-qbe.json)、[測試](../../tests/qbe-helper.test.mjs)。

1. 從[公司中文頁](https://www.qbe.com/hk/zh-hk/personal-insurance/domestic-helper)及[英文頁](https://www.qbe.com/hk/en/personal-insurance/domestic-helper)找「家傭全險計劃」而非頁首的基本／綜合或鐘點產品。官網現連的[9頁加強版簡介](https://www.qbe.com/media/qbe/asia/hongkong/files/personal-insurance/domestic-helper/domestic-helper-protector-plan-v2.pdf?rev=d4e381988a7544b58418211a0cfc39ee)與本機檔位元組相同。第9頁 UWD.BDMH.V5.2502，2025-02-12 是檔案修改日，不是生效日。依第4頁英文優先條款用第3–4頁核對；中文表的數字有私用字形，不用抽取的亂碼作金額。
2. 仍連結的投保書印 V4.1705，不能以舊資料改寫年齡。另查 [DMHDDH-Q-2026-0](https://www.qbe.com/media/qbe/asia/hongkong/files/qtouch/2026/dmh/dmhddh-q-2026-0_dmh_policy_wording.pdf?rev=-1)、[DMH-MSOB-012026I](https://www.qbe.com/media/qbe/asia/hongkong/files/qtouch/2026/dmh/summary_of_benefit_dmhmosb012026.pdf?rev=-1)，後者有三計劃及家庭成員診療，不是此處全項或只選第1、5部分兩組。新年份不代表替代同公司所有產品。
3. 官網未提供此組別完整合約的可確認直連版本。經紀公開的[同名保單 DMHCDH-Q-042025](https://www.sunflowervip.com/uploads/20251117/77964c7c7640aae971335de4cf859a44.pdf)（6頁，SHA-256 `6621b3c7c28c0c1f6f83a21e0055810567545dcc21efdea8c234ed2acdd2c0ed`）只作交叉核對，不視為現售全部渠道的標準。較早 [022025](https://www.kaifung.com/wp-content/download/POLICY_WORDING/19_QBE/DMHCDH-Q-022025.pdf) 索引的化驗額不清，無法目視原檔。042025 第2頁實際印刷額與官網冊同為 HK$5,000，並非 HK$500。若官網新增合約，先核代碼、日期、表格及批單，再取代摘要層級證據。

## 保費與投保資格

|港元整期｜未計0.1%保監局徵費|1年|2年|
|---|---:|---:|
|全項|750|1,350|
|只選第1及5項|450|810|
|只供全項另加的癌症及心臟病保障|250|450|

最低每份 HK$450。年齡18–70，表價沒分實歲；沒有此產品公開直銷試算，官網指向經紀／代理。不是30／60歲兩次實報。[啟豐](https://www.kaifung.com/personal-insurance/domestichelper/)所列兩年價 HK$880 未確認與官網原價有相同優惠、條件或時點，不覆蓋官網價。本地或兼職僅可投保第1及第5項，香港永久居民並不適用第5項。第2、3、4、6部分每位家傭新保首10天不保，續保除外。

## 必查的細項

- 僱主責任一億是法律責任限額，非身故定額。第5項休息日意外按身故、傷殘及失肢／失明程度分二十萬或十萬。一般診療的中醫／物理治療分項勿直接與西醫上限相加。一般手術住院每病症三萬，麻醉及手術室有百分比和定額雙限制；另核每12個月合計及同一病症定義。牙科每次合資格費用三分之二。連續住院津貼第4日才起計。
- 官網自選摘要另提中斷服務津貼；第3頁列診療、手術及住院，第4頁列未附加者排除相關津貼。不是確診即付或另加十萬門診。042025 第2–3頁自選住院每病症十萬，房膳每日五百、手術六萬、麻醉最多一萬五、手術室最多七千五、化驗五千等分額只就該版核對，不套用至其他版本。
- 042025 第1–5頁：同源病症及90日規則、已有病症生效前後三個月的治療條件、遣返與補聘掛鈎、忠誠損失發現後24小時報警及證明、第三者不含僱主及家庭成員、71歲續保限制。投保及索償以簽發文件為準，勿宣稱所有既往病症永遠不保。

## 驗證

本機50個 PDF 點擊、2個官網指示、4個試算顯示及產品／比較表等通過。第4頁兩個 HK$450 分別是全項兩年附加費和有限組合一年主費；完整列名及年期綁定位，避免互串。第3頁 PDF 寫入次序把意外金額放在牙科標題前，已把牙科高亮限制在相應標題及賠付比例，不框到意外金額。
