import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { premiumSample } from "../src/lib/premium-sample.ts";
import { premiumSourceLinks } from "../src/lib/premium-source-links.ts";
import { resolveEvidence, reviewedFragments } from "../src/lib/pdf-evidence.ts";
import { comparableTiers, scopePlanText } from "../src/lib/plan-scope.ts";
import { extractItemPrice, flattenProductsForPriceSort } from "../src/lib/price-sorting.ts";

const product = JSON.parse(readFileSync("public/data/insurance-data.json")).products.find(p => p.id === "topup-bupa-carepro");
const tiers = comparableTiers(product);

test("VTop: never project itemised limits, deductibles or riders onto an ineligible tier", t => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-12-29T08:00:00Z") });
  assert.equal(tiers.length, 6);
  const caps = [681000,344000,204200,600000,300000,150000];
  for (const [i, tier] of tiers.entries()) {
    const selected = text => scopePlanText(text, tier, tiers)?.text;
    const amount = (x) => x && Number(x.match(/HK\$([\d,]+)/)?.[1].replaceAll(",", ""));
    const find = name => selected(product.coverage.find(c => c.item.startsWith(name)).limit);
    const itemised = i < 3;
    assert.equal(Boolean(find("分項年度上限")), itemised);
    assert.equal(Boolean(find("自選附加醫療")), itemised);
    assert.equal(Boolean(find("總額住院及手術")), !itemised);
    assert.equal(amount(find(itemised ? "分項年度上限" : "總額住院及手術")), caps[i]);
    assert.match(find(itemised ? "分項年度上限" : "總額住院及手術"), itemised ? /未滿65歲不設年度總額/ : /墊底費.*80%/);
    assert.equal(amount(find("自選門診普通科")), [530,340,240][i%3]);
    assert.equal(extractItemPrice(product,tier).numericPrice,[14436,7805,4155,9548,2975,2127][i]);
    for (const c of product.coverage) {
      const expected = c.limit.startsWith("所有計劃") || c.limit.includes("計劃"+(i+1)+"：") ||
        (c.limit.startsWith("共同條款") && c.limit.split("：")[0].includes("計劃"+(i+1)));
      assert.equal(!!selected(c.limit), expected, tier.name+" "+c.item);
      if (expected && c.limit.includes("適用條件：")) assert.match(selected(c.limit), /適用條件:/);
    }
    for(const term of [...product.key_terms,...product.exclusions]){
      const expected = term.startsWith("所有計劃") || term.split("：")[0].includes("計劃"+(i+1));
      assert.equal(!!scopePlanText(term,tier,tiers,"term"),expected,tier.name+' '+term);
    }
  }
});

test("VTop: stop ranking the 2026 snapshot at HK New Year without treating edition date as a rate switch", t => {
  const sort = () => flattenProductsForPriceSort([product], { categoryId: product.category });
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-12-31T15:59:59.999Z") });
  assert.deepEqual(sort().map(p => p.numericPrice), [14436,7805,4155,9548,2975,2127]);
  t.mock.timers.tick(1);
  assert.equal(extractItemPrice(product).numericPrice, null);
  const items = sort();
  assert.equal(items.length, 6);
  for (const [i, item] of items.entries()) {
    assert.equal(item.numericPrice, null);
    assert.equal(item.isQuoteOnly, false);
    assert.match(item.priceDisplay, /2026版.*暫不作價格排序/);
    const sample = premiumSample(product, tiers[i].name);
    assert.deepEqual(sample.rows.map(r => r.plan.slice(0,4)).sort(), ["2026","2026","2027","2027"]);
  }
});

test("VTop: 48 version, tier, period and age-specific cells link only to the selected price", () => {
  const sample = premiumSample(product);
  const sourceFor = premiumSourceLinks(product,sample);
  assert.equal(sample.rows.length,24);
  const seen = new Set();
  for(const tier of tiers) {
    const scoped = premiumSample(product,tier.name);
    assert.equal(scoped.rows.length,4);
    for(const row of scoped.rows) for(const age of ["age30","age60"]) {
      const link = sourceFor(row,age);
      assert.ok(link, row.plan+" "+age);
      const {entry} = resolveEvidence(product,new URL(link.href,"https://test.invalid").searchParams);
      assert.equal(entry.review.premium_age,age.slice(3));
      assert.equal(entry.review.source,row.source);
      assert.ok(entry.item.includes(row.plan));
      assert.equal(entry.page,tiers.indexOf(tier)<3?34:35);
      assert.match(entry.review.source,row.plan.startsWith("2026")?/vtop-sob\.pdf$/:/vtop-brochure\.pdf$/);
      const parts = reviewedFragments(entry.quote,entry.review);
      assert.deepEqual(parts,[row[age].toLocaleString('en-US')]);
      const different = entry.quote.trim().split(/\s+/).slice(1).map(x=>Number(x.replaceAll(",",""))).find(n=>n!==row[age]);
      assert.equal(sourceFor({...row,[age]:different},age),undefined,"another cell in the same PDF row is not valid");
      assert.equal(sourceFor({...row,age60:row.age30,evidence:{age60:row.evidence.age30}},"age60"),undefined);
      seen.add(entry.reviewKey);
    }
  }
  assert.equal(seen.size,48);
});


test("VTop: the payable amount and the relevant trigger remain visible after tier selection", () => {
  const get = name => product.coverage.find(row => row.item.startsWith(name));
  for (const [i, tier] of tiers.entries()) {
    const details = name => scopePlanText(get(name).limit, tier, tiers)?.text;
    const hospital = i < 3 ? '分項' : '總額';
    assert.match(details(hospital + '緊急意外門診'), /不超過48小時.*非預約/);
    assert.match(details(hospital + '精神科治療'), /住院精神科.*代替 A1–A11.*帕金遜病/);
    assert.match(details(hospital + '深切治療'), /先耗盡住房及膳食/);
    if (i < 3) assert.match(details('自選附加醫療'), /至少10名會員.*終身餘額取較低者/);
    else assert.match(details('總額住院及手術'), /扣除團保及其他醫保賠款後.*取較低者/);
    assert.match(details('自選門診精神科'), /重疊只按 C8/);
    assert.match(details('自選門診診斷影像'), /X 光及化驗.*初步保障審核/);
    assert.match(details('免費國際援助'), /耗盡.*即時入院.*120,000.*45日.*並非賠償/);
  }
});
