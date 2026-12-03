# 香港保單及 PDF 高亮覆核

Build 20261204.11 接續 25c9abb（Build 20261204.10），沿用同一批 39 個產品 ID。保單樣本、分銷冊子、現行官方連結及原檔未能下載嘅索引分開記錄。

今輪修訂目標入面 4 款，另清理保誠自願醫保集合頁一項獨立計劃，並按原保障內容、PDF 及頁碼重核9條原有高亮。39 款內加 66 條原文高亮。累計 22 款已有部分已核對高亮，5 款封存，12 款未封存記錄仍未有已核對高亮。保單原件、費率或生效版本嘅缺口按款記錄。

[逐款 CSV](2026-12-04-policy-highlights-round-23.csv) · [上輪結果](2026-12-04-policy-highlights-round-22.md) · [維護手冊](../maintenance/check-insurance-updates.md)

## 逐款結果

| 產品 ID | 狀態 | 新高亮（保障／條款／不保／保費） | 證據及待查事項 |
| --- | --- | --- | --- |
| `travel-cntaiping` | 太平旅遊寶 2019 主約有精準高亮，現行版本待核（沿用上輪） | 0／0／0／0 | 香港官方英文首頁列太平旅遊寶，取得太平集團香港舊冊同旅行社公開 2019 保單。核到香港出發、182／60／100日限制、單程、住院按金、索償時限及不保。直銷頁110848及111136未能正常開啟，今輪無法確認現行承保表、保費及正本適用。另核太平樂悠郵係郵輪產品。 [來源](https://www.hk.cntaiping.com/en) |
| `high-end-bupa-elite` | 再查香港 Elite 文件索引，新會員指南待核（沿用上輪） | 0／0／0／0 | 交叉查官方香港產品同 Navigator 香港個人 Elite 兩份會員指南；公開兩份資料仍係較舊版，已刊載高亮同2026年7月冊子保留。2026年12月現有新找到文件屬 Major Medical，非 Elite。最新續保專屬證書、主約及實收保費待核。 [來源](https://www.bupaglobal.com/en/private-health-insurance/hk/product-comparison) |
| `high-end-manulife-supreme` | 另查香港高端醫療候選，現行原檔仍待核 | 0／0／0／0 | 香港宏利官網有「晉領醫療保障系列」獨立候選，繁中及英文冊原始下載均回403；香港「晉悅」係已收錄嘅 F00041，故此頁未以晉悅資料代替原高端記錄。仍須可讀主約及當前費率。 [來源](https://www.manulife.com.hk/zh-hk/individual/products/health/quality-medical-care/manumaster-healthcare-series.html) |
| `high-end-prudential-apex` | 按保誠香港「高端醫療自由行」核四級地域、房級、限額與自付額 | 7／5／5／1 | 用香港版保障表分開四級年度／終身港元或美元上限、自付額及地區。香港及澳門計劃1至3均為半私家，計劃4為私家。另核計劃1在港澳台指定疾病、計劃4居美／預先批核限制、一般不保與續保。舊 Apex 無保誠同款證據，Now Health Apex 另有主約。個人費率及正式主約待核。 [來源](https://www.prudential.com.hk/tc/products/health/medical/premierflex-medical-plan/) |
| `topup-aia-extra-medic` | 按友邦香港「友心意」2 核實四級團體醫療補充保障 | 7／4／3／1 | 核四級房型、每病症及網絡額外上限、90%／80%、網絡及非網絡墊底費、VIP 範圍、八名全職僱員門檻及已存在病症特例。EC2 MediCare 有另一份歷史冊，現行團體產品頁主推友心意2。個人合約、批註同報價待核。 [來源](https://www.aia.com.hk/zh-hk/products/group-insurance/stepup-2-medical-protection-plan) |
| `topup-axa-smart-excess` | 按安盛智輕鬆自選額外醫療核對住院餘額、分項及組合年費 | 6／3／3／3 | 按香港官方冊核每次住院 HK$105,000、自負額 HK$8,000、合資格餘款75%、第121日病房及巡房、第16日深切治療、90日住院合併規則及主要不保。分開基本計劃同附加契約兩種繕發形式嘅30歲組合年費。舊「守慧附加差額」身份、正式主約、保費調整及個人報價待核。 [來源](https://www.axa.com.hk/zh/smart-start-medical-insurance) |
| `topup-bupa-carepro` | 有精準高亮（沿用上輪） | 0／0／0／0 | 保柏官網確認「易增值」係 VTop；已修正 CarePro 入口，按六級保障表、合資格條件及已有病症安排修訂。已核及加高亮 2025 版正文、保障冊子與已公布 2027-01-01 保障表，分開標示版本；按實際合約、成員及續保版本核對。 [來源](https://www.bupa.com.hk/tc/medical-insurance/vtop/) |
| `topup-cigna-plus` | 已核信諾「升級醫療保」三房級、自付費及賠付公式（沿用上輪） | 0／0／0／0 | 按香港官方英文保障冊核私家、半私家及普通房；逐級核各自年度自付費、90%／50%基本地域比例、升房折算、共同年度上限及一般不保。歷史「SMM Plus」身份未有同款文件，舊 HealthFirst TopUp 同 F00012 另核。個人主約、批註及保費待核。 [來源](https://www.cigna.com.hk/en/medical-insurance/plus) |
| `topup-fwd-supplementary` | 按富衛香港「智員善」智．升三個計劃整理團體補充保障 | 8／5／3／2 | 按 EBoost 保障表核 A／B／C 房級、網絡與非網絡年度上限、90%／80%比例、年度自付額、團體資格及主要不保。保費表 2026-07-06 生效；按下次生日年齡分年繳及月繳。智．承 EBridge 主保障及其自選 SMM 有自己嘅限額及費率。舊「補足您」身份、完整主約及個人報價待核。 [來源](https://www.fwd.com.hk/en/medical-cover/ebeyond-medical-insurance-solution/) |
| `life-boc-life` | 銀行及顧問冊子有高亮，主約待核（沿用上輪） | 0／0／0／0 | 中銀人壽香港銀行渠道目前頁面直接連出 TATL/L/V05/0318 雙語冊子，核對非保證保費及寬限期後未付款嘅後果。2018年銀行冊子同2026年9月理財顧問冊子分開。InstantPro 定期主約屬其他產品，安年保自殺、復效、現行報價及承保表待核。 [來源](https://www.boclife.com.hk/tc/product/term-life-insurance-plan.html) |
| `accident-dah-sing` | 已補銀行冊子衣物財物同無索償條件（沿用上輪） | 0／0／0／0 | 銀行冊子第3頁確認自訂計劃須已保障意外醫療，先有每宗事故最高HK$2,000衣物及個人財物保障；計劃A及B冊子有同額。另核18至70歲及無索償增額計齡條件。PAP032024 原檔及現行報價仍待核。 [來源](https://www.dahsing.com/html/tc/insurance/general_insurance/personal_protector_insurance_plan.html) |
| `motor-dah-sing` | 有精準高亮（沿用上輪） | 0／0／0／0 | 確認大新銀行官網現仍直接連到香港分銷版 policy_wordings.pdf；既有鏡像 SHA 與同日下載記錄相符。核第三者、車損、NCD、拖車、取消及指定不保；直銷 MO.pdf 回覆 403，另核。 [來源](https://www.dahsing.com/html/en/insurance/general_insurance/private_motor_car_insurance.html) |
| `motor-msig` | 直銷 H56 高亮保留，未證實另一 DMOCG13 適用（沿用上輪） | 0／0／0／0 | 額外找到同印 DMOCG13 嘅公開副本，跟現有星展文件檔案雜湊不同，首五頁文字擷取比較亦有差異。副本未能對應直銷投保頁，直銷主約、收費及批註仍待核。 [來源](https://insudoc.com/dl/5938.pdf) |
| `domestic-helper-starr` | 再查司達官方香港現售清單，家傭同款未能證實 | 0／0／0／0 | 香港直銷目前列旅遊、工作假期及海外留學等產品，司達集團亞洲頁確認香港承保實體。仍欠同款家傭保單、銷售渠道及保費；保留原記錄嘅待核狀態。 [來源](https://www.starrinsurance.com.hk/) |
| `domestic-helper-generali` | 已核 DHIP / 202407；主計劃同自選項目已分清（沿用上輪） | 0／0／0／0 | 香港英文主約同版副本第1及9頁確認第4節需額外繳費及列入承保表。已取消將第4節自選門診當作獨立計劃嘅標籤。門診、借貸同家傭盜竊行保留自選標記及各自原文；實際報價、承保表及批註待核。 [來源](https://cms.generali.com.hk/file-library/4efab324-ef43-4ba0-a812-f540a2061f26/9_DomesticHelper.pdf#page=1) |
| `home-starr` | 再查司達官方香港現售清單，家居同款未能證實 | 0／0／0／0 | 香港直銷所列產品同集團亞洲頁都未列與舊稱「泰安心」相符嘅家居合約。香港經紀其他承保人產品同集團海外產品須分開。 [來源](https://www.starrinsurance.com.hk/) |
| `life-chubb-life` | 按香港現售「優選定期壽險計劃」重新核對（沿用上輪） | 0／0／0／0 | 以安達繁中官網所連 P149/TC/0723/HD 重新建立比較資料。1年期可續保至100歲，5年及10年期可續保至85歲。核身故、末期疾病、轉換、冷靜期及自殺不保。舊稱「康健」仍欠同款文件。個人主約、批註及實際保費待核。 [來源](https://www.chubb.com/hk-zh/personal/wisechoice-term-life-protector.html) |
| `critical-illness-chubb-life` | 按香港現售「康護無憂」補正賠償、費用及不保（沿用上輪） | 0／0／0／0 | 以安達香港所連 P190/PB/AGY_BKG/TC/0125/CM 核嚴重疾病一次、非嚴重疾病累計上限、還原、兩種深切治療、百歲賞金適用供款期及投保年齡。舊頁稱「摯為您」與安達此計劃無相同產品身份。保單固定收費同保費分開，完整主約、各病症臨床定義、批註及實價待核。 [來源](https://www.chubb.com/hk-zh/personal/cie.html) |
| `critical-illness-za-insure` | 已核眾安直銷 ZA 癌症保主約及保障概要（沿用上輪） | 0／0／0／0 | 按223030直銷主約核癌症扣減、原位癌或初期癌20%上限HK$300,000、恩恤身故扣欠費、保費豁免、60日病徵限制、90日索償及投保年齡同最高保額。心中保另有主約，ZA Bank Z-Protect Pro 由忠意承保。實收保費、個人資料頁及批註待核。 [來源](https://insure.za.group/v2/hk/product-detail/223030) |
| `accident-sun-life` | 已核永明現行「常守護」四個計劃、手術分類及表列保費（沿用上輪） | 0／0／0／0 | 逐級核意外身故及意外醫療、復康、教育基金、運動同樂齡保障，對應雙倍條件、共同上限、續保及不保。4級各有3個年齡組別表列保費，冊子金額表無標付款頻率，無納入標準化保費排名。舊稱「自在生活」關係、完整主約、批註及當前年繳／月繳報價待核。 [來源](https://www.sunlife.com.hk/zh-hant/insurance/health/accident-and-disability/stand-by-you/) |
| `high-end-axa-global-elite` | 原版適用嘅官方 MAR26 表格有高亮，主約待核（沿用上輪） | 0／0／0／0 | 四份安盛香港下載中心現行表格均列寰宇特選原版。核對預先授權最少5個工作日前送交、2個工作日進度安排、直接付款限於已授權合資格費用、住院出院報告、門診轉介信及分項帳單。撤下已被新檔取代嘅舊門診入口。仍欠原版保障表、完整保單、不保事項及費率。 [來源](https://www.axa.com.hk/zh/downloads/medical) |
| `topup-bowtie-combat` | 封存或錯誤分類已核對（沿用上輪） | 0／0／0／0 | 保泰官網明確列「觸木保」係獨立意外醫療保險。已修正舊補充醫療封存記錄嘅指引；現行產品原文高亮已在 accident-bowtie。 [來源](https://www.bowtie.com.hk/zh/insurance/accidental) |
| `home-china-taiping` | 逐格核對工銀歷史保障，現行承保表待核（沿用上輪） | 0／0／0／0 | 用工銀亞洲 2021 掃描 PDF 分別核對家財、第三者責任、搬遷、裝修、住宿等 13 個項目。工銀版基本財物墊底費比啟豐版本高；各自條款按渠道。工銀中英文審閱期分別寫起期日／收件日，兩頁分開高亮。現行費率及適用承保表待查。 [來源](https://v.icbc.com.cn/userfiles/Resources/ICBC/haiwai/Asia/download/TC/2021/ICBC_APH_leaflet.pdf) |
| `life-blue` | 更正冷靜期被誤列為雙倍身故；補核資格及供款（沿用上輪） | 0／0／0／0 | 將誤標「意外身故雙倍賠償」嘅冷靜期條文合併回正確欄目，補投保年齡、香港資格、貨幣、保障期及供款方式，自殺條款轉往同版原文第2頁。須個人報價。 [來源](https://www.blue.com.hk/en/wecare-term-life-protection-plan-3) |
| `critical-illness-blue` | 已核 ICU 120小時、索償90日、等候期及一般不保（沿用上輪） | 0／0／0／0 | 按同款260707主約索引核指定深切治療條件、60日病徵起算、指定先天／已有等不保及90日提交索償證明，並補清一年內特別疾病扣減兩項情況。保費仍須個人報價。 [來源](https://www.blue.com.hk/hk/wecare-109-refundable-critical-illness-insurance-plan) |
| `motor-china-taiping` | 香港私家車樣本有高亮，現行待核（沿用上輪） | 0／0／0／0 | 取得中國太平香港雙語《私用汽車保險單》樣本，核對合理市值、賠償限額、適用地域及限制。直銷版及承保表仍待查。移除本地私家車頁混入嘅粵港跨境保費、限額及未證實推廣。 [來源](https://insudoc.com/dl/7002.pdf) |
| `travel-manulife` | 封存或錯誤分類已核對（沿用上輪） | 0／0／0／0 | 已下載當期 Allied World「宏旅保」官方冊子；舊資料只稱「宏利旅遊保障」，未證實同承保人及版本，保留封存。 [來源](https://www.manulife.com.hk/zh-hk/individual/products/others/general-insurance/travel-insurance-and-others.html) |
| `pet-bowtie` | 封存，承保身份再核（沿用上輪） | 0／0／0／0 | 保監局個別登記只列長期業務 A、D 類。仍未取得可證實香港保泰人壽承保所指產品嘅合約。 [來源](https://www.ia.org.hk/tc/supervision/reg_insurers_lloyd/files/2613802.pdf) |
| `pet-zurich` | 原產品身份待核，網站標籤已清理（沿用上輪） | 0／0／0／0 | 舊記錄稱「伴侶寵物保障」。原產品連結已失效，同名香港保單、渠道同收費待查。 已撤下未驗證級別同文件標籤。蘇黎世香港仍未有同名寵物保單，網上可讀同類結果屬旅保或其他承保公司。 本輪確認原網站掛載網址 404，已撤下失效入口。 [來源](https://www.zurich.com.hk/) |
| `pet-avo` | 獨立寵物保單待核，已釐清家居自選毛孩保障（沿用上輪） | 0／0／0／0 | 舊寵物網址回覆404。安我官方 HOM-O 家居條款及保障表清楚列毛孩屬家居自選，已在家居產品內逐項補3條高亮。消委會566期原始表列安我家傭與OneDegree寵物兩項，不使用錯讀索引。獨立寵物舊合約及現行收費仍待核。 [來源](https://www.heyavo.com/zh-hk/products/home) |
| `motor-directasia` | 香港舊品牌已封存（沿用上輪） | 0／0／0／0 | Hiscox 於2016年完成出售香港業務，立橋公告顯示2017年改名。預設比較及保費排名排除封存記錄，歷史產品頁同手動對照仍可查。已修正比較欄及選單嘅報價提示。舊主約仍未取得。 [來源](https://www.hiscoxgroup.com/news/press-releases/2016/31-08-16) |
| `motor-bowtie` | 封存，承保身份再核（沿用上輪） | 0／0／0／0 | 保監局個別登記只列長期業務 A、D 類。仍未取得可證實香港保泰人壽承保所指私家車產品嘅合約。 [來源](https://www.ia.org.hk/tc/supervision/reg_insurers_lloyd/files/2613802.pdf) |
| `critical-illness-generali` | 再找到忠意香港危疾產品官方入口，原始 PDF 仍待核（沿用上輪） | 0／0／0／0 | 再查忠意香港 LionGuardian PlusOne 產品頁。繁中同英文冊子下載仍回403。未能取得同款可核查嘅保單原檔，保障限額、個人報價及不保範圍未能以這份 PDF 確認。 [來源](https://www.generali.com.hk/ZH_HK/critical-illness-protection/lionguardian-plusone) |
| `accident-blue` | 按正文修訂4項保障扣欠款及傷殘資格（沿用上輪） | 0／0／0／0 | 按主約補正身故、肢體缺失、完全傷殘及燒傷嘅100%計算基礎同扣欠款，恩恤身故改引第1頁原文。傷殘購買及持續條件、職業報價按同款現行官網索引。 [來源](https://www.blue.com.hk/en/wecare-personal-accident-protection-plan-1) |
| `pet-allianz` | 原產品身份待核，網站標籤已清理（沿用上輪） | 0／0／0／0 | 舊記錄稱「安聯寵物保」。已查安聯香港個人產品資料同海外寵物保險；香港同名保單及承保渠道待查。 已撤下未驗證級別同文件標籤。安聯香港個人業務可查車保；香港其他寵物保資料及海外 Allianz 寵物保未能對應同款香港合約。 [來源](https://www.personal.allianz.com.hk/tc/motor-insurance/motor-insurance) |
| `domestic-helper-cntaiping` | 工銀舊冊子有高亮，直銷主約待核（沿用上輪） | 0／0／0／0 | 工銀舊冊子第1實體頁核到15日等候期、牙科不保同舊渠道 HK$2,000 上限。太平香港直銷摘要仍顯示牙科 HK$1,500。和平代理冊子嘅等候期條文亦另有規定。已分開三個渠道資料；直銷主約及保費待核。 [來源](https://www.hk.cntaiping.com/product/110856.html) |
| `life-generali` | 找到忠意 LionMaster 官方入口，原始 PDF 仍待核（沿用上輪） | 0／0／0／0 | 香港忠意 LionMaster 官方入口有供款／續保選項。今輪未能下載官方所列冊子，網站歷史產品名同上述現售產品嘅關係、正式保障及保費留待核對。 [來源](https://www.generali.com.hk/ZH_HK/life-protection/lion-master-term-life-plan) |
| `accident-generali` | 已核忠意 Bravo 直銷主約、三級保障及公開年費（沿用上輪） | 0／0／0／0 | 以香港正式報價頁連出 IPZ/202407 主約同冊子，按三個級別分開保障及按職業列年費，核第2至6頁賠償、索償時限、不保及續保。現以同公司同險種嘅可確認現行人身意外保障計劃上架，歷史「智選」身份仍待核。另一忠意乘係 BPA/202407。承保表及個人報價仍以忠意發出文件為準。 [來源](https://bravo.generali.com.hk/ipa1?lang=zh) |
| `high-end-zurich-medelite` | 原產品身份待核，網站標籤已清理（沿用上輪） | 0／0／0／0 | 舊記錄稱「智選卓逸」MedElite。原網址失效，需蘇黎世香港同款正式名稱及保單。 已撤下未驗證級別同文件標籤。蘇黎世香港可確認 HealthMultiple、診所寶及認可醫保系列，舊 MedElite 入口失效，未見「智選卓逸」同款合約。 本輪確認原網站掛載網址 404，已撤下失效入口。 [來源](https://www.zurich.com.hk/en/products/accident-and-health) |

## 官網、版本及價格證據

- 由香港產品頁核對 5 份新增 PDF。版本記錄包括通往官方文件嘅產品入口、最終原檔 URL、核對範圍同 SHA-256。 [PDF 版本記錄](pdf-version-evidence.json)
- 富衛智．升分 A、B、C 三級。官方冊第26至27實體頁係智．升保費，第22至25實體頁係智．承及其自選 SMM，按各自欄頭及下次生日年齡處理。 [富衛香港智員善](https://www.fwd.com.hk/en/medical-cover/ebeyond-medical-insurance-solution/)
- 安盛智輕鬆基本計劃連同自選額外保障用費率表第2實體頁，附加契約連同自選額外保障用第4實體頁。表列費用係含相應額外保障嘅年繳組合。 [安盛香港智輕鬆](https://www.axa.com.hk/zh/smart-start-medical-insurance)
- 友邦產品頁同時列香港及澳門冊，網站引用香港冊；同時按官方香港英文冊核對既有病症回溯90日嘅措辭。 [香港友心意2產品頁](https://www.aia.com.hk/zh-hk/products/group-insurance/stepup-2-medical-protection-plan)
- 保誠香港冊第20實體頁嘅香港及澳門房級跨三個計劃共用半私家欄。只有第4級列私家房。第28實體頁另核跨區、指定疾病及美國治療限制，第32實體頁另核續保。 [保誠香港高端醫療自由行](https://www.prudential.com.hk/tc/products/health/medical/premierflex-medical-plan/)
