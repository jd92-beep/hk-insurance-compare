import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { comparableTiers, scopePlanText } from "../src/lib/plan-scope.ts";
import { withPlanDestination } from "../src/lib/product-availability.ts";
import { evidenceEntries, findQuoteHighlights, reviewedFragments } from "../src/lib/pdf-evidence.ts";
import { coverageSupplementLinks } from "../src/components/product/citation/clause-source.ts";
import { premiumSourceLinks } from "../src/lib/premium-source-links.ts";

const { products } = JSON.parse(readFileSync(new URL("../public/data/insurance-data.json", import.meta.url)));
test("IncomeGuard and IncomeShield stay separate, including destinations and illustration discrepancies", () => {
  const p = products.find(p => p.id === "critical-illness-manulife");
  const tiers = comparableTiers(p);
  assert.deepEqual(tiers.map(t => t.name), ["宏健守護", "宏伴護航"]);
  for (const [field, entries] of [["coverage", p.coverage.map(c => c.limit)], ["term", [...p.key_terms, ...p.exclusions]]]) {
    for (const text of entries) {
      const applicable = tiers.filter(t => scopePlanText(text, t, tiers, field));
      assert.equal(applicable.length, 1, text);
      assert.ok(text.startsWith(applicable[0].name + "："), text);
    }
  }
  const premiums = tiers.map(t => scopePlanText(p.premium_notes, t, tiers, "premium-note").text);
  assert.match(premiums[0], /46,070/);
  assert.match(premiums[0], /不符/);
  assert.doesNotMatch(premiums[0], /43,463|521,232|61,610|63,588/);
  assert.match(premiums[1], /61,610.*63,588/);
  assert.doesNotMatch(premiums[1], /46,070/);
  assert.match(withPlanDestination(p, tiers[0].fullName).official_buy_url, /\/incomeguard-/);
  assert.match(withPlanDestination(p, tiers[1].fullName).official_buy_url, /\/incomeshield-/);
  assert.ok(p.citations.some(c => c.claim_summary.includes("宏伴護航") &&
    c.claim_summary.includes("預支") && c.claim_summary.includes("2年") && c.page === 18 &&
    c.url.includes("/incomeshield-")));
});

test("Thankful Care: notional amounts and nearest-birthday columns stay aligned with the printed tariff", () => {
  const p = products.find(p => p.id === "accident-manulife-thankful-care");
  const sample = p.premium_sample;
  const resolve = premiumSourceLinks(p, sample);
  const targets = evidenceEntries(p);
  const supplements = coverageSupplementLinks(p, targets);
  for (const [benefit, page, term] of [[4,7,/乘客身份/], [5,7,/非意外身故/], [5,7,/年繳方式/], [6,6,/晶狀體/]]) {
    assert.ok(supplements.get(benefit)?.some(ref => ref.page === page && term.test(ref.summary)), term.source);
  }
  assert.match(sample.scenario, /最接近生日/);
  const cash = p.coverage[5].limit;
  assert.match(cash, /30年起105%/);
  assert.match(cash, /已付喪失功能.*完全傷殘.*部分退保.*按比例減少/);
  assert.match(cash, /按年繳方式.*到期應付.*實收.*額外保費.*名義額下調/);
  const amounts = [500000,600000,700000,800000,900000,1000000,2000000,3000000];
  assert.equal(sample.rows.length, amounts.length);
  for (const [i, row] of sample.rows.entries()) {
    const label = amounts[i].toLocaleString("en-US");
    assert.equal(row.plan, "名義額 HK$" + label);
    for (const [column, rateColumn] of [["age30",1], ["age60",2]]) {
      const entry = targets.find(e => e.reviewKey === row.evidence[column]);
      assert.equal(entry.page, 8);
      assert.equal(resolve(row, column).page, 8);
      const cells = entry.quote.split(" ");
      const cents = [27760,37760,44760].map(v => v * (amounts[i] / 100000));
      assert.deepEqual(cells.slice(1).map(v => Math.round(100 * Number(v.replaceAll(",", "")))), cents);
      assert.equal(row[column], cents[rateColumn-1] / 100);
      assert.deepEqual(reviewedFragments(entry.quote, entry.review), [label, cells[rateColumn]]);
      const selection = entry.review.premium_cells;
      const actual = findQuoteHighlights(cells, entry.quote, selection);
      assert.equal(actual.status, "matched");
      assert.deepEqual(actual.spans.map(s => s.start.run), [0,rateColumn]);
      assert.equal(resolve({...row, [column]: amounts[i]}, column), undefined);
      assert.equal(resolve({...row, plan: "另一名義額"}, column), undefined);
      for (const bad of [{rateColumn:0}, {rateColumn:4}, {cellCount:1}, {visualRow:true}, {termIllustration:true}]) {
        assert.equal(findQuoteHighlights(cells, entry.quote, {...selection, ...bad}).status, "not-found");
      }
    }
    assert.equal(resolve({...row, age30: row.age60, evidence:{age30:row.evidence.age60}}, "age30"), undefined);
  }
  assert.match(p.coverage.find(c => c.item === "完全傷殘賠償").limit, /75歲.*每月.*1%.*12個月/);
  assert.match(p.coverage.find(c => c.item.includes("失效現金保障")).limit, /0–2年5%.*30年起105%/);
});

test("Take Care: Plan 2 and Benefit 2 distinguish terms, fee tables and the conflicting bilingual clause", () => {
  const p = products.find(p => p.id === "accident-manulife-take-care");
  const tiers = comparableTiers(p);
  assert.deepEqual(tiers.map(t => t.name), ["個人意外保障計劃2", "個人意外附加保障2"]);
  const [basic, rider] = tiers.map(t => p.coverage.filter(c => scopePlanText(c.limit, t, tiers)));
  assert.equal(basic.length + rider.length, p.coverage.length);
  for (const row of basic) assert.match(row.source_url, /\/take-care-2-personal-accident-plan-2-product-brochure\.pdf#page=/);
  for (const row of rider) assert.match(row.source_url, /\/accident-manulife-take-care-1-hk\.pdf#page=/);
  for (const list of [basic, rider]) {
    const disability = list.find(c => c.item.endsWith("完全傷殘"));
    assert.match(disability.limit, /每月.*1%/);
    assert.match(disability.limit, /12個月/);
  }
  assert.match(rider.find(c => c.item.endsWith("完全傷殘")).limit, /15歲或以下不賠/);
  assert.ok(basic.some(c => c.item.includes("豁免")));
  assert.ok(!rider.some(c => c.item.includes("豁免")));
  const [planNotes, riderNotes] = tiers.map(t => scopePlanText(p.premium_notes, t, tiers, "premium-note").text);
  assert.match(planNotes, /2018-11-05.*300 保單費/);
  assert.match(planNotes, /試算年繳均為 HK\$3,370.*月繳例為 HK\$135/);
  assert.doesNotMatch(planNotes, /3,070/);
  assert.doesNotMatch(riderNotes, /3,370|HK\$135/);
  assert.match(riderNotes, /2018-03-26.*HK\$3,070/);
  for (const group of [basic, rider]) {
    const medical = group.find(row => row.item.endsWith("意外受傷醫療"));
    assert.match(medical.limit, /其他保單或途徑.*扣減後餘額.*較低者/);
  }
  const refs = coverageSupplementLinks(p);
  assert.ok(refs.get(1)?.some(ref => ref.page === 6 && /每月 1%/.test(ref.summary)));
  assert.ok(refs.get(10)?.some(ref => ref.page === 7 && /6%/.test(ref.summary)));
  assert.ok(refs.get(21)?.some(ref => /晶狀體/.test(ref.summary)));
  assert.ok(refs.get(31)?.some(ref => /起算日期/.test(ref.summary)));
  assert.ok(p.key_terms.some(t => t.startsWith("個人意外附加保障2：") && /其他保單.*較低者/.test(t)));
  assert.doesNotMatch(riderNotes, /300 保單費/);
  const idx = p.coverage.findIndex(c => c.item === "附加｜意外受傷醫療");
  assert.ok(idx >= 0 && /中英文第11\(ii\)項.*超過.*不超過.*兩者矛盾/.test(p.coverage[idx].limit));
  const limits = p.citations.filter(c => c.claim_field === "coverage[" + idx + "]" && c.page === 8);
  assert.ok(limits.some(c => c.url.startsWith("/docs/") && c.quote.includes("有關費用超過")));
  assert.ok(limits.some(c => c.url.includes("/en/documents/") && c.quote.includes("does not exceed")));
});
