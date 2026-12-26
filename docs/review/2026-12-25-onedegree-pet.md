# OneDegree｜寵物CEO Plan® · 2026-12-25（香港）

資料鍵：`pet-onedegree`。逐版更新時參看 [來源表](../maintenance/policy-metadata/128-onedegree.json) 和 [測試](../../tests/onedegree-pet.test.mjs)。以下為新投保核對，非舊單追溯適用意見。

## 先對版本，再對數值

- [香港產品頁](https://www.onedegree.hk/zh-hk/pet-insurance) 和 [英文頁](https://www.onedegree.hk/en-us/pet-insurance) 均連到 [62 頁 PetPolicyv11](https://odhk.blob.core.windows.net/pet/PetPolicyv11.pdf)。p1 中文沿用 202405 頁腳，但 p1、p30 均列 **2026-06-27 起投保**，正文代碼 ODHK-PET-AT-PPV-202606。搜尋出來叫 LatestPetCEOPlanSamplePolicy 的 48 頁舊檔不能取代現行版本。官網所連樣本及繁中單張重新下載與鏡像相同；單張 2026-06-08 是市場調查日。
- [繁中跨欄表](https://odhk.blob.core.windows.net/pet/LatestPetCEOPlanProductBrochure_ZH.pdf) 對 [英文原圖](https://odhk.blob.core.windows.net/pet/LatestPetCEOPlanProductBrochure_EN.pdf)：精選／全方位／尊寵／珍寵 30,000／50,000／100,000／100,000，附加不作第五級。精選不含普通及專科診金，MRI、CT 只珍寵，核實圖表共 13 個引文位置；不用表格 OCR 推定空白等於不保。p8、13 與英文 p37、45 未見另訂網絡獸醫次數上限，不額外加上限。[MoneyHero](https://www.moneyhero.com.hk/zh/insurance/pet-insurance) 珍寵摘要不可代替 FIP 加購條件。
- p6–7、21：慢性病看投保及加額年齡、等候期前病歷和持續續保，滿 5 歲才升級不應令原有合資格保障消失。對照 [官方例子](https://www.onedegree.hk/zh-hk/faq/article/what-should-be-aware-of-if-i-upgrade-the-plan-for-pawfect-care)。p9–13、26–29、59：癌症一次性現金不等於化療賠償；普通危疾和高級危疾共用一次，年齡不同；腎衰竭限指定分期、指標、檢測間距及生存期；貓FIP只限指定處方藥。p14–17、47：4 米邊界按英文「含4米」，不套用中文「超過」。
- p18–25：求診或出院、上訴期限，續保可改條款及保費，取消及退費扣減，持有人、主要看護人、獸醫及地域限制。未見另列一般身故、第三者責任或緊急寄宿利益，不憑缺項斷言全部不保。

## 報價重做方法（港元、非結帳）

1. 在官網選貓狗、性別、品種、足歲，按「報價」並等至四欄和浮動欄數值一致，分別選月繳和年繳。**勿讀「參考計劃」預填價**。每次重新進入空白報價；沒有送交健康聲明、個人資料、付款或申請。投保人 30／60 歲非此計價欄位。
2. 公柴犬及母家貓／唐貓各 12 個年齡（13週至11個月、1–11歲），相同年齡主約報價一致才合併呈列。另試母美國短毛幼貓，及 2 歲母美國短毛貓、母英國短毛貓、公混種犬／唐狗、公貴婦犬、母柴犬、公家貓／唐貓。共 31 組不輸代碼，另 1 組輸入指定碼；四計劃的月、年繳獨立讀取，未以乘除 12 推定。2 歲母家貓各項附加另標每月費用，年繳畫面亦如此；未作資格聲明。
3. [MoneySmart 的美國短毛幼貓查詢](https://www.moneysmart.hk/zh-hk/pet-insurance?age=0&breed=American+Shorthair&category_slug=pet-insurance&pet=cat&provider_slugs%5B%5D=-1) 與官網同齡母貓：

| 計劃 | 官網年繳折前 | 自動85折 | 輸入 MONEYSMART20 | MoneySmart 8折卡 |
|---|---:|---:|---:|---:|
| 精選 | 2,683 | 2,280 | 2,146 | 2,146.40 |
| 全方位 | 3,715 | 3,157 | 2,972 | 2,972.00 |
| 尊寵 | 4,292 | 3,648 | 3,433 | 3,433.60 |
| 珍寵 | 5,066 | 4,306 | 4,052 | 4,052.80 |

第三方卡數字等於折前整數乘 0.8，官網指定碼試算只列整數；後兩個不能以一般四捨五入重現，故不斷言後端如何取整，亦未核結帳或徵費。MoneySmart 同頁文章表另列全方位 3,130，缺同版同優惠依據，不覆蓋試算。不得把最高 90% 當成幼貓該年度的 50%。

4. 在官網輸入代碼後另開「請查看優惠條款及細則」，不能只看頁尾通用 85 折。兩者均限合資格新客首年、不疊加、至 2026-12-31。指定碼條款 5–7：Pets Central 體檢換領信可在投保後 4 個月內電郵，之後須於 3 個月內換券，但列明券於 2026-12-31 到期。未確認來得及換，不能以禮品抵保費。換優惠期須重做，不得沿用當現價。
