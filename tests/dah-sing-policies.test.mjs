import { requiresPrivatePdf } from './helpers/pdf-test-scope.mjs';
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { premiumAnchor } from "../src/lib/vhis-premium-anchors.ts";
import { standardPremiumAgeNote, standardPremiumBasis } from "../src/components/product/vhis-utils.ts";
import { findQuoteHighlights, evidenceEntries } from "../src/lib/pdf-evidence.ts";
import { visiblePdfText } from "../src/lib/pdf-visible-text.ts";
import { externalPageCue } from "../src/lib/external-page-cue.ts";
import { comparableTiers, scopePlanText } from "../src/lib/plan-scope.ts";
import { promoDisplay } from "../src/lib/premium-display.ts";

const read = path => JSON.parse(readFileSync(path, "utf8"));
const get = id => read("public/data/insurance-data.json").products.find(p => p.id === id);
const cert = "S00019-01-000-03";
const proofs = read("src/lib/generated/vhis-anchors/S00019.json");
const proof = proofs[cert];
const at = (age, data = proofs) => premiumAnchor(data, cert, proof.officialUrl, age);

test("Private motor: distinguish per-event medical, per-period glass and per-service limits", () => {
  const p = get("motor-dah-sing");
  const tiers = comparableTiers(p);
  assert.deepEqual(tiers.map(t => t.name), ["第三者責任保障", "綜合保障"]);
  const covers = tiers.map(tier => p.coverage.filter(r => scopePlanText(r.limit, tier, tiers)));
  assert.deepEqual(covers[0].map(r => r.item), ["第三者死亡或身體受傷責任", "第三者財物損毀責任", "電動車充電設備公眾責任"]);
  assert.equal(covers[1].length, p.coverage.length);
  for (const [label, page, clause, source] of [
    ["醫療費用",10,/每宗事故合計最多 HK\$5,000/,/醫療費用.*港幣5,000/],
    ["前擋風玻璃",5,/每個保險期合共 HK\$5,000/,/5,000peranyone\(1\)periodofinsurance/],
    ["同款新車",11,/出廠後12個月內/,/出廠後十二/],
    ["24小時拖車",11,/每次服務上限 HK\$2,000/,/拖車服務/],
    ["臨時代用汽車",11,/超過48個工作小時/,/四十八\(48\)個工作小時/]
  ]) {
    const row = p.coverage.find(c => c.item.startsWith(label));
    assert.equal(row.page, page);
    assert.match(row.limit, clause);
    assert.match(row.quote, source);
  }
  assert.ok(evidenceEntries(p).filter(e => e.kind === "coverage").every(e => e.review));
  assert.ok(p.key_terms.some(t => /未記名並非一概不保/.test(t)));
  assert.equal(p.premium_available, false);
  assert.equal(p.premium_sample, undefined);
  const promo = promoDisplay(p, new Date("2026-12-31T15:59:59Z"));
  assert.match(promo.note, /其他公司有效續保通知書保費九折/);
  assert.equal(promoDisplay(p, new Date("2026-12-31T16:00:00Z")).present, false);
});

test("Personal Protector: four benefits point to the benefit table, not the price table", () => {
  const p = get("accident-dah-sing");
  const entries = evidenceEntries(p);
  for (const [label, heading] of [["跌打", "跌打"], ["指定意外", "雙倍賠償"], ["配偶", "配偶額外保障"], ["火葬", "火葬及運返"]]) {
    const e = entries.find(e => e.kind === "coverage" && e.item.startsWith(label));
    assert.equal(e.page, 3);
    assert.ok(e.review.coverage_heading.includes(heading));
    assert.doesNotMatch(e.quote, /每年保費|1,700/);
  }
  assert.equal(p.quote_method, "adviser");
  assert.deepEqual(p.premium_sample.rows.map(r => [r.plan, r.age30, r.age60]), [["計劃A",900,900], ["計劃B",1700,1700]]);
  for (const r of p.premium_sample.rows) {
    assert.equal(r.evidence.age30, r.evidence.age60);
    const e = entries.find(e => e.reviewKey === r.evidence.age30);
    assert.equal(e.page, 4);
    assert.equal(e.review.premium_cells.firstCell, r.plan === "計劃A" ? 0 : 1);
  }
  const wording = entries.find(e => e.kind === "citation" && e.quote.includes("酌情決定下"));
  assert.equal(wording.page, 12);
  assert.equal(wording.review, undefined);
  assert.ok(externalPageCue(wording));
});

test("Dah Sing: age, sex, and smoking panels match the PDF on all three pages", { skip: requiresPrivatePdf }, async () => {
  const shown = read("public/data/vhis-premiums.json").standard.S00019;
  const task = getDocument({ data: new Uint8Array(readFileSync("public" + proof.localUrl)), verbosity: 0, useSystemFonts: true });
  let checked = 0;
  try {
    const doc = await task.promise;
    for (const [pageNo, start, end] of [[1,0,35], [2,36,70], [3,71,99]]) {
      const page = await doc.getPage(pageNo);
      const layout = (await visiblePdfText(doc, page)).items.filter(item => "str" in item);
      for (let age = start; age <= end; age++) {
        const row = at(age);
        assert.equal(row.page, pageNo);
        assert.equal(row.renewalOnly, age > 80);
        const hit = findQuoteHighlights(layout.map(x => x.str), row.quote, row.selection, layout);
        assert.equal(hit.status, "matched");
        const cells = layout.slice(hit.spans[0].start.run, hit.spans.at(-1).end.run + 1).filter(c => c.str.trim());
        assert.ok(cells.every(x => Math.abs(x.transform[5] - cells[0].transform[5]) < 2));
        const order = cells.sort((a, b) => a.transform[4] - b.transform[4]).map(x => x.str.trim()).join("").replace(/\s/g, "");
        const label = String(age) + (age > 80 ? "*" : "");
        assert.deepEqual(row.rates, [shown.male[age], shown.female[age]].map(v => "HK$" + v.toLocaleString("en-US")));
        assert.equal(row.smokerRates?.length ?? 0, age >= 18 ? 2 : 0);
        const rendered = rates => (rates ?? []).map(v => v.slice(3)).join("");
        assert.equal(order, label + rendered(row.rates) + label + rendered(row.smokerRates));
        checked += 2 + (row.smokerRates?.length ?? 0);
      }
    }
  } finally {
    await task.destroy();
  }
  assert.equal(checked, 364);
  assert.deepEqual(at(30).smokerRates, ["HK$3,529", "HK$4,653"]);
  assert.deepEqual(at(60).smokerRates, ["HK$13,096", "HK$13,195"]);
});

test("S00019 cannot mistake blank smoker prices, two age labels or renewal markers", () => {
  assert.equal(standardPremiumBasis("S00019"), "非吸煙者");
  assert.match(standardPremiumAgeNote("S00019",0), /15日/);
  const example = read("src/lib/generated/vhis-price-examples.json").S00019;
  assert.deepEqual([example.amount, example.femaleAmount, example.nonSmoker, example.effectiveDate], [3208,4230,true,"2019-04-01"]);
  for (const [age, transform] of [[17, x => x + " 3,000 3,000"], [30,x => x.replace(" 30 ", " 31 ")],
    [60,x => x.replace(/\s+\S+$/, "")], [81,x => x.replaceAll("*","")]]) {
    const data = structuredClone(proofs);
    data[cert].rows[age][1] = transform(data[cert].rows[age][1]);
    assert.equal(at(age, data), null);
  }
  assert.equal(at(100), null);
  const p = get("medical-dah-sing");
  assert.equal(p.plan_tiers.length, 1);
  assert.match(p.key_terms.join(" "), /15日至80歲/);
  assert.match(p.key_terms.join(" "), /2022年11月11日/);
  assert.match(p.premium_notes, /0\.09/);
  assert.match(p.premium_notes, /徵費率.*0\.1%/);
  assert.match(p.official_buy_url, /dahsinginsurance\.com\/download/);
  assert.match(p.key_terms.join(" "), /英文寫未滿18歲、中文寫11歲以下/);
  assert.match(p.key_terms.join(" "), /聲明第6項.*核保結果/);
  assert.match(p.key_terms.join(" "), /同類調整標準保費/);
  const forms = evidenceEntries(p).filter(e => e.url.includes("proposal-mev112025-a.pdf"));
  assert.ok([1,2,4,8,11,12].every(n => forms.some(e => e.page === n)));
  assert.ok(forms.every(e => e.review?.source.includes("/Z47FUHJ9/") && !externalPageCue(e)));
  assert.match(p.coverage[0].quote, /每年保障限額.*420,000/);
  const outpatient = evidenceEntries(p).find(e => e.kind === "coverage" && e.item.startsWith("入院前"));
  assert.match(outpatient.review.highlight_segments[0], /日間手術前後的門診護理/);
});

test("JourneySure: the COVID endorsement modifies the exclusion; unverified price is not a sample", () => {
  const p = get("travel-dah-sing");
  assert.deepEqual(p.plan_tiers, ["金計劃","鑽石計劃"]);
  assert.match(p.exclusions.join(" "), /指定新冠延伸除外/);
  assert.match(p.coverage[0].limit, /75歲或以下 HK\$500,000，超過75歲 HK\$250,000/);
  assert.match(p.coverage[11].limit, /40,000.*按金由受保人承擔.*第2節/);
  assert.match(p.coverage[14].limit, /恢復原行程或返港.*不另增上限/);
  assert.match(p.coverage[21].limit, /首個可用替代交通.*延誤時間及原因證明/);
  assert.match(p.coverage[24].limit, /14日起算方向中英文不同/);
  for (const [index, page, evidence] of [
    [0, 6, /overseventy-five.*50%/], [11, 6, /bornebytheInsuredPerson/],
    [14, 27, /TransportTicketexpenses/], [21, 8, /firstavailablealternative/],
    [24, 27, /fourteen\(14\)daysfrom/],
  ]) {
    assert.ok(p.citations.some(c => c.claim_field === 'coverage[' + index + ']' && c.page === page && evidence.test(c.quote)));
  }
  assert.equal(p.premium_available, false); // Not a tariff suitable for ranking.
  assert.equal(p.premium_sample.method, "official-calculator");
  assert.equal(p.premium_sample.source, p.official_buy_url);
  assert.deepEqual(p.premium_sample.rows.map(r => r.noAge), [237,386]);
  assert.deepEqual(p.premium_trials[1].rows.map(r => r.noAge), [190,293]);
  assert.match(p.premium_trials[2].scenario, /2成人、2子女，合計/);
  assert.deepEqual(p.premium_trials[2].rows.map(r => r.noAge), p.premium_sample.rows.map(r => 2 * r.noAge));
  assert.deepEqual(p.premium_trials[0].rows.map(r => r.noAge), [1750,2500]);
  const history = p.premium_trials.filter(t => t.observationOnly);
  assert.deepEqual(history.map(s => s.rows.map(r => r.noAge)), [[165.9,270.2],[1225,1750],[133,205.1],[331.8,540.4]]);
  assert.ok([p.premium_sample, ...p.premium_trials].every(sample =>
    sample.rows.every(row => !("age30" in row || "age60" in row)) &&
    sample.conditions.includes("未填優惠碼")));
  assert.equal(p.promo.valid_until, "2026-12-31");
  assert.match(p.promo.conditions, /分行.*熱線.*流動理財.*銀行網頁/);
  assert.match(p.coverage[16].limit, /事故發生起24小時.*發現即報、3日內書面/);
  assert.match(p.key_terms[8], /收到公司提供.*中文.*原期限後180日/);
  assert.match(p.coverage[33].limit, /繩索.*5,000米.*歧義/);
  for (const i of [8, 9]) assert.match(p.coverage[i].limit, /未滿18或超過75歲.*50%/);
  for (const [index, page, wording] of [
    [16, 7, /fromtheoccurrenceoftheincident/],
    [33, 11, /ropesorguidesataltitudelimitgreaterthan/],
    [28, 10, /entrytoorexitfrom/],
  ]) {
    assert.ok(p.citations.some(c => c.claim_field === 'coverage[' + index + ']' && c.page === page && wording.test(c.quote.replace(/\s/g, ""))));
  }
  assert.equal(p.promo.code, undefined);
  assert.match(p.key_terms.join(" "), /英文用 from，方向有歧義/);
  assert.match(p.coverage.find(c => c.item === "縮短行程保障").limit, /直接回港.*二選一/);
  assert.match(p.key_terms.join(" "), /最低不退 HK\$500/);
  const tp = evidenceEntries(p).filter(e => e.url.includes("journeysure-tp-tr4c012025.pdf"));
  assert.ok([5,8,13,20,25,27,29,30].every(n => tp.some(e => e.page === n)));
  assert.ok(tp.every(e => e.review?.source.endsWith("/file/TP/policy_wordings.pdf") && !externalPageCue(e)));
  assert.ok(evidenceEntries(p).filter(e => e.kind === "citation" || e.kind === "coverage").every(e => e.review));
});

test("HomeSure: schedule limits, pet sublimits and premium rows follow their own source", () => {
  const p = get("home-dah-sing");
  const row = s => p.coverage.find(c => c.item.includes(s));
  for (const [item, b, c] of [["清理碎礫","6,000","12,000"], ["冷藏食物","3,000","6,000"]]) {
    const r = row(item);
    assert.equal(r.limit, "計劃A：不適用；計劃B：HK$" + b + "；計劃C：HK$" + c + "。");
    assert.ok(r.quote.endsWith("不適用" + b + c));
    assert.ok(r.source_url.endsWith("hms092024.pdf#page=12"));
  }
  assert.match(row("自選寵物醫療費用").limit, /3,500（每年總額，包括X光/);
  assert.match(row("：X光及化驗").limit, /2,000.*1,000/);
  assert.match(p.key_terms.join(" "), /付租租客已在法庭被起訴/);
  assert.match(p.key_terms[46], /adjusted loss.*xii.*xiii/);
  assert.match(p.exclusions[9], /受保財產實物損毀/);
  for (const [index, tier] of comparableTiers(p).entries()) {
    const terms = scopePlanText(p.key_terms[4], tier, comparableTiers(p), "term").text;
    const price = scopePlanText(p.premium_notes, tier, comparableTiers(p), "premium-note").text;
    assert.match(terms, /家庭成員合資格財物/);
    assert.equal(terms.includes("不保貴重財物"), index === 0);
    assert.match(price, /另購樓宇每年/);
    assert.equal(price.includes("寵物醫療另購"), index !== 0);
  }
  assert.match(p.exclusions.join(" "), /首14日/);
  assert.deepEqual(p.premium_sample.rows.map(x => x.noAge), [530,680,1080]);
  assert.deepEqual(p.premium_trials[0].rows.map(x => x.noAge), [371,476,756]);
  assert.equal(p.premium_trials[0].source, p.official_buy_url);
  assert.match(p.premium_trials[0].conditions, /24小時保安/);
  assert.deepEqual(p.premium_sample.rows.map(row =>
    evidenceEntries(p).find(e => e.reviewKey === row.evidence.noAge).review.premium_cells.firstCell), [0,1,2]);
  assert.equal(p.promo.valid_until, "2026-12-31");
});

test("MaidSure: four insured groups, six comprehensive-only extras, 7 separate whole-term prices", () => {
  const p = get("domestic-helper-dah-sing");
  const tiers = comparableTiers(p);
  assert.deepEqual(tiers.map(t => t.name), ["基本計劃", "綜合計劃", "本地家務助理", "陪月員"]);
  const benefits = tiers.map(tier => p.coverage.filter(r => scopePlanText(r.limit, tier, tiers)));
  assert.deepEqual(benefits.map(rows => rows.length), [5, 12, 1, 1]);
  assert.deepEqual(benefits.slice(2).map(rows => rows[0].item), ["僱主責任", "僱主責任"]);
  const entries = evidenceEntries(p);
  for (const [name, limit] of [["牙科醫療", /1,500/], ["送返回國", /20,000/], ["服務中斷", /超過24小時.*6,000/]]) {
    const row = p.coverage.find(c => c.item === name);
    const entry = entries.find(e => e.kind === "coverage" && e.item === name);
    assert.equal(entry.page, 3);
    assert.match(row.limit, limit);
    assert.ok(entry.quote.startsWith(name));
    const [label, amount] = entry.review.scan_regions;
    assert.ok(label.x < 0.15 && amount.x > 0.49 && amount.y > label.y);
  }
  assert.ok(p.exclusions.some(x => /生效後連續3個月/.test(x)));
  assert.ok(p.key_terms.some(x => /合計.*10,000.*14天/.test(x)));
  const rows = p.premium_sample.rows;
  assert.deepEqual(rows.map(r => r.noAge), [450,800,680,1088,300,500,500]);
  const priceBoxes = rows.map(r => {
    const e = entries.find(e => e.reviewKey === r.evidence.noAge);
    assert.equal(e.page, 5);
    const [term, box] = e.review.scan_regions;
    assert.equal(term.y, box.y);
    assert.ok(term.x < box.x);
    return [box.x, box.y].join(":");
  });
  assert.equal(new Set(priceBoxes).size, 7);
  const cues = entries.filter(e => externalPageCue(e));
  assert.equal(cues.length, 43);
  for (const [page, phrase] of [[12,"受保人在香港受僱工作期間"],[10,"政府根據融資協議所支付的賠款"],[14,"本公司可七（7）天前郵遞"],[13,"年齡已超逾六十六（66）歲"]]) {
    assert.ok(cues.some(e => e.quote === phrase && e.page === page));
  }
  assert.match(p.coverage[2].limit, /每次住院.*每宗事故/);
  assert.match(p.coverage[5].limit, /服務中斷.*每日房膳費/);
  assert.match(p.coverage[10].limit, /患病（中文寫感染疾病）/);
  assert.ok(p.key_terms.some(k => /拒絕日起12個曆月.*仲裁/.test(k)));
  assert.equal(promoDisplay(p, new Date("2026-12-31T16:00:00Z")).present, false);
});


test("PET042026: all 16 headings, summary versus detailed renewal limits, and entry versus expiry", () => {
  const p = get("pet-dah-sing");
  assert.equal(p.source_document_version, "PET042026");
  const entries = evidenceEntries(p);
  const coverage = entries.filter(e => e.kind === "coverage");
  assert.equal(coverage.length, 16);
  assert.ok(coverage.every(e => e.page === 15 && e.review?.coverage_heading));
  const tiers = comparableTiers(p);
  assert.deepEqual(tiers.map(t => t.name), ["標準", "至尊"]);
  const limits = i => tiers.map(t => scopePlanText(p.coverage[i].limit, t, tiers)?.text);
  for (const i of [6,7]) {
    const [basic, high] = limits(i);
    assert.equal(basic, "不涵蓋");
    assert.match(high, /12個月/);
  }
  assert.match(limits(2)[0], /不包CT或MRI/);
  assert.match(limits(2)[1], /分項 HK\$10,000/);
  assert.match(limits(14)[0], /500.*未滿4歲.*滿6歲.*800/);
  const conditional = p.citations.filter(c => c.claim_field === "coverage[14]");
  assert.deepEqual(conditional.filter(c => /800/.test(c.quote)).map(c => c.page), [22,7]);
  assert.ok(p.key_terms.some(t => /9至13歲.*核保/.test(t)));
  assert.ok(p.key_terms.some(t => /14歲自動終止/.test(t)));
  assert.ok(p.key_terms.some(t => /5%.*10%.*15%/.test(t)));
  assert.ok(p.exclusions.some(t => /雙側性/.test(t)));
  assert.ok(limits(1).every(x => /首次入院所屬保險期/.test(x)));
  assert.ok(limits(2).every(x => /第1c節不重複/.test(x)));
  assert.ok(limits(4).every(x => /與手術有關/.test(x)));
  assert.ok(limits(9).every(x => /香港牌照.*疫苗/.test(x)));
  assert.ok(limits(10).every(x => /獸醫證明.*最近合適/.test(x)));
  assert.ok(p.exclusions.some(t => /流行病.*須呈報/.test(t)));
  assert.ok(p.key_terms.some(t => /補件.*60日/.test(t)));
  assert.ok(p.key_terms.some(t => /身份證.*18歲/.test(t)));
  assert.equal(p.premium_available, false);
  assert.equal(p.premium_sample, undefined);
  assert.equal(promoDisplay(p, new Date("2026-12-31T16:00:00Z")).present, false);
});
