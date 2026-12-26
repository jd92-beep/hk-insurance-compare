import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { premiumAnchor } from "../src/lib/vhis-premium-anchors.ts";
import { standardPremiumAgeNote } from "../src/components/product/vhis-utils.ts";
const json = file => JSON.parse(readFileSync(file));
const cert = "S00016-01-000-02";
const proofs = json("src/lib/generated/vhis-anchors/S00016.json");
const shown = json("public/data/vhis-premiums.json").standard.S00016;
const at = (age, using = proofs) => premiumAnchor(using, cert, proofs[cert].officialUrl, age);

test("S00016: non-smoking comparison columns, smoker columns, infant and renewal markers", () => {
  assert.match(standardPremiumAgeNote("S00016", 0), /15日/);
  assert.equal(at(0).ageLabel, "0");
  assert.equal(at(0).effectiveDate, null);
  for (let age = 0; age <= 99; age++) {
    const row = at(age);
    assert.equal(row.renewalOnly, age >= 81);
    assert.deepEqual(row.rates, [shown.male[age], shown.female[age]].map(n => "HK$" + n.toLocaleString("en-US")));
    assert.equal(row.smokerRates.length, 2);
  }
  assert.deepEqual(at(30).smokerRates, ["HK$3,102","HK$4,540"]);
  assert.deepEqual(at(60).smokerRates, ["HK$12,510","HK$11,827"]);
  for (const age of [0, 80, 81]) {
    const changed = structuredClone(proofs);
    const r = changed[cert].rows[age];
    r[1] = r[1].replace(/^\S+/, age === 80 ? "80*" : String(age));
    assert.equal(at(age, changed), null);
  }
  assert.equal(at(100), null);
});
