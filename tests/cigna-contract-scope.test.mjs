import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { evidenceEntries } from "../src/lib/pdf-evidence.ts";

const records = JSON.parse(readFileSync("public/data/insurance-data.json", "utf8")).products;
const record = id => records.find(r => r.id === id);
const field = (p, name) => p.coverage.find(c => c.item.startsWith(name));

test("HK CGHO: flag two different Gold source conflicts, not a blended limit or blanket denial", () => {
  const p = record("high-end-cigna-global");
  const imaging = field(p, "先進診斷");
  const rehab = field(p, "出院後");
  assert.equal(imaging.page, 19);
  assert.equal(rehab.page, 20);
  assert.match(imaging.limit, /金計劃：[^；]*30,000[^；]*15,000[^；]*確認/);
  assert.match(rehab.limit, /金計劃：[^；]*60日[^；]*10,000[^；]*15,000[^；]*確認/);
  assert.match(field(p, "緊急醫療運送").limit, /另購/);
  assert.match(field(p, "產科保障").limit, /24個月/);
  assert.match(field(p, "牙科保障").limit, /不足12個月.*50%/);
  assert.match(field(p, "先天性疾病").limit, /顯現.*確診/);
  assert.match(field(p, "保障地域外急症").limit, /24小時.*合理可行/);
  assert.match(field(p, "肥胖症手術").limit, /銀計劃：不保.*金計劃：賠70%.*白金計劃：賠80%.*BMI至少40/);
  assert.match(field(p, "不育檢查").limit, /白金計劃：另購.*10,000.*最多四次/);
  assert.ok(p.key_terms.some(t => /住院或日症.*減付20%.*急症.*48小時/.test(t)));
  assert.ok(!p.exclusions.includes("未獲批核之非急症治療"));
  const evidence = evidenceEntries(p).filter(e => e.kind === "coverage");
  assert.ok(evidence.find(e => e.item === imaging.item).review.coverage_heading.includes("Imaging"));
  assert.equal(evidence.find(e => e.item === rehab.item).review.coverage_heading, "Rehabilitation");
});

test("Cigna Plus: separate surgeon-based caps, age-100 renewal conditions and correct illustrated payout", () => {
  const p = record("topup-cigna-plus");
  const caps = ["麻醉師費", "手術室費用"].map(name => field(p, name));
  assert.equal(new Set(caps.map(c => c.quote)).size, 2);
  for (const c of caps) {
    assert.equal(c.page, 6);
    assert.match(c.limit, /應付手術費賠償額35%/);
  }
  assert.match(field(p,"賠償例子").quote, /\$600,000\$42,000\$8,000\$494,334/);
  assert.match(field(p,"地域賠償比例").limit, /較高者.*90%.*50%.*房級/);
  assert.match(field(p,"賠償例子").limit, /85,382\.85.*未交代尾數/);
  assert.ok(p.exclusions.some(t => /可按法例或其他醫保獲賠.*未能.*獲償的部分除外/.test(t)));
  assert.ok(p.exclusions.some(t => t.includes("所有器官移植")));
  assert.ok(p.key_terms.some(t => t.includes("仍提供本計劃") && t.includes("100歲")));
  assert.ok(p.key_terms.some(t => t.includes("不適用信諾免找數")));
  assert.equal(p.premium_available, false);
  assert.ok(!p.premium_sample);
  assert.equal(p.quote_method, "adviser");
  assert.match(p.official_buy_url, /\/plus\/getAQuote$/);
});
