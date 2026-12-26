import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { premiumAnchor } from "../src/lib/vhis-premium-anchors.ts";
import { standardPremiumAgeNote } from "../src/components/product/vhis-utils.ts";

const json = file => JSON.parse(readFileSync(file));
const prices = json("public/data/vhis-premiums.json");
const readProofs = base => json("src/lib/generated/vhis-anchors/" + base + ".json");
const numeric = values => values.map(v => Number(v.replace(/^(?:HK|US)\$|,/g, "")));

test("Taiping Life: 12 schedules, same two columns but different meanings", () => {
  assert.match(standardPremiumAgeNote("S00039", 0), /15日/);
  let checked = 0;
  for (const base of ["S00039", "F00052", "F00062"]) {
    const proofs = readProofs(base);
    for (const [cert, proof] of Object.entries(proofs)) {
      for (let age = 0; age < 100; age++) {
        const row = premiumAnchor(proofs, cert, proof.officialUrl, age);
        assert.equal(row.page, 1);
        assert.equal(row.renewalOnly, age > 80);
        const offset = age >= 50 ? 2 : 0;
        assert.deepEqual(row.selection, { firstCell: offset, cellCount: 4, secondPair: offset + 4 });
        if (base === "F00062") {
          assert.equal(row.bySex, false);
          assert.equal(row.riderAnchor, undefined);
          assert.equal(row.effectiveDate, "2021-11");
          if (age === 30 && cert === "F00062-01-000-02") assert.deepEqual(row.rates, ["HK$11,577", "HK$11,229"]);
        } else {
          assert.equal(row.bySex, true);
          assert.equal(row.policyForm, "basic");
          assert.equal(row.riderAnchor.policyForm, "rider");
          assert.equal(row.riderAnchor.page, 2);
          assert.deepEqual(row.riderAnchor.selection, row.selection);
          assert.equal(row.effectiveDate, "2021-07-07");
        }
        const all = numeric([...row.rates, ...(row.riderAnchor?.rates ?? [])]);
        checked += all.length;
        if (base === "S00039") {
          const standard = prices.standard.S00039;
          assert.deepEqual(all.slice(0, 2), [standard.male[age], standard.female[age]]);
          if (age === 30) assert.deepEqual(all, [2274.46, 2867.31, 2158.25, 2720.8]);
          if (age === 60) assert.deepEqual(all, [8905.62, 8582.54, 8450.58, 8144.01]);
        } else {
          const lo = Math.min(...all), hi = Math.max(...all);
          assert.deepEqual(prices.flexi[cert].annual[age], lo === hi ? lo : [lo, hi]);
        }
      }
    }
  }
  assert.equal(checked, 3600);
});

test("Taiping Life: mixed age pairs and swapped rider pages cannot produce a quote", () => {
  const proofs = readProofs("S00039");
  const cert = Object.keys(proofs)[0];
  const at = () => premiumAnchor(proofs, cert, proofs[cert].officialUrl, 30);
  const r = proofs[cert].rider.rows[30];
  r[0] = 1;
  assert.equal(at(), null);
  r[0] = 2;
  r[1] = r[1].replace(" 30 ", " 31 ");
  assert.equal(at(), null);
});
