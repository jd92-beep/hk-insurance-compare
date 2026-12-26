import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { compareBenefits } from "../src/components/compare/benefit-sources.ts";
import { premiumExamples } from "../src/lib/premium-sample.ts";
import { premiumSourceLinks } from "../src/lib/premium-source-links.ts";

const home = JSON.parse(readFileSync("public/data/insurance-data.json")).products.find(p => p.id === "home-chubb");

test("MyHomeGuard: high/low rise prices come from six distinct cells, not the 2020 table or a DIY illustration", () => {
  const [sample] = premiumExamples(home);
  assert.equal(sample.method, "published-table");
  assert.deepEqual(sample.rows.map(row => row.noAge), [718, 1058, 1738, 1139, 1764, 3160]);
  assert.deepEqual(premiumExamples(home, home.plan_tiers[3]), []);
  const link = premiumSourceLinks(home, sample);
  const refs = new Set();
  for (const row of sample.rows) {
    const hit = link(row, "noAge");
    assert.equal(hit.page, 4);
    assert.ok(hit.summary.startsWith(row.plan + "全年基本保費"));
    refs.add(hit.href);
    assert.equal(link({ ...row, noAge: row.noAge === 718 ? 1058 : 718 }, "noAge"), undefined);
  }
  assert.equal(refs.size, 6);
});

test("MyHomeGuard: mixed benefits retain each level, common conditions and the add-on restrictions", () => {
  const rows = compareBenefits([home]);
  assert.equal(rows.flatMap(r => r.entries[0]).length, home.coverage.length);
  for (const [key, restriction] of [["contents", "每件或每套"], ["valuables", "須另購及申報"], ["renovation", "只限另購建築物保障"]]) {
    const group = rows.find(r => r.key === key).tiers[0];
    assert.deepEqual(group.rows.map(r => r.label), home.plan_tiers);
    assert.ok(group.notes.some(n => n.includes(restriction)));
  }
  const docs = home.coverage.find(c => c.item.includes("個人文件補領"));
  assert.match(docs.limit, /計劃A：HK\$15,000；計劃B：HK\$25,000；計劃C：HK\$50,000；DIY Plan：投保額的5%/);
  assert.match(home.coverage.find(c => c.item.includes("家庭盜竊")).limit, /5,000.*家傭/);
  assert.match(home.coverage.find(c => c.item.includes("租金損失")).limit, /另購.*不是欠租/);
});
