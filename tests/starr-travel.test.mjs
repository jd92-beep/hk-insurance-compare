import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { comparableTiers, scopePlanText } from "../src/lib/plan-scope.ts";
import { premiumExamples } from "../src/lib/premium-sample.ts";
import { evidenceEntries } from "../src/lib/pdf-evidence.ts";

const p = JSON.parse(readFileSync(new URL("../public/data/insurance-data.json", import.meta.url))).products.find(row => row.id === "travel-starr");
const tiers = comparableTiers(p);
const read = (item, i) => scopePlanText(p.coverage.find(r => r.item === item).limit, tiers[i], tiers, "coverage").text;

test("TraveLead: live step-two quotes are for 123869, not Luxe, a per-day formula or a price for a specific birthday", () => {
  assert.equal(tiers.length, 3);
  assert.match(p.official_buy_url, /\/travel-insurance\/123869$/);
  assert.equal(p.premium_available, false);
  const rates = [[100,135,191], [124,176,251], [138,200,293], [251,347,499], [124,176,251], [124,176,251], [248,352,502], [1050,1700,2100], [2100,3400,4200]];
  for (const [i,t] of tiers.entries()) {
    const samples = premiumExamples(p, t.name);
    assert.equal(samples.length, 3);
    const rows = samples.flatMap(s => s.rows);
    assert.ok(samples.every(s => s.method === "official-calculator" && s.source === p.official_buy_url));
    assert.ok(rows.every(r => !r.age30 && !r.age60 && r.tier === t.name));
    assert.deepEqual(rows.map(r => r.noAge), rates.map(amounts => amounts[i]));
    assert.match(rows[4].plan, /中國個人5日/);
    assert.match(rows[8].plan, /全球家庭2人全年/);
  }
});

test("TraveLead: split event tests and caps; no luggage, cancellation or travel delay in Essential", () => {
  for (const item of ["個人行李","行李延誤","旅程延誤","更改行程","取消旅程","提早結束旅程","新冠嚴重疾病取消旅程","外遊警示伸延保障"])
    assert.equal(read(item, 0), "不適用");
  assert.match(read("醫療費用（受傷或患病）",2), /1,500,000.*超過70歲.*減半.*非另加/);
  assert.match(read("回港覆診費用",2), /750,000.*境外.*90日.*較早/);
  assert.match(read("行李延誤",1), /500.*超過6小時.*回港段不保/);
  assert.match(read("旅程延誤",2), /每6小時.*300.*3,000.*超過6.*二選一/);
  assert.match(read("更改行程",2), /4,000.*超過12小時/);
  assert.match(read("新冠醫療及回港覆診伸延",0), /150,000.*途經中國.*兩劑.*65歲.*18歲減半.*保單年度/);
  assert.match(read("新冠嚴重疾病取消旅程",1), /3,800.*兩劑/);
  assert.match(read("外遊警示伸延保障",2), /25%.*50%.*100%.*早1天.*7天/);
  assert.equal(read("租車自負額",1), "不適用");
  assert.match(read("租車自負額",2), /5,000.*一次.*綜合/);
  assert.match(p.key_terms.join(" "), /死亡須15天.*30天內/);
});

test("TraveLead: version-bound scan areas for image-only pages and searchable wording for death notice and route", () => {
  const entries = evidenceEntries(p);
  const scans = entries.filter(e => e.review?.scan_regions);
  assert.equal(scans.filter(e => e.page === 2).length, 3);
  const table = scans.filter(e => e.page === 3);
  assert.equal(table.length, 28);
  for (const row of table) {
    const rect = row.review.scan_regions.at(-1);
    assert.ok(rect.width > 0.4 && rect.width < 0.45 && rect.height < 0.11);
    if (row.index < 18) assert.ok(rect.x + rect.width < 0.50);
    else assert.ok(rect.x > 0.50);
  }
  assert.ok(entries.some(e => e.page === 10 && e.quote.includes("throughandfromChina")));
  assert.ok(entries.some(e => e.page === 31 && e.quote.includes("十五天內通知")));
});

test("TraveLead: claim notice is separate from proof, with both conflicting translations and the English trigger", () => {
  const proof = p.key_terms.findIndex(t => t.includes("提交損失證據"));
  assert.notEqual(proof, -1);
  const term = p.key_terms[proof];
  assert.match(term, /公司根據保單負責的期間結束後90天.*中文.*英文為準.*損失日起1年.*通知.*15或30天/);
  const refs = p.citations.filter(c => c.claim_field === "key_terms[" + proof + "]");
  assert.ok(refs.some(c => c.page === 23 && /ninety\(90\)daysaftertheterminationoftheperiod.*one\(1\)yearafterthedateofsuchloss/.test(c.quote)));
  assert.ok(refs.some(c => c.page === 31 && /損失日期後九十天/.test(c.quote)));
  for (const i of [11, 12]) {
    const text = scopePlanText(p.key_terms[i], tiers[0], tiers, "term").text;
    assert.doesNotMatch(text, /^不適用/);
    assert.match(text, /不代表.*取消/);
  }
  assert.equal(read("取消旅程", 0), "不適用");
  assert.match(read("個人錢財", 2), /已簽署的旅行支票/);
  assert.match(p.coverage[10].limit, /經濟客位.*酒店.*7晚.*不包飲食/);
  assert.match(p.coverage[11].limit, /傷病身故.*經濟客位.*酒店.*5晚.*不包飲食/);
});

test("TraveLead: use English delay trigger and distinguish family eligibility from a trip by an unaccompanied child", () => {
  for (const i of [1, 2]) {
    assert.match(read("行李延誤", i), /延誤或暫時錯置.*實際抵達.*超過6小時/);
    assert.doesNotMatch(read("行李延誤", i), /才送達/);
  }
  const family = p.citations.filter(c => c.claim_summary.includes("單方同行"));
  assert.ok(family.some(c => c.page === 20 && /aged below/i.test(c.quote)));
  assert.ok(family.some(c => c.page === 24 && /legal couple/i.test(c.quote)));
  assert.ok(family.some(c => !c.page && c.quote.includes("其中一位")));
  assert.ok(p.citations.some(c => c.page === 23 && /accidental death.*fifteen/i.test(c.quote)));
  const [year, month, day] = p.premium_sample.checked.split("-");
  assert.ok(p.premium_notes.includes(year + "年" + Number(month) + "月" + Number(day) + "日"));
});
