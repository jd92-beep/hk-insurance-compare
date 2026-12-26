import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { comparableTiers, scopePlanText } from "../src/lib/plan-scope.ts";
import { premiumExamples } from "../src/lib/premium-sample.ts";
import { premiumSourceLinks } from "../src/lib/premium-source-links.ts";
import { rankHomeProducts } from "../src/lib/homeRanking.ts";
import { evidenceEntries } from "../src/lib/pdf-evidence.ts";

const p = JSON.parse(readFileSync(new URL("../public/data/insurance-data.json", import.meta.url))).products.find(row => row.id === "home-qbe");
const tiers = comparableTiers(p);
const read = (item, n) => scopePlanText(p.coverage.find(r => r.item === item).limit, tiers[n], tiers, "coverage").text;

test("QBE Home Plus new business: match the seven gross tariff and seven saleable quote bands for both audiences without age interpolation", () => {
  assert.equal(tiers.length, 6);
  assert.match(p.official_buy_url, /^https:\/\/hk-customer\.qbe\.com\/home\//);
  assert.ok(p.source_urls.every(u => !/mil\./i.test(u)));
  assert.ok(p.coverage.every(c => /home-plus/.test(c.source_url)));
  const rates = [[641,754,1265],[885,1041,1697],[1125,1323,2180],[1447,1702,2709],[1755,2065,3387],[2049,2410,3956],[2224,2617,4163]];
  for (const [i, tier] of tiers.entries()) {
    const [paper, online] = premiumExamples(p, tier.name);
    assert.equal(paper.method, "published-table");
    assert.equal(online.method, "official-calculator");
    assert.equal(online.source, p.official_buy_url);
    const links = premiumSourceLinks(p, paper);
    for (const series of [paper, online]) {
      assert.deepEqual(series.rows.map(r => r.noAge), rates.map(r => r[i % 3]));
      assert.ok(series.rows.every(r => !r.age30 && !r.age60));
    }
    for (const [j, row] of paper.rows.entries()) {
      assert.equal(links(row,"noAge").page, 9);
      assert.match(links(row,"noAge").summary, new RegExp("建築" + ["0-500","501-700","701-1000","1001-1500","1501-2000","2001-2500","2501-3000"][j] + "呎"));
      assert.equal(links(row,"noAge").summary.includes(tier.name.replace(/^(住客|出租業主)/, "")), true);
    }
    assert.match(online.rows[0].plan, /實用0-400/);
    assert.match(online.rows[6].plan, /實用2001-2400/);
  }
});

test("QBE Home Plus: no landlord pet/helper cover, separate daily limit and temporary housing deductible and no MIL age overlap", () => {
  const petTerm = p.key_terms.find(t => t.includes("寵物定義"));
  assert.match(scopePlanText(petTerm, tiers[2], tiers, "term").text, /家貓或家犬.*商業/);
  assert.equal(scopePlanText(petTerm, tiers[4], tiers, "term"), null);
  const upgrade = p.key_terms.find(t => t.includes("另加 HK$288"));
  assert.match(scopePlanText(upgrade, tiers[0], tiers, "term").text, /288.*10,000,000/);
  assert.match(read("家居財物", 2), /1,500,000/);
  assert.match(read("臨時居所", 2), /10%.*每日HK\$2,500.*並非定額津貼/);
  for (const j of [0, 1]) assert.match(read("臨時居所", j), /每日HK\$1,500/);
  assert.match(read("臨時居所自負額", 2), /2,500.*自負額表/);
  assert.match(read("個人意外", 0), /免費.*自選.*承保表/);
  assert.match(read("水管爆裂及溢水", 1), /清渠費.*喉管.*實物損毀/);
  assert.equal(read("租客拖欠租金條件", 1), "不適用");
  assert.match(read("租客拖欠租金條件", 5), /1個月.*扣除按金.*14日/);
  for (const key of ["寵物臨時寄宿","家傭個人物品","自選家傭僱主責任","臨時居所","自選指定個人貴重物品"]) {
    assert.equal(read(key, 3), "不適用");
    assert.notEqual(read(key, 0), "不適用");
  }
  assert.match(read("個人意外", 0), /16–65.*100,000.*3–15.*20,000/);
  const links = evidenceEntries(p);
  for (const index of [40,41]) {
    const x = links.find(e => e.kind === "coverage" && e.index === index);
    assert.equal(x.page, 8);
    assert.match(x.quote, /20,000or20%.*30,000or30%/);
  }
  const rank = group => rankHomeProducts([p],group)[0];
  assert.equal(rank("leaks").score,90);
  assert.equal(rank("helper").score,85);
  const source = p.citations.find(c => c.page === 5 && c.claim_field === 'coverage[3]' && c.quote.includes('perday'));
  assert.match(source.quote, /1,500perday.*1,500perday.*2,500perday/);
  assert.equal(rank("owner").rows.find(row=>row.evidence?.id==="lodging").points, 6.3);
  const stale = structuredClone(p);
  stale.coverage[4].limit = 'unknown';
  assert.equal(rankHomeProducts([stale], "owner")[0].rows.find(row => row.evidence?.id === "lodging").points, null);
  assert.equal(rank("landlord").rows.find(row=>row.evidence?.id==="default").points,15);
});
