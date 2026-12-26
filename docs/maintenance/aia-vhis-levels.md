# 友邦自願醫保｜按認可級別找回金額及條款

**2026-12-27 香港覆核快照** · [正式維護表](policies/aia.md#policy-medical-aia) · [完整認可編號、文件 SHA-256 與網站欄位](policies/aia.json) · [覆核方法](../review/2026-12-27-round-4.md)

先按完整認可編號比對，不能只用中文產品名。表內日期分「名冊所列計劃版本」和「標準保費表生效」；不是所有條款、批註或獲發保單生效日期。官方連結可能原址換版。此頁保留當次核對值；有更新時請另記核查日期及差異，現行欄位以維護表和最新適用正式文件交叉核對。

| 認可系列 | 級別 | 計劃版本 | 費表生效 | 當時核對重點 |
| --- | ---: | --- | --- | --- |
| S00013 | 1 | 2026-07-15 | 2026-07-15 | 標準：基本計劃男／女，非附加契約 |
| F00022 | 6 | 2026-07-15 | 2026-07-15 | 靈活：基本／附加各分男女，另分病房、幣種 |
| F00025 | 6 | 2026-07-15 | 2026-07-15 | 尊尚：政府只供續保，見下方差異 |
| F00053 | 6 | 2026-07-15 | 2026-07-15 | 尊顯：政府只供續保，見下方差異 |
| F00054 | 6 | 2026-07-15 | 2026-07-15 | 尊裕：政府只供續保，見下方差異 |
| F00074 | 16 | 2026-07-15 | 2026-07-15 | 尊耀：-15 有官方數字差異 |
| F00081 | 10 | 2025-10-27 | 2025-10-27 | 睿選：指定醫院、網絡及預先核准條件 |

- [政府標準名冊](https://www.vhis.gov.hk/public/data/standard-plans.csv)及[靈活名冊](https://www.vhis.gov.hk/public/data/flexi-plans.csv)。F00025（-03）、F00053 及 F00054（-02）合共 18 級：政府及各表第 3 頁只供續保，但 [AIA 尊尚](https://www.aia.com.hk/zh-hk/tools/modal-pages/our-products/vhis-prime/vhis-prime-download-policy-contract.html)、[尊顯](https://www.aia.com.hk/en/tools/modal-pages/vhis-privilege-download-policy-contract.html)、[尊裕](https://www.aia.com.hk/zh-hk/tools/modal-pages/our-products/vhis-privilege-plus/vhis-privilege-plus-download-policy-contract.html)契約下載頁把相同版本標作適用新申請。這些費率不得當成新投保報價，須先向公司確認。
- F00074-15-000-01：指定項目的每保單年度自付費，[政府條款 p.44](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00074/F00074-15-000-01-PlanDoc-c.pdf#page=44)及[AIA 英文頁](https://www.aia.com.hk/en/products/health/vhis-privilege-ultra)列 US$3,125，[中文頁](https://www.aia.com.hk/zh-hk/products/health/vhis-privilege-ultra)列 US$3,150。兩者未一致；不取平均、不把自付費當年繳保費。核對兩語頁的完整編號，連同[前端提示資料](../../src/lib/vhis-aia-conflicts.ts)及匯出一併檢查。
- 以下兩表只列尊耀、睿選。每行採保單幣種；**30／60 歲欄內均為基本計劃／附加契約的年繳標準保費**（實際年齡、費表實體第 1 頁），不是男女，亦非個人即時報價。附約未計主約保費，不能單獨與整張保單比較。每年及終身數字為指定項目合計限額，另受各分項、病房、地域、合理及慣常收費等限制；自付費適用範圍不同。另查豁免、批註及已獲發版本。

## F00074 · [尊耀計劃](https://www.aia.com.hk/zh-hk/products/health/vhis-privilege-ultra)

[保障表 p.44](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00074/F00074-01-000-01-PlanDoc-c.pdf#page=44)及[非急症地域外限制 p.40](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00074/F00074-01-000-01-PlanDoc-c.pdf#page=40)的連結以第 01 級為例，下表按編號開啟各級原件。年度／每人終身涵蓋 I(a)–(r) 及 II(a)–(i)、(l)及(n)。自付費針對 I(a)–(r) 及 II(a)–(e)、(h)(i)、(h)(ii)、(i)、(l)及(n)。

非急症地域外部分保障按標準計劃限額處理，其餘列明項目不賠。急症地域全球，精神科及次級病房級別現金惠益只限香港、澳門。

| 認可編號 → 保障表 | 幣種 | 非急症主要地域 | 年度自付費 | 年度／終身上限 | 30 歲（基本／附加） | 60 歲（基本／附加） | 費表 |
| --- | --- | --- | ---: | ---: | ---: | ---: | --- |
| [F00074-01-000-01](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00074/F00074-01-000-01-PlanDoc-c.pdf#page=44) | HKD | 亞洲 | 0 | 12,000,000／60,000,000 | 18,568／16,200 | 58,576／51,072 | [p.1](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00074/F00074-01-000-01-StandardPremium-Bilingual.pdf#page=1) |
| [F00074-02-000-01](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00074/F00074-02-000-01-PlanDoc-c.pdf#page=44) | HKD | 亞洲 | 16,000 | 12,000,000／60,000,000 | 7,976／6,992 | 26,056／22,840 | [p.1](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00074/F00074-02-000-01-StandardPremium-Bilingual.pdf#page=1) |
| [F00074-03-000-01](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00074/F00074-03-000-01-PlanDoc-c.pdf#page=44) | HKD | 亞洲 | 25,000 | 12,000,000／60,000,000 | 7,376／6,424 | 24,672／21,432 | [p.1](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00074/F00074-03-000-01-StandardPremium-Bilingual.pdf#page=1) |
| [F00074-04-000-01](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00074/F00074-04-000-01-PlanDoc-c.pdf#page=44) | HKD | 亞洲 | 50,000 | 12,000,000／60,000,000 | 5,752／5,024 | 19,256／16,728 | [p.1](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00074/F00074-04-000-01-StandardPremium-Bilingual.pdf#page=1) |
| [F00074-05-000-01](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00074/F00074-05-000-01-PlanDoc-c.pdf#page=44) | HKD | 全球（美國除外） | 0 | 12,000,000／60,000,000 | 20,424／17,816 | 64,432／56,184 | [p.1](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00074/F00074-05-000-01-StandardPremium-Bilingual.pdf#page=1) |
| [F00074-06-000-01](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00074/F00074-06-000-01-PlanDoc-c.pdf#page=44) | HKD | 全球（美國除外） | 16,000 | 12,000,000／60,000,000 | 8,776／7,680 | 28,672／25,128 | [p.1](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00074/F00074-06-000-01-StandardPremium-Bilingual.pdf#page=1) |
| [F00074-07-000-01](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00074/F00074-07-000-01-PlanDoc-c.pdf#page=44) | HKD | 全球（美國除外） | 25,000 | 12,000,000／60,000,000 | 8,112／7,080 | 27,136／23,576 | [p.1](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00074/F00074-07-000-01-StandardPremium-Bilingual.pdf#page=1) |
| [F00074-08-000-01](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00074/F00074-08-000-01-PlanDoc-c.pdf#page=44) | HKD | 全球（美國除外） | 50,000 | 12,000,000／60,000,000 | 6,336／5,520 | 21,176／18,392 | [p.1](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00074/F00074-08-000-01-StandardPremium-Bilingual.pdf#page=1) |
| [F00074-09-000-01](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00074/F00074-09-000-01-PlanDoc-c.pdf#page=44) | USD | 亞洲 | 0 | 1,500,000／7,500,000 | 2,321／2,025 | 7,322／6,384 | [p.1](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00074/F00074-09-000-01-StandardPremium-Bilingual.pdf#page=1) |
| [F00074-10-000-01](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00074/F00074-10-000-01-PlanDoc-c.pdf#page=44) | USD | 亞洲 | 2,000 | 1,500,000／7,500,000 | 997／874 | 3,257／2,855 | [p.1](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00074/F00074-10-000-01-StandardPremium-Bilingual.pdf#page=1) |
| [F00074-11-000-01](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00074/F00074-11-000-01-PlanDoc-c.pdf#page=44) | USD | 亞洲 | 3,125 | 1,500,000／7,500,000 | 922／803 | 3,084／2,679 | [p.1](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00074/F00074-11-000-01-StandardPremium-Bilingual.pdf#page=1) |
| [F00074-12-000-01](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00074/F00074-12-000-01-PlanDoc-c.pdf#page=44) | USD | 亞洲 | 6,250 | 1,500,000／7,500,000 | 719／628 | 2,407／2,091 | [p.1](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00074/F00074-12-000-01-StandardPremium-Bilingual.pdf#page=1) |
| [F00074-13-000-01](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00074/F00074-13-000-01-PlanDoc-c.pdf#page=44) | USD | 全球（美國除外） | 0 | 1,500,000／7,500,000 | 2,553／2,227 | 8,054／7,023 | [p.1](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00074/F00074-13-000-01-StandardPremium-Bilingual.pdf#page=1) |
| [F00074-14-000-01](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00074/F00074-14-000-01-PlanDoc-c.pdf#page=44) | USD | 全球（美國除外） | 2,000 | 1,500,000／7,500,000 | 1,097／960 | 3,584／3,141 | [p.1](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00074/F00074-14-000-01-StandardPremium-Bilingual.pdf#page=1) |
| [F00074-15-000-01](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00074/F00074-15-000-01-PlanDoc-c.pdf#page=44) | USD | 全球（美國除外） | 3,125（有差異） | 1,500,000／7,500,000 | 1,014／885 | 3,392／2,947 | [p.1](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00074/F00074-15-000-01-StandardPremium-Bilingual.pdf#page=1) |
| [F00074-16-000-01](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00074/F00074-16-000-01-PlanDoc-c.pdf#page=44) | USD | 全球（美國除外） | 6,250 | 1,500,000／7,500,000 | 792／690 | 2,647／2,299 | [p.1](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00074/F00074-16-000-01-StandardPremium-Bilingual.pdf#page=1) |

## F00081 · [睿選計劃](https://www.aia.com.hk/zh-hk/products/health/vhis-select-wise)

[保障表 p.56](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00081/F00081-01-000-01-PlanDoc-c.pdf#page=56)及[非急症地域外限制 p.51](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00081/F00081-01-000-01-PlanDoc-c.pdf#page=51)的連結以第 01 級為例，下表按編號開啟各級原件。年度／每人終身涵蓋 I(a)–(r) 及 II(a)–(i)、(l)、(m)及(n)。自付費針對 I(a)–(r) 及 II(a)–(e)、(h)(i)、(h)(ii)、(i)及(n)。

非急症地域外部分保障按標準計劃限額處理，其餘列明項目不賠。急症地域全球，精神科及次級病房級別現金惠益只限香港、澳門。交通費用津貼只限中國大陸。另見 [01 級 p.47](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00081/F00081-01-000-01-PlanDoc-c.pdf#page=47)：在香港獲半私家房待遇有指定醫院、網絡醫生及預先核准等要求；不符一般按普通房，入院後同一傷病急症的指定例外另有條件及證明要求。

| 認可編號 → 保障表 | 幣種 | 非急症主要地域 | 年度自付費 | 年度／終身上限 | 30 歲（基本／附加） | 60 歲（基本／附加） | 費表 |
| --- | --- | --- | ---: | ---: | ---: | ---: | --- |
| [F00081-01-000-01](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00081/F00081-01-000-01-PlanDoc-c.pdf#page=56) | HKD | 亞洲 | 0 | 12,000,000／60,000,000 | 12,888／11,336 | 47,152／41,448 | [p.1](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00081/F00081-01-000-01-StandardPremium-Bilingual.pdf#page=1) |
| [F00081-02-000-01](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00081/F00081-02-000-01-PlanDoc-c.pdf#page=56) | HKD | 亞洲 | 8,800 | 12,000,000／60,000,000 | 6,512／5,744 | 24,456／21,592 | [p.1](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00081/F00081-02-000-01-StandardPremium-Bilingual.pdf#page=1) |
| [F00081-03-000-01](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00081/F00081-03-000-01-PlanDoc-c.pdf#page=56) | HKD | 亞洲 | 18,000 | 12,000,000／60,000,000 | 5,112／4,448 | 19,288／17,040 | [p.1](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00081/F00081-03-000-01-StandardPremium-Bilingual.pdf#page=1) |
| [F00081-04-000-01](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00081/F00081-04-000-01-PlanDoc-c.pdf#page=56) | HKD | 亞洲 | 30,000 | 12,000,000／60,000,000 | 4,440／3,896 | 17,144／15,008 | [p.1](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00081/F00081-04-000-01-StandardPremium-Bilingual.pdf#page=1) |
| [F00081-05-000-01](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00081/F00081-05-000-01-PlanDoc-c.pdf#page=56) | HKD | 亞洲 | 55,000 | 12,000,000／60,000,000 | 3,256／2,856 | 12,568／11,000 | [p.1](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00081/F00081-05-000-01-StandardPremium-Bilingual.pdf#page=1) |
| [F00081-06-000-01](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00081/F00081-06-000-01-PlanDoc-c.pdf#page=56) | USD | 亞洲 | 0 | 1,500,000／7,500,000 | 1,611／1,417 | 5,894／5,181 | [p.1](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00081/F00081-06-000-01-StandardPremium-Bilingual.pdf#page=1) |
| [F00081-07-000-01](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00081/F00081-07-000-01-PlanDoc-c.pdf#page=56) | USD | 亞洲 | 1,100 | 1,500,000／7,500,000 | 814／718 | 3,057／2,699 | [p.1](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00081/F00081-07-000-01-StandardPremium-Bilingual.pdf#page=1) |
| [F00081-08-000-01](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00081/F00081-08-000-01-PlanDoc-c.pdf#page=56) | USD | 亞洲 | 2,250 | 1,500,000／7,500,000 | 639／556 | 2,411／2,130 | [p.1](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00081/F00081-08-000-01-StandardPremium-Bilingual.pdf#page=1) |
| [F00081-09-000-01](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00081/F00081-09-000-01-PlanDoc-c.pdf#page=56) | USD | 亞洲 | 3,750 | 1,500,000／7,500,000 | 555／487 | 2,143／1,876 | [p.1](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00081/F00081-09-000-01-StandardPremium-Bilingual.pdf#page=1) |
| [F00081-10-000-01](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00081/F00081-10-000-01-PlanDoc-c.pdf#page=56) | USD | 亞洲 | 6,875 | 1,500,000／7,500,000 | 407／357 | 1,571／1,375 | [p.1](https://www.vhis.gov.hk/doc/certifiedplan/fp/F00081/F00081-10-000-01-StandardPremium-Bilingual.pdf#page=1) |

## 追查改動

1. 在 [aia.json](policies/aia.json) 的 `medical-aia` 找出完整認可編號，對照 `documents` 的 `role`、`official_url`、`sha256`、`plan_effective_date`、`effective_date`、`fields` 和 `references`。用[差異工具](policy-diff.md)找出受影響的摘要和引用。保費表與條款必須分別比對。
2. 若換版，先查新申請和續保各自適用日期。以實際年齡、產品幣種及基本／附加欄比對 `vhis-premiums.json` 的 `flexi[完整編號].policy_rates`，不要把 `annual` 的高低範圍當作基本／附加次序。保留同期官方說法不同的證據。
3. 更新產品欄位和定位後，在產品頁揀系列及認可編號，檢查地域外限制等完整句子；由比較頁分別開啟原文、附加條件及費表。以同版原件核對實體頁、標示文字和金額。回歸測試見 [各級金額與來源](../../tests/aia-certified-levels27.test.mjs) 及[比較與匯出](../../tests/aia-compare-renewal-r4.test.mjs)。
