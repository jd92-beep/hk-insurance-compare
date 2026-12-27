import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { comparableTiers, scopePlanText } from "../src/lib/plan-scope.ts";

const { products } = JSON.parse(readFileSync("public/data/insurance-data.json"));
const compact = text => text.normalize("NFKC").replace(/[。\s;.:,]/gu, "");

// Independent check against the labelled catalogue, including the second
// and later sentences of a condition and terms shared by only two tiers.
for (const id of ["travel-aig", "motor-aig"]) {
  test(id + ": selecting a tier neither drops a qualifying sentence nor adds another tier's benefits", () => {
    const product = products.find(p => p.id === id);
    const tiers = comparableTiers(product);
    assert.deepEqual(tiers.map(t => t.name), id === "travel-aig"
      ? ["基本", "優悠", "超卓"] : ["第三者保險", "汽車全保"]);
    for (const field of ["key_terms", "exclusions", "coverage"]) {
      for (const [i, row] of product[field].entries()) {
        const text = typeof row === "string" ? row : row.limit;
        for (const tier of tiers) {
          const label = field + "[" + i + "] " + tier.name;
          const actual = scopePlanText(text, tier, tiers, field === "coverage" ? "coverage" : "term");
          let expected = "";
          if (text.startsWith("所有計劃均適用：")) {
            expected = text;
          } else if (text.startsWith("共同條款（")) {
            const [group, wording] = text.slice("共同條款（".length).split("）：");
            assert.equal(group, "優悠、超卓");
            if (group.split("、").includes(tier.name)) expected = wording;
          } else {
            const [values, conditions] = text.split("；適用條件：");
            const named = values.split("；");
            assert.ok(named.every(part => tiers.some(t => part.startsWith(t.name + "："))), label);
            const part = named.find(x => x.startsWith(tier.name + "："));
            if (part) {
              expected = part.slice(tier.name.length + 1);
              if (conditions && expected !== "不適用") expected += "適用條件：" + conditions;
            }
          }
          assert.equal(compact(actual?.text ?? ""), compact(expected), label);
        }
      }
    }
  });
}
