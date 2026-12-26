# Starr 香港「卓悅遊」｜2026-12-26

**識別**：`travel-starr`，Starr International Insurance (Asia) Limited（保監局[登記編號1374538](https://www.ia.org.hk/sc/supervision/reg_insurers_lloyd/files/1374538.pdf)），[直銷 123869](https://www.starrinsurance.com.hk/product/travel-insurance/123869)。目錄採官網品牌 Starr，不將無法在官網確認的譯名「司達」當作法定名稱。[版本及重查點](../maintenance/policy-metadata/141-starr.json) · [回歸測試](../../tests/starr-travel.test.mjs)。

## 逐步重查

1. 從直銷產品頁及第2步「下載產品小冊子及保單條款」各取一次[32頁 PDF](https://www.starrinsurance.com.hk/static/products/pdf/Download_Product_Brochure_and_Policy_Specimen_122023_2.pdf)。本次9組的連結全相同；實際官網檔與鏡像雜湊均為 `2f0ffe37f627e71e4a9c214112de2e6bbdd4898584e54441264ff99789e108b5`。封面 Nov 2022、主約 Travelead_AS_012023、外遊警示 OTA-112022、新冠 Travelead_COVID-19_122023。2024-04-09 是 PDF 修改日期，不是保單生效日。
2. 第2–4頁為圖表，目視中英文標題、各行金額及注腳。第10–13頁按批註核對，第14–24頁英文樣本優先，與第25–32頁中文並讀。不得沿用換頁前的框選位置；更新要重畫及目視第2、3頁31個定位。保單以實際承保表、批註及有效期為準。
3. 報價選單次／全年、目的地、個人1人或家庭2人。不用推廣碼或參考欄，只到第2步，展開全部14項比對。未輸入個資，未投保。2027-01-11香港出發或起保；全年至2028-01-10。下列為顯示整期港元，未問實歲或分列徵費，不能當30歲或60歲個別核保結果。不可沿用每日「低至」字眼推算，或當成固定保費表排序。

|實測條件|標準|非凡|尊貴|
|---|---:|---:|---:|
|亞洲個人2日|100|135|191|
|亞洲個人5日|124|176|251|
|亞洲個人7日|138|200|293|
|亞洲個人14日|251|347|499|
|中國個人5日|124|176|251|
|歐洲個人5日|124|176|251|
|亞洲家庭2人5日|248|352|502|
|全球個人全年|1,050|1,700|2,100|
|全球家庭2人全年|2,100|3,400|4,200|

## 對照與差異

- [MoneySmart 原版非凡](https://www.moneysmart.hk/en/travel-insurance/starr-companies-travelead-extra-plan)醫療100萬、延誤上限1,500相符。[Changing.ai](https://changing.ai/travel/product/starr_travel?plan_id=69f30dc826bfdef1dbe9a075)標示的5日、7日和全年例價與本次原價相符，但不代表其渠道折扣有效。
- [MoneyHero](https://www.moneyhero.com.hk/zh/travel-insurance/provider/starr-companies)另有[尊尚保 TraveLead Luxe 簡介](https://mhgprod.blob.core.windows.net/moneyhero/strapi-uploads/SIIA_Trave_Lead_Luxe_Product_Brochure_20261118_ed1efa9625.pdf)，尊貴醫療250萬、回港覆診6萬；本直銷版分別150萬及75萬。平台若另列300萬或350萬，應查活動及批單，不能僅按同品牌或較新檔名改數。官網宣傳個人物品最高48,000不是一般行李總額，未當作可通用的限額。
- 第3頁行李延誤簡述「達」6小時，依第18及27頁實際為超過6小時，非定額、回港不適用。第19、28頁旅程延誤亦須超過6小時；取消班次或延遲超過12小時的合資格改道與延誤同一事件只取一項。嚴重傷病、損失原因、時間及已知狀況另受限。一般通知30日並不包括意外死亡的15日期限，另有24小時報案及90天損失證據等要求。
- [保安局警示](https://www.sb.gov.hk/chi/ota/)並不自動觸發全額：需核對警示級別、投保或付款日、出發前7日與適用保額。傳染病一般除外；新冠醫療批註不適用往返或途經中國，須已接種兩劑、年齡不超過65，未滿18減半；海外及覆診合計，全年按年度。嚴重疾病取消及提早回港則查其獨立條件，不套用一般取消上限。
- 保障表以人為單位。一般醫療在超過70歲減半；意外未滿18或超過70，取一半與50萬較低者。直銷頁可顯示全年報價並不等於任何年齡都能投保。
