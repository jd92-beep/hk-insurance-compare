import { requiresPrivatePdf } from './helpers/pdf-test-scope.mjs';
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { visiblePdfText } from "../src/lib/pdf-visible-text.ts";
import { premiumSourceLinks } from "../src/lib/premium-source-links.ts";
import { evidenceEntries, evidenceHref, findQuoteHighlights, reviewedFragments } from "../src/lib/pdf-evidence.ts";
import { premiumExamples } from "../src/lib/premium-sample.ts";
import { premiumAgeOnRow } from "../src/lib/pdf-coverage-heading.ts";
import { comparableTiers, scopePlanText } from "../src/lib/plan-scope.ts";
import { extractItemPrice } from "../src/lib/price-sorting.ts";
import { premiumLabel } from "../src/lib/catalogue-sort.ts";

const data = JSON.parse(readFileSync("public/data/insurance-data.json"));
const ceo = data.products.find(p => p.id === "high-end-aia-ceo");

test("CEO5: distributor examples cannot become universal minima or another plan's annual premium", () => {
  const tiers = comparableTiers(ceo);
  assert.equal(tiers.length, 2);
  assert.equal(premiumLabel(ceo), "需個別報價（有例子）");
  for (const tier of tiers) {
    const worldwide = tier.name.includes("環球");
    const price = scopePlanText(ceo.premium_notes, tier, tiers, "premium").text;
    assert.match(price, /花旗香港渠道.*30歲.*2026-07-15/);
    assert.equal(price.includes("17,920"), !worldwide);
    assert.equal(price.includes("36,160"), worldwide);
    assert.equal(extractItemPrice(ceo, tier).numericPrice, null);
    const area = scopePlanText(ceo.coverage.find(c => c.item === "保障地域").limit, tier, tiers).text;
    assert.equal(area.includes("不包括美國"), !worldwide);
  }
});

test("CEO5: only visible rates are selectable and age is next to the reviewed amounts", { skip: requiresPrivatePdf }, async () => {
  const samples = evidenceEntries(ceo).filter(e => e.review?.premium_age && !e.review.premium_cells);
  assert.deepEqual(samples.map(e => e.review.premium_age).sort(), ["30", "30", "60", "60"]);
  const file = samples[0].url.split("#")[0];
  const task = getDocument({ data: new Uint8Array(readFileSync("public" + file)), verbosity: 0 });
  try {
    const pdf = await task.promise, page = await pdf.getPage(17);
    const content = await visiblePdfText(pdf, page);
    const runs = content.items.map(item => item.str);
    const row = runs.join("").replace(/\s/g, "");
    assert.equal(row.includes("57,76025,60023,04016,064"), false, "hidden superseded price layer");
    for (const e of samples) {
      assert.equal(e.page, 17);
      const age = e.review.premium_age;
      assert.ok(e.item.includes(age + "歲"));
      const worldwide = e.item.includes("環球");
      const amounts = ceo.premium_sample.rows.filter(row => row.plan.includes("環球") === worldwide)
        .map(row => row["age" + age]);
      assert.equal(amounts.length, 4);
      assert.deepEqual(e.quote.trim().split(/\s+/).map(value => Number(value.replaceAll(",", ""))), amounts);
      const hit = findQuoteHighlights(runs, e.quote);
      assert.equal(hit.status, "matched");
      assert.ok(premiumAgeOnRow(content, hit.spans[0], age));
      assert.equal(premiumAgeOnRow(content, hit.spans[0], String(Number(age) + 1)), undefined);
    }
  } finally { await task.destroy(); }
});

test('CEO5: reviewed age, tiers and recorded row amounts remain bound (metadata only)', () => {
  const samples = evidenceEntries(ceo).filter(e => e.review?.premium_age && !e.review.premium_cells);
  assert.deepEqual(samples.map(e => e.review.premium_age).sort(), ['30','30','60','60']);
  for (const e of samples) {
    assert.equal(e.page,17);
    const age=e.review.premium_age;
    assert.ok(e.item.includes(age+'歲'));
    const worldwide=e.item.includes('環球');
    const amounts=ceo.premium_sample.rows.filter(row=>row.plan.includes('環球')===worldwide).map(row=>row['age'+age]);
    assert.equal(amounts.length,4);
    assert.deepEqual(e.quote.trim().split(/\s+/).map(value=>Number(value.replaceAll(',',''))),amounts);
  }
});

test("CEO5: sixteen age/deductible links are distinct and reject cross-column or plan drift", () => {
  const sample = ceo.premium_sample;
  const link = premiumSourceLinks(ceo, sample);
  const targets = new Map(evidenceEntries(ceo).filter(e => e.review?.premium_cells)
    .map(e => [evidenceHref(ceo.id, e), e]));
  const seen = new Set();
  for (const [i, row] of sample.rows.entries()) {
    for (const key of ["age30", "age60"]) {
      const ref = link(row, key);
      const e = targets.get(ref?.href);
      assert.equal(e?.page, 17);
      assert.equal(e.review.source, sample.source);
      assert.equal(e.review.premium_age, key.slice(3));
      assert.equal(e.review.premium_age_basis, undefined);
      assert.deepEqual(e.review.premium_cells, { firstCell: i % 4, cellCount: 1 });
      assert.ok(e.item.startsWith(row.plan + "：實歲" + key.slice(3) + "歲，"));
      const price = e.quote.split(/\s+/)[i % 4];
      assert.equal(row[key], Number(price.replaceAll(",", "")));
      assert.ok(e.item.includes("首年年繳 HK$" + price + "（"));
      seen.add(ref.href);
      const near = sample.rows[i ^ 1], other = sample.rows[i ^ 4];
      assert.equal(link({ ...row, [key]: near[key] }, key), undefined);
      assert.equal(link({ ...row, plan: near.plan }, key), undefined);
      assert.equal(link({ ...row, [key]: near[key], evidence: near.evidence }, key), undefined);
      assert.equal(link({ ...row, tier: other.tier }, key), undefined);
      assert.equal(link({ ...row, plan: other.plan, [key]: other[key], evidence: other.evidence }, key), undefined);
      const otherAge = key === "age30" ? "age60" : "age30";
      assert.equal(link({ ...row, [key]: row[otherAge], evidence: { [key]: row.evidence[otherAge] } }, key), undefined);
      assert.equal(premiumSourceLinks(ceo, { ...sample, currency: "USD" })(row, key), undefined);
    }
  }
  assert.equal(seen.size, 16);
  assert.equal(seen.size, targets.size);
});

test("CEO5: each selected age and single price sits under the correct printed region and deductible",
  { skip: requiresPrivatePdf }, async () => {
    const entries = evidenceEntries(ceo).filter(e => e.review?.premium_cells);
    const doc = getDocument({ data: new Uint8Array(readFileSync("public" + entries[0].url.split("#")[0])), verbosity: 0 });
    try {
      const pdf = await doc.promise;
      const content = await visiblePdfText(pdf, await pdf.getPage(17));
      const items = content.items.filter(item => "str" in item);
      const runs = items.map(item => item.str);
      const centre = item => item.transform[4] + item.width / 2;
      const printed = label => items.find(x => x.str.trim() === label);
      const regions = [printed("Worldwide"), printed("Worldwide (exclude the United States)")];
      assert.ok(regions[0].transform[4] < regions[1].transform[4]);
      const split = (centre(regions[0]) + centre(regions[1])) / 2;
      const heading = printed("Deductible (HK$)");
      for (const e of entries) {
        const hit = findQuoteHighlights(runs, e.quote, e.review.premium_cells, items);
        assert.equal(hit.status, "matched");
        assert.equal(hit.spans.length, 1);
        const price = hit.spans[0];
        const rate = items[price.start.run];
        assert.equal(price.start.run, price.end.run);
        assert.equal(centre(rate) < split, e.item.startsWith("環球 · "));
        const age = premiumAgeOnRow(content, price, e.review.premium_age);
        assert.ok(age);
        const deductible = e.item.match(/墊底費 HK\$([0-9,]+)：/)[1];
        const headers = items.filter(x => x.str.trim() === deductible &&
          Math.abs(centre(x) - centre(rate)) < 2 &&
          Math.abs(x.transform[5] - heading.transform[5]) < 5);
        assert.equal(headers.length, 1, e.item);
        assert.ok(e.item.includes("年繳 HK$" + rate.str.trim() + "（"));
      }
    } finally { await doc.destroy(); }
  });

const easy = data.products.find(p => p.id === "life-aia");

test("EasyGuard: only the $1M example matches its own age, smoking and sex column", () => {
  const sample = easy.premium_sample;
  const map = new Map(evidenceEntries(easy).filter(e => e.review?.premium_cells).map(e => [e.reviewKey, e]));
  assert.equal(map.size, 8);
  const resolve = premiumSourceLinks(easy, sample);
  assert.equal(sample.rows.length, 4);
  const expected = [[920, 7600], [1300, 15010], [910, 5450], [1200, 10290]];
  for (const [i, r] of sample.rows.entries()) {
    assert.deepEqual([r.age30, r.age60], expected[i]);
    for (const col of ["age30", "age60"]) {
      const entry = map.get(r.evidence[col]);
      assert.equal(entry.page, 4);
      assert.equal(entry.review.premium_age, col.slice(3));
      assert.deepEqual(entry.review.premium_cells, { firstCell: i + 1, cellCount: 1 });
      assert.equal(resolve(r, col).href, evidenceHref(easy.id, entry));
      assert.ok(entry.item.includes("年費率 " + (r[col] / 1000).toFixed(2) + " × 1,000 ＝ HK$" + r[col].toLocaleString("en-US")));
      const neighbour = sample.rows[(i + 1) % 4];
      assert.equal(resolve({ ...neighbour, plan: r.plan }, col), undefined);
      assert.equal(resolve({ ...r, [col]: neighbour[col] }, col), undefined);
      const wrongAge = col === "age30" ? "age60" : "age30";
      assert.equal(resolve({ ...r, [wrongAge]: r[col], evidence: { [wrongAge]: r.evidence[col] } }, wrongAge), undefined);
      for (const change of [{ currency: "USD" }, { scenario: sample.scenario.replace("1,000,000", "2,000,000") }]) {
        assert.equal(premiumSourceLinks(easy, { ...sample, ...change })(r, col), undefined);
      }
    }
  }
});

test("EasyGuard: all eight rates are on their printed row and under the right paired headers",
  { skip: requiresPrivatePdf }, async () => {
    const entries = evidenceEntries(easy).filter(e => e.review?.premium_cells);
    const doc = getDocument({ data: new Uint8Array(readFileSync("public" + entries[0].url.split("#")[0])), verbosity: 0 });
    try {
      const pdf = await doc.promise;
      const content = await visiblePdfText(pdf, await pdf.getPage(4));
      const items = content.items.filter(i => "str" in i);
      const runs = items.map(i => i.str);
      const x = item => item.transform[4] + item.width / 2;
      for (const e of entries) {
        const group = e.item.split("：")[0].split(" · ");
        const hit = findQuoteHighlights(runs, e.quote, e.review.premium_cells, items);
        assert.equal(hit.status, "matched");
        assert.equal(hit.spans.length, 1);
        const [span] = hit.spans;
        const price = items[span.start.run];
        assert.equal(span.start.run, span.end.run);
        const age = premiumAgeOnRow(content, span, e.review.premium_age);
        assert.ok(age && items[age.start.run].str === e.review.premium_age);
        const sameColumn = items.filter(t => t.str.trim() === group[1] + "者" && Math.abs(x(t) - x(price)) < 2);
        assert.equal(sameColumn.length, 1, e.item);
        const sex = items.find(t => t.str.trim() === group[0]);
        assert.ok(Math.abs(x(sex) - x(price)) < 56);
        assert.ok(sex.transform[5] > sameColumn[0].transform[5] && sameColumn[0].transform[5] > price.transform[5]);
        assert.ok(e.item.includes("年費率 " + price.str + " ×"));
      }
    } finally { await doc.destroy(); }
  });

test("EasyGuard: policy backdating, channel limits and the two rebate years stay attached to clause 10", () => {
  assert.match(easy.promo.conditions, /指定渠道.*核保加費.*附加契約及徵費.*2個月及1個月.*保單日期早於申請日/);
  const sources = evidenceEntries(easy).filter(e => e.kind === "citation" && easy.citations[e.index].claim_field === "promo");
  assert.ok(sources.every(e => e.page === 9 && e.review?.source + "#page=9" === easy.promo.source_url));
  assert.ok(sources.some(e => e.quote.includes("首次保費回贈可能會安排後於")));
  assert.ok(sources.some(e => e.quote.includes("保險經紀")));
  assert.ok(sources.some(e => /第1個保單年度終結.*2個月.*第2個保單年度終結.*1個月/.test(e.quote)));
});

const xp = data.products.find(p => p.id === "accident-aia");

test("Xtra Protect: monthly shop quotes cannot stand in for the printed annual premium", () => {
  const [tariff, trial] = premiumExamples(xp, xp.plan_tiers[0]);
  assert.equal(tariff.method, "published-table");
  assert.equal(trial.method, "official-calculator");
  assert.equal(trial.source, xp.official_buy_url);
  assert.match(trial.source, /xtra-protect\/buy-online\/checkout-beginning$/);
  assert.deepEqual(trial.rows.map(r => [r.plan, r.age30, r.age60]), [
    ["計劃1 · 男 · 月繳", 188, 188], ["計劃1 · 女 · 月繳", 188, 188],
  ]);
  assert.ok(trial.rows.every(r => !r.evidence));
  assert.equal(extractItemPrice(xp).numericPrice, 2128);
  assert.deepEqual(premiumExamples(xp, "計劃2"), []);
  const entries = evidenceEntries(xp).filter(e => e.review?.premium_cells?.billingPair);
  assert.equal(entries.length, 2);
  const source = premiumSourceLinks(xp, tariff);
  assert.equal(tariff.rows.length, 2);
  for (const [i, r] of tariff.rows.entries()) {
    const entry = entries.find(e => e.reviewKey === r.evidence.noAge);
    assert.equal(entry.page, 5);
    assert.equal(r.noAge, [2128, 188][i]);
    const period = ["年繳", "月繳"][i];
    assert.equal(r.plan, "計劃1 · " + period);
    assert.deepEqual(reviewedFragments(entry.quote, entry.review), [period, i ? "188" : "2,128"]);
    assert.equal(source(r, "noAge").href, evidenceHref(xp.id, entry));
    for (const change of [
      { evidence: tariff.rows[1 - i].evidence }, { noAge: tariff.rows[1 - i].noAge },
      { plan: tariff.rows[1 - i].plan }, { tier: "計劃2" }, { source: trial.source },
    ]) assert.equal(source({ ...r, ...change }, "noAge"), undefined);
    assert.equal(premiumSourceLinks(xp, { ...tariff, currency: "USD" })(r, "noAge"), undefined);
    assert.equal(premiumSourceLinks(xp, trial)(r, "noAge"), undefined);
    assert.equal(source({ ...r, age30: r.noAge, evidence: { age30: r.evidence.noAge } }, "age30"), undefined);
    for (const invalid of [{firstCell: 2}, {cellCount: 1}, {rateColumn: 1}, {visualRow: true}, {termIllustration: true}]) {
      assert.deepEqual(reviewedFragments(entry.quote, {
        ...entry.review, premium_cells: { ...entry.review.premium_cells, ...invalid },
      }), []);
    }
    for (const invalid of ["月繳 年繳 計劃 1 2,128 188", "年繳 月繳 計劃 2 2,128 188", "年繳 月繳 計劃 1 2,12 188"]) {
      assert.deepEqual(reviewedFragments(invalid, entry.review), []);
    }
  }
});

test("Xtra Protect: each mode marks exactly the column heading and its price, not its neighbour",
  { skip: requiresPrivatePdf }, async () => {
    const entries = evidenceEntries(xp).filter(e => e.review?.premium_cells?.billingPair);
    const doc = getDocument({ data: new Uint8Array(readFileSync("public" + entries[0].url.split("#")[0])), verbosity: 0 });
    try {
      const pdf = await doc.promise;
      const content = await visiblePdfText(pdf, await pdf.getPage(5));
      const items = content.items.filter(i => "str" in i);
      const runs = items.map(i => i.str);
      const x = item => item.transform[4] + item.width / 2;
      for (const entry of entries) {
        const hit = findQuoteHighlights(runs, entry.quote, entry.review.premium_cells, items);
        assert.equal(hit.status, "matched");
        assert.equal(hit.spans.length, 2);
        const [mode, amount] = hit.spans.map(span => {
          assert.equal(span.start.run, span.end.run);
          return items[span.start.run];
        });
        assert.deepEqual([mode.str, amount.str], reviewedFragments(entry.quote, entry.review));
        assert.ok(Math.abs(x(mode) - x(amount)) < 3);
        const distance = mode.transform[5] - amount.transform[5];
        assert.ok(distance > 0 && distance < 30);
      }
    } finally { await doc.destroy(); }
  });

test("Xtra Protect: claim deadlines and exclusions preserve both languages and death benefit exception", () => {
  const refs = xp.citations;
  const deadlines = xp.key_terms.find(t => t.includes("30日書面通知") && t.includes("死亡索償"));
  assert.match(deadlines, /立即.*意外發生日.*損失日後/);
  const notices = refs.filter(c => c.claim_summary === deadlines && c.page === 8);
  for (const language of ["en", "tc"]) assert.ok(notices.some(c => c.url.endsWith(language + "-provisions.pdf#page=8")));
  assert.match(xp.key_terms.join(" "), /90日內須提交損害證明/);
  assert.match(xp.coverage[2].limit, /出院當日起31日內/);
  assert.match(xp.coverage[3].limit, /意外或自然身故/);
  assert.ok(xp.exclusions.every(t => t.includes("除身故體恤津貼外")));
  assert.match(xp.exclusions.at(-1), /健全天然牙齒/);
  assert.equal(xp.coverage[0].limit.includes("共用原有保額100%"), true);
});

test("Asia Superior: the bilingual tariffs agree and Japan's seven-day examples point only to the correct adult cells",
  { skip: requiresPrivatePdf }, async () => {
    const product = data.products.find(p => p.id === "travel-asia-insurance");
    const entries = evidenceEntries(product).filter(e => e.review?.premium_cells);
    assert.equal(entries.length, 2);
    const doc = getDocument({ data: new Uint8Array(readFileSync("public" + entries[0].url.split("#")[0])), verbosity: 0 });
    try {
      const pdf = await doc.promise;
      const read = async no => (await visiblePdfText(pdf, await pdf.getPage(no))).items.filter(x => "str" in x);
      const english = await read(4);
      const chinese = await read(8);
      const tariff = (items, heading, annual) => {
        const start = items.findIndex(x => x.str === heading);
        const end = items.findIndex((x, i) => i > start && x.str.startsWith(annual));
        assert.ok(start >= 0 && end > start);
        const day = items.findIndex((x, i) => i > start && x.str === "1");
        const column = items[day + 2].transform[4] - 8;
        // 30 daily rows plus two per-extra-day bands, six prices each.
        const rates = items.slice(day, end).filter(x => x.transform[4] >= column && /^[\d,]+$/.test(x.str));
        assert.equal(rates.length, 32 * 6);
        const yearly = items.slice(end).filter(x => /^\d,\d{3}$/.test(x.str)).slice(0, 2);
        assert.deepEqual(yearly.map(x => x.str), ["1,700", "2,850"]);
        return [...rates, ...yearly].map(x => x.str);
      };
      const tc = tariff(chinese, "保障期（日）", "全年旅遊計劃");
      assert.deepEqual(tc, tariff(english, "(No. of Days)", "Annual Travel"));
      const runs = chinese.map(x => x.str);
      for (const [i, row] of product.premium_sample.rows.entries()) {
        const e = entries.find(x => x.reviewKey === row.evidence.age30);
        assert.equal(row.evidence.age60, row.evidence.age30);
        assert.equal(e.page, 8);
        assert.deepEqual(e.review.premium_cells, { firstCell: i + 1, cellCount: 1 });
        const hit = findQuoteHighlights(runs, e.quote, e.review.premium_cells, chinese);
        assert.equal(hit.status, "matched");
        assert.equal(hit.spans.length, 1);
        const pos = hit.spans[0].start.run;
        assert.equal(pos, hit.spans[0].end.run);
        const rate = chinese[pos], day = chinese[pos - 2 * (i + 1)];
        assert.equal(day.str, "7");
        assert.equal(rate.transform[5], day.transform[5]);
        assert.equal(rate.str, tc[6 * 6 + i]);
        assert.equal(Number(rate.str), row.age30);
        assert.equal(row.age30, row.age60);
        const centre = rate.transform[4] + rate.width / 2;
        const headers = chinese.filter((x, j) => x.str === "計劃" && x.transform[5] > rate.transform[5] &&
          x.transform[5] - rate.transform[5] < 90 && centre > x.transform[4] &&
          centre < chinese[j + 2].transform[4] + chinese[j + 2].width);
        assert.equal(headers.length, 1);
        assert.equal("計劃" + runs[chinese.indexOf(headers[0]) + 2], row.plan);
      }
    } finally { await doc.destroy(); }
  });
