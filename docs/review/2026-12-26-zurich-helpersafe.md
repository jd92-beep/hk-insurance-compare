# 158 · 蘇黎世「傭易保」及僱員補償｜2026-12-26 香港

鍵：`domestic-helper-zurich`。先開[中文產品頁](https://www.zurich.com.hk/zh-hk/products/home/helpersafe-insurance-plan)及[英文頁](https://www.zurich.com.hk/en/products/home/helpersafe-insurance-plan)核對下載區，再與[版本紀錄及雜湊](../maintenance/policy-metadata/158-zurich-helpersafe.json)對照。日期為版本碼，非投保生效日。

- [雙語主約 ZDH-002-06-2021](https://edge.sitecorecloud.io/zurichinsurf8c0-zwpshared-prod-d824/media/project/zurich-headless/hongkong/docs/individuals/domestic-helper-insurance/helpersafedhplan_tnc.pdf)與[保險公司另一官方路徑](https://info.zurich.com.hk/policy/ZDH-002-06-2021.pdf)逐位元相同，16 頁。中英文分別由第 9、1 頁開始。
- [ZDH-003-05-2022C](https://edge.sitecorecloud.io/zurichinsurf8c0-zwpshared-prod-d824/media/project/zurich-headless/hongkong/docs/individuals/domestic-helper-insurance/helpersafedhplan_brochure_tc.pdf#page=3)／[英文 E 版](https://edge.sitecorecloud.io/zurichinsurf8c0-zwpshared-prod-d824/media/project/zurich-headless/hongkong/docs/individuals/domestic-helper-insurance/helpersafedhplan_brochure_en.pdf#page=3)第 3 頁均列以下港元表價，**每人整期、含徵費、未扣優惠**，沒有分開 30 或 60 歲費率。18–60 歲通常可申請，須看受保資格及書面例外，在港居住可續至 65 歲，續保非保證。

| 方案 | 一年 | 兩年合計 | 對照 |
|---|---:|---:|---|
| 海外家傭主約 | 946 | 1,798 | 第 1 至 10 節 |
| 另加標準 | +150 | +300 | 心臟病及癌症補充上限每年 50,000 |
| 另加特級 | +300 | +600 | 補充上限每年 100,000 |
| 僱員補償 | 350 | 不適用 | 只保第 1 節；陪月員短期安排另問 |

首列外傭及末列單獨僱員補償才是主險。第 3 頁兩個 300 位於不同行、不同列；[測試](../../tests/zurich-helpersafe.test.mjs)按行名及年期逐一對位，拒絕把「不適用」當成兩年金額。

## 保費差異

網上指定碼 DH20：2026-11-02 至 2027-01-03，首次保費八折，須在截止前成功簽發及生效，名額有限，未必疊加。直接以瀏覽器開中文頁、向下捲動，分別截到兩版浮動欄：一年列 916.62 → 733.29；兩年顯示**每年** 874.43 → 699.50，並非兩年合計。兩者皆沒有說明是否含徵費。六個中英文投保入口及按入時報價器皆回覆 403。[MoneySmart](https://www.moneysmart.hk/zh-hk/domestic-helper-insurance/zurich?category_slug=domestic-helper-insurance&eligibility=foreign-helper&provider_slugs%5B%5D=zurich&sort_by=recommended&term=1)搜尋收錄 MSZDH20 為 946 → 756.80，與小冊表價的八折算術相符；未證明所有差價都來自徵費，不能以平台價當官方最終付款額。比較使用官方冊價，另註宣傳及渠道差異。

## 容易錯讀之處

- 保單原文第 1 頁住院最少 6 小時，中文第 9 頁寫「超過」；英文第 2 頁附加保障首現病徵由生效日起 90 日，中文第 10 頁多一「前」字。以第 8／16 頁指定的英文為準。
- 第 6 節門診網絡 20 次與非網絡 3,000 是兩種限額，每日一次；非網絡專科與普通科共用每次 200 的合併格。網絡專科／脊醫的 250 是**自付**。首 15 日網絡無意外例外，非網絡、住院和牙科有。
- 第 5／13 頁，第 11 節有效才移除第 6 節心臟病及癌症除外。非網絡門診或住院超過所屬年限額後按分項補充，不含日症或門診手術延伸。官網 FAQ 特級 18 萬可理解為合資格住院 8 萬及另購 10 萬的上限組合（推論），並非單一附加賠償。第 6(b) 及第 11 節各有 300 自負條款。
- 個人意外限香港休息日及指定後果；家庭成員只限指定同住者及年齡。辭職與失蹤條件不同。與[勞工處最低投保額](https://www.labour.gov.hk/tc/news/employers_must_take_out_employees_compensation_insurance.htm)及[工傷呈報指引](https://www.labour.gov.hk/tc/faq/cap282a_whole.htm)交叉核對，工傷 14 天、死亡 7 天並非一般保單 30 天申報期限。
