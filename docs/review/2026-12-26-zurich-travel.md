# 蘇黎世｜「易起行+」旅遊保險計劃

香港 2026-12-26 · travel-zurich · [主檔及指紋](../maintenance/policy-metadata/153-zurich-travel.json) · [其他對照文件](../maintenance/policy-metadata/153-zurich-travel-x.json)

從[香港官網](https://www.zurich.com.hk/zh-hk/products/travel/getzgoplus)重開[雙語保單 TSP-002-08-2026-01](https://info.zurich.com.hk/policy/TSP-002-08-2026-1.pdf)，英文 p.1–15、中文 p.16–31，歧義以英文為準。建檔日 2026-08-05，不能當成每張保單的切換日。[檔名寫 2023 的舊連結](https://info.zurich.com.hk/policy/TAP-002-04-2023.pdf)實際返回 2024 年 6 月版。今次依 2026 文件核對單次生效日、回港覆診先決條件、替代交通工具的延誤計法、旅程阻礙及中國合法居民的證件限制。已發保單以附表、保單及批註為準。

## 查價及對照

- [中文小冊子 p.5–6](https://edge.sitecorecloud.io/zurichinsurf8c0-zwpshared-prod-d824/media/project/zurich-headless/hongkong/docs/individuals/travel-insurance/getzgo-travel-insurance-plan/getzgoplus-fs-cn-2026.pdf#page=5)及[英文小冊子](https://edge.sitecorecloud.io/zurichinsurf8c0-zwpshared-prod-d824/media/project/zurich-headless/hongkong/docs/individuals/travel-insurance/getzgo-travel-insurance-plan/getzgoplus-fs-en-2026.pdf#page=5)（TSP-001-08-2026C/E-01）。單次簡易表獨立，綜合及優越表由優越開始。10×3、19×6、7×3、2×2 共 **169 格**；按適用級別展開 187 行，同額亦按完整表列及欄位定位。簡易不設全年、最多 10 天；另兩級單次最長 180 天、全年每程 90 天。第 31 天起基本按日、主題附加費按五日，零頭須確認，不自行折算。
- 成人 18–75 歲，包括 30 歲和 60 歲。7 日簡易／綜合／優越 HK$280／470／588，全年綜合／優越 2,580／3,180。單次 76 歲起另欄，全年新投保上限 75，續保上限 80，非保證續保。獨遊兒童按成人費；額外隨行兒童或全額選項是加費。封面及[較早 FAQ](https://edge.sitecorecloud.io/zurichinsurf8c0-zwpshared-prod-d824/media/project/zurich-headless/hongkong/docs/individuals/travel-insurance/getzgoplus-travel-insurance-plan/g23036_faq_ch.pdf)有長者 1+1 字眼，但條款 p.1、16 與費表註 6、8 定義同行「成人」為 18–75 歲，單靠長者帶兒童須確認。主題保障按附表、全單每人計，非提高所有基本保障。
- [網購入口](https://www.zurich.com.hk/zh-hk/buy-online)另列「自在旅遊」，不能借用其價格。[MoneyHero](https://www.moneyhero.com.hk/zh/travel-insurance/provider/zurich)日本 2026-12-20 至 23 日一成人例：4 日表價 160／320／423 × 75% = 120／240／317.25，吻合渠道例子；並非即日試算或永久優惠。冊內未明徵費是否已計，未加減。

## 易錯位置（實體頁）

- 保單 p.4、10、20、26 及冊 p.5：MoneyHero 的郵輪 20,000 在三級都有顯示；實際是**單次優越另購**才增加取消和旅程阻礙各 20,000，不是基本保障。官網註 3 緊接郵輪，運動和寵物另按費表與保單列示。主題選項須於附表列明。
- [MoneySmart](https://www.moneysmart.hk/zh-hk/travel-insurance/zurich-getzgo-single-comprehensive)的延誤概述不能理解為無條件賠。保單 p.8–9：綜合及優越首十小時每滿五小時，再滿十二小時才有下一段；出發、到達擇一。優越取消及阻礙不限定列名事件，仍有除外及證明要求。緊急支援 p.5 的預先書面批准或安排須連同 p.6 自行安排限制閱讀。
- 保單 p.15、31 的紅／黑警示伸延與生效先後、出發日、損失項目有關，英文阻礙條件容許改道或返港。一般戰爭等除外另有此明文例外，不能由[舊簡介](https://edge.sitecorecloud.io/zurichinsurf8c0-zwpshared-prod-d824/media/project/zurich-headless/hongkong/docs/individuals/travel-insurance/breezy-travel/g23034-ota-bucketslip_tc.pdf)推論所有事故受保或額外改期權。當日級別查[保安局](https://www.sb.gov.hk/chi/ota/)，網站不假定當下並無警示。
- 維護：重做費率及條款對照後跑 tests/zurich-travel.test.mjs、tests/travel-pricing.test.mjs 和 PDF 實測。桌面及手機版分別查產品、三級及比較表，試單日／分段／延長／全年；不得將年費用作七日排序。
