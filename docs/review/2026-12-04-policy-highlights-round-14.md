# 香港保單同 PDF 高亮覆核

Build 20261204.02 接續 fff496c（Build 20261203.13）。以同一批 39 個產品 ID 對數，重查保險公司、銀行及保監局資料。產品身份、保障證據、適用渠道及版本、即時報價分開記錄。

今輪有 12 個產品記錄修訂，3 款合共新增 19 條高亮、4 份新站內 PDF。39 款中 6 款已有部分已核對高亮，5 款屬封存，仍有 28 款未封存記錄無已核對高亮。有高亮嘅產品按證據逐條核實，完整主約、現行附表、保費及個別批註仍按表列待查。

[逐款 CSV](2026-12-04-policy-highlights-round-14.csv) · [上輪下載及來源線索](2026-12-03-policy-highlights-round-13.csv) · [更新手冊](../maintenance/check-insurance-updates.md)

## 逐款結果

| 產品 ID | 狀態 | 新增高亮（保障／條款／不保） | 證據及待查事項 |
| --- | --- | --- | --- |
| `travel-cntaiping` | 未取得相符主約（沿用上輪紀錄） | 0／0／0 | 太平香港公開頁只證實「樂悠郵」郵輪產品；平台 202509 旅保及 202409 家居投保資料都無法用作「樂悠遊」香港直銷保單。直銷入口未取得單次或全年主約。 [來源](https://www.hk.cntaiping.com/product/110768.html) |
| `high-end-bupa-elite` | 香港會員指南已核，當期版本待核 | 3／1／2 | 對到香港個人 Elite 會員指南（2025-06-16）第14、15、18、19頁。已核家居護理、復康、產科、已有病症、指定美容治療。香港下載中心目前公開申請表；個別證書、批註、2026年12月指南及保費待查。 [來源](https://www.bupaglobal.com/en/global-intermediary-newsroom/download-centre) |
| `high-end-manulife-supreme` | 版本／身份未核，已糾正網站（沿用上輪紀錄） | 0／0／0 | 宏利香港產品及上市公告確認原投保連結屬「晉悅」F00041；澳門 Supreme 另有當地保單。移除錯配連結，未能核實所稱「宏達」另一香港產品。 [來源](https://www.manulife.com.hk/en/individual/about/newsroom/a-manulife-supreme-launch-20200217a.html) |
| `high-end-prudential-apex` | 未取得相符主約（沿用上輪紀錄） | 0／0／0 | 保誠香港醫療清單、PremierFlex 同尚賓另有正式名稱，未能對應 Apex；須有保單編號、正確商品名或保誠確認。 [來源](https://www.prudential.com.hk/en/products/health/comparison) |
| `topup-aia-extra-medic` | 未取得相符主約（沿用上輪紀錄） | 0／0／0 | 友邦 Super Good Health 2、EC2 MediCare 同嚴重疾病醫療附約均為已命名嘅不同保障；未找到能對應 Extra Medic 嘅合同編號或產品頁。 [來源](https://www.aia.com.hk/content/dam/hk/en/pdf/product-brochure/employee-benefits/employee-voluntary-solutions/ec2-medicare/EC2MediCare_en.pdf) |
| `topup-axa-smart-excess` | 版本／身份未核，已糾正網站（沿用上輪紀錄） | 0／0／0 | 安盛香港「守慧」同「智尊守慧」確認係個人自願醫保。團體醫療同「醫保值」並未證實係 Smart Excess；網站已去除無證據嘅85%差額級別及不明投保入口。 [來源](https://www.axa.com.hk/zh/axa-wiseguard-pro-medical-insurance-plan) |
| `topup-bupa-carepro` | 有精準高亮（沿用上輪紀錄） | 0／0／0 | 保柏官網確認「易增值」係 VTop；已修正 CarePro 入口，按六級保障表、合資格條件及已有病症安排修訂。已核及加高亮 2025 版正文、保障冊子與已公布 2027-01-01 保障表，分開標示版本；按實際合約、成員及續保版本核對。 [來源](https://www.bupa.com.hk/tc/medical-insurance/vtop/) |
| `topup-cigna-plus` | 版本／身份未核，已糾正網站（沿用上輪紀錄） | 0／0／0 | 信諾官方港版「升級醫療保」PDF 可下載，F00012 亦有獨立認可合約；兩份均未能對應原有 SMM Plus 名稱，移除通往泛用自願醫保頁嘅直接投保連結。 [來源](https://www.cigna.com.hk/en/medical-insurance/plus) |
| `topup-fwd-supplementary` | 舊網址失效，已移除 | 0／0／0 | 原入口屬「更衛您」vCare。已查「倍衛您」F00069、僱員保障冊子及 EBeyond，均未證實與所稱「補足您」同款，移除錯配。 另確認原補充醫療來源轉至富衛 /zh/404/，已撤下。 [富衛香港目錄](https://www.fwd.com.hk/online-insurance/vhis-vbooster/en/) |
| `life-boc-life` | 有精準高亮（沿用上輪紀錄） | 0／0／0 | 取得中銀人壽香港理財顧問渠道 2026年9月版英文／繁中冊子，已核身故賠償、入場年齡、最低投保額同續保／轉換條件。銀行分銷版本及簽發主約（例如自殺及復效）仍待核。 [來源](https://www.boclife.com.hk/tc/product/term-plan-term-life-insurance-plan.html) |
| `accident-dah-sing` | 銀行冊子及直銷投保書已核，主約待核 | 2／3／2 | 銀行冊子暫時傷殘只列自訂，計劃 A、B 均列不適用。補 75%／104週、無索償增額、總賠償上限等。冊子費率只作參考，現行保費須報價。銀行所連主約回覆 403。 [來源](https://www.dahsing.com/html/tc/insurance/general_insurance/personal_protector_insurance_plan.html) |
| `motor-dah-sing` | 有精準高亮（沿用上輪紀錄） | 0／0／0 | 確認大新銀行官網現仍直接連到香港分銷版 policy_wordings.pdf；既有鏡像 SHA 與同日下載記錄相符。核第三者、車損、NCD、拖車、取消及指定不保；直銷 MO.pdf 回覆 403，另核。 [來源](https://www.dahsing.com/html/en/insurance/general_insurance/private_motor_car_insurance.html) |
| `motor-msig` | 銀行保單有高亮，直銷主約待核 | 0／3／3 | 分開星展 DMOCG13、渣打 DMOCG13Z 同香港直銷。第三者人傷身故與財損分開，清除報價欄舊渠道優惠。銀行原文核車損估值、運送限額、醫療費附表及不保；保費及直銷主約待核。 [來源](https://www.msig.com.hk/zh-hant/personal-insurance/private-motor-car) |
| `domestic-helper-starr` | 未取得相符主約（沿用上輪紀錄） | 0／0／0 | 香港司達平台未見同名「家家傭」或可用正式保單。星展、豐隆及安盛家傭文件各有其承保人，不能代用。 [來源](https://www.starrinsurance.com.hk/) |
| `domestic-helper-generali` | 已定位保單，原檔待取 | 0／0／0 | 香港官網及官方索引顯示 DHIP / 202407，核到基本、隨附及自選保障，自選門診要額外繳費並列入承保表。CMS 原址 403，代理站同版下載超時。 [來源](https://www.generali.com.hk/ZH_HK/home-and-domestic-helper/domestic-helper-insurance) |
| `home-starr` | 未取得相符主約（沿用上輪紀錄） | 0／0／0 | 司達香港平台未連出「泰安心」現行冊子或保單；同名搜尋結果包括其他險種同其他公司。 [來源](https://www.starrinsurance.com.hk/) |
| `life-chubb-life` | 未取得相符主約（沿用上輪紀錄） | 0／0／0 | 安達香港官方舊名新名表及現行產品頁無法對應「康健定期壽險」；仍需指定舊保單編號或正式名稱。 [來源](https://www.chubb.com/content/dam/chubb-sites/chubb-com/hk-en/global/global/documents/pdf/renamed_product_list.pdf) |
| `critical-illness-chubb-life` | 未取得相符主約（沿用上輪紀錄） | 0／0／0 | 已從安達香港分辨「安心守護」、「康護無憂」及「每種守護」為不同產品；尚未找到目錄所指「摯為您」正名或合約。 [來源](https://www.chubb.com/hk-zh/personal/embrace-care-critical-illness-protector.html) |
| `critical-illness-za-insure` | 未取得相符主約（沿用上輪紀錄） | 0／0／0 | ZA Insure 香港官方展示分開嘅癌症、心臟病／中風產品；無法找到能對應舊記錄嘅多項危疾保單。 [來源](https://insure.za.group/v2/hk) |
| `accident-sun-life` | 未取得相符主約（沿用上輪紀錄） | 0／0／0 | 香港永明「常守護」冊子及綜合意外附約均無法對應「自在生活」。尚欠香港永明同款保單或身份證明。 [來源](https://www.sunlife.com.hk/zh-hant/insurance/health/accident-and-disability) |
| `high-end-axa-global-elite` | 版本／身份未核，已糾正網站（沿用上輪紀錄） | 0／0／0 | 安盛香港索償中心分別列出寰宇特選、寰宇特選 II、臻尚環球。舊鏡像係 II 冊子，不能套用於本記錄原版；移除舊投保入口，I 版主約待取。 [來源](https://www.axa.com.hk/zh/downloads/medical) |
| `topup-bowtie-combat` | 封存或錯誤分類已核對（沿用上輪紀錄） | 0／0／0 | 保泰官網明確列「觸木保」係獨立意外醫療保險。已修正舊補充醫療封存記錄嘅指引；現行產品原文高亮已在 accident-bowtie。 [來源](https://www.bowtie.com.hk/zh/insurance/accidental) |
| `home-china-taiping` | 歷史文件，現行待核（沿用上輪紀錄） | 0／0／0 | 取得工銀亞洲歷史分銷冊子，確認舊資料部分分項有混用，例如寵物責任與車位責任。與現行版未能對應，網站已撤下舊額作現行比價，保留歷史文件線索。 [來源](https://www.icbcthai.com/SiteCollectionDocuments/ICBC/Resources/ICBC/haiwai/Asia/download/TC/2014/XxInsCNTPDomestic.pdf) |
| `life-blue` | 官方索引條文部分已核，PDF 待取 | 0／0／0 | 260519 香港主約索引第3.1條確認自殺條款扣減欠款。舊2023摘要列24個月，較新保單列36個月；原檔仍 403。 [來源](https://www.blue.com.hk/en/wecare-term-life-protection-plan-3) |
| `critical-illness-blue` | 官方索引條文部分已核，PDF 待取 | 0／0／0 | 同款 109% 官方 2026-11-12 概要確認60日等候期，撤下 3-in-1 嘅90日不保。按 2026-07-07 樣本核恩恤身故及延長寬限期。兩份原檔仍 403。 [來源](https://www.blue.com.hk/en/wecare-109-refundable-critical-illness-insurance-plan) |
| `motor-china-taiping` | 未取得相符主約（沿用上輪紀錄） | 0／0／0 | 官方汽車頁 110763 有同險種線索，但 412／400 提示同投保入口未交付公開香港主約；缺承保表及計劃版本。 [來源](https://www.hk.cntaiping.com/product/110763.html) |
| `travel-manulife` | 封存或錯誤分類已核對（沿用上輪紀錄） | 0／0／0 | 已下載當期 Allied World「宏旅保」官方冊子；舊資料只稱「宏利旅遊保障」，未證實同承保人及版本，保留封存。 [來源](https://www.manulife.com.hk/zh-hk/individual/products/others/general-insurance/travel-insurance-and-others.html) |
| `pet-bowtie` | 封存，承保身份再核 | 0／0／0 | 保監局個別登記只列長期業務 A、D 類。仍未取得可證實香港保泰人壽承保所指產品嘅合約。 [來源](https://www.ia.org.hk/tc/supervision/reg_insurers_lloyd/files/2613802.pdf) |
| `pet-zurich` | 舊網址失效，已移除 | 0／0／0 | 蘇黎世香港仍未有同名寵物保單，網上可讀同類結果屬旅保或其他承保公司。 本輪確認原網站掛載網址 404，已撤下失效入口。 [蘇黎世香港目錄](https://www.zurich.com.hk/zh-hk) |
| `pet-avo` | 未取得相符主約（沿用上輪紀錄） | 0／0／0 | Avo 官網可查家居及家傭合約；寵物舊址失效，未能證實同款獨立寵物保障。 [來源](https://www.heyavo.com/) |
| `motor-directasia` | 香港舊品牌已封存 | 0／0／0 | Hiscox 於2016年完成出售香港業務，立橋公告顯示2017年改名。預設比較及保費排名排除封存記錄，歷史產品頁同手動對照仍可查。已修正比較欄及選單嘅報價提示。舊合約未取。 [Hiscox 交易公告](https://www.hiscoxgroup.com/news/press-releases/2016/31-08-16) · [立橋集團沿革](https://www.welllinkgroup.com/en/%E9%9B%86%E5%9C%98%E7%99%BC%E5%B1%95%E9%87%8C%E7%A8%8B%E7%A2%91) |
| `motor-bowtie` | 封存，承保身份再核 | 0／0／0 | 保監局個別登記只列長期業務 A、D 類。仍未取得可證實香港保泰人壽承保所指私家車產品嘅合約。 [來源](https://www.ia.org.hk/tc/supervision/reg_insurers_lloyd/files/2613802.pdf) |
| `critical-illness-generali` | 官方資料部分已核，待站內高亮（沿用上輪紀錄） | 0／0／0 | 忠意香港「加愛無限」同名產品頁、2026年10月官方冊子索引相符，已修正保障摘要。主約仍未取得，冊子下載受阻；不保及批註待核。 [來源](https://www.generali.com.hk/ZH_HK/critical-illness-protection/lionguardian-plusone) |
| `accident-blue` | 官方資料部分已核，待站內高亮（沿用上輪紀錄） | 0／0／0 | 找到 Blue 香港現行個人意外1產品頁同 TA3.PP.01 索引，已補恩恤身故嘅欠款扣減並改正產品入口。直接下載主約受阻，未能加站內高亮。 [來源](https://www.blue.com.hk/online/publish/hk/product/f2376f77e8814838a607aad403d8b465.html) |
| `pet-allianz` | 未取得相符主約（沿用上輪紀錄） | 0／0／0 | 安聯香港個人業務可查車保；香港其他寵物保資料及海外 Allianz 寵物保未能對應同款香港合約。 [來源](https://www.personal.allianz.com.hk/tc/motor-insurance/motor-insurance) |
| `domestic-helper-cntaiping` | 歷史分銷冊子有差異，現行主約待核 | 0／0／0 | 工銀亞洲歷史全職家傭冊子第1頁有多項不同限額。牙科每12個月 HK$2,000、診療 HK$4,000、外科及醫院 HK$30,000。太平香港上輪官網摘要分別列 HK$1,500、HK$2,000、HK$20,000。現行附表、主約、保費待核。 [太平香港摘要](https://www.hk.cntaiping.com/product/110856.html) · [工銀亞洲舊冊子](https://www.icbcasia.com/SiteCollectionDocuments/ICBC/Resources/ICBC/haiwai/Asia/download/TC/2014/XxInsCNTPHelper.pdf#page=1) |
| `life-generali` | 原產品身份待核 | 0／0／0 | 忠意確認 LionMaster 中文正式名為「智勝保險計劃」。未證實等於記錄所指「精選定期壽險」，保留未核實。 [來源](https://www.generali.com.hk/ZH_HK/life-protection/lion-master-term-life-plan) |
| `accident-generali` | 未取得相符主約（沿用上輪紀錄） | 0／0／0 | 忠意香港現有「人身意外保障計劃」及「忠意乘」分開列出，未能證實同舊「智選個人意外保」一樣；已定位合約候選但未能下載。 [來源](https://www.generali.com.hk/EN_US/accident-and-hospital-care/personal-accident-insurance-plan) |
| `high-end-zurich-medelite` | 舊網址失效，已移除 | 0／0／0 | 蘇黎世香港可確認 HealthMultiple、診所寶及認可醫保系列，舊 MedElite 入口失效，未見「智選卓逸」同款合約。 本輪確認原網站掛載網址 404，已撤下失效入口。 [蘇黎世香港目錄](https://www.zurich.com.hk/en/products/accident-and-health) |

## 網站驗收

- 本地 Chromium 逐條開啟 19 條新引文，核對 PDF 實體頁碼、顯示摘錄同高亮定位。另以桌面及 iPhone 13 尺寸核對大新 A／B／自訂級別及 PDF 抽屜、Blue 109% 危疾等候期、DirectAsia 舊分享及產品選擇器。
- 通過維護及 PDF 引文檢查、264 項測試、保費及級別篩選檢查、ESLint 同 production build。

## 下輪核查重點

- 同款候選主約回覆 403 或超時，先找保險公司另一個正式語言／下載入口或核對現行授權渠道。取得 PDF 時校對承保人、版號、實體頁碼及可見標示，並記錄入口同 SHA-256。
- 同一產品不同渠道保障或費率有差異，先分開文件同適用範圍。未見最新費率表時保留報價，歷史價錢只在有日期的來源說明。
- 身份未對上嘅記錄，先核正名、原承保人、保單編號或當年分銷資料。獲授權範圍及品牌交易公告用於查承保身份或封存，唔用來證明保單保障。
