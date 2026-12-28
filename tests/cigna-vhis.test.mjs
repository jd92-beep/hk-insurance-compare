import { requiresPrivatePdf } from './helpers/pdf-test-scope.mjs';
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { premiumAnchor } from "../src/lib/vhis-premium-anchors.ts";
import { visiblePdfText } from "../src/lib/pdf-visible-text.ts";
import { findQuoteHighlights } from "../src/lib/pdf-evidence.ts";
import { standardAt, flexiAt } from "../src/lib/vhis-premium.ts";
import { vhisLevelRows } from "../src/lib/vhis-levels.ts";
import { standardPremiumAgeNote } from "../src/components/product/vhis-utils.ts";

const read = path => JSON.parse(readFileSync(path, "utf8"));
const rates = read("public/data/vhis-premiums.json");
const all = Object.assign({}, ...["S00031", "F00012", "F00016"].map(b => read("src/lib/generated/vhis-anchors/" + b + ".json")));
const product = read("public/data/insurance-data.json").products.find(p => p.id === "medical-cigna");
const num = s => Number(s.replace(/HK\$|,/g, ""));

test("Cigna: both payment modes select only the age and applicable smoking columns, not the adjacent 50-year panel", { skip: requiresPrivatePdf }, async () => {
  assert.equal(Object.keys(all).length, 10);
  let values = 0;
  for (const [cert, proof] of Object.entries(all)) {
    const task = getDocument({ data: new Uint8Array(readFileSync("public" + proof.localUrl)), verbosity: 0, useSystemFonts: true });
    try {
      const doc = await task.promise;
      assert.equal(proof.effectiveDate, "2026-07-01");
      for (const monthly of [false, true]) {
        const page = await doc.getPage(monthly ? 2 : 1);
        const layout = (await visiblePdfText(doc, page)).items.filter(item => "str" in item);
        const runs = layout.map(x => x.str);
        for (let age = 0; age < 100; age++) {
          const m = premiumAnchor(all, cert, proof.officialUrl, age, undefined, false, monthly);
          const msg = [cert, age, monthly ? "monthly" : "annual"].join(" ");
          assert.equal(m.page, page.pageNumber, msg);
          assert.equal(m.period, monthly ? "monthly" : "annual", msg);
          assert.equal(m.bySmoking, true, msg);
          assert.equal(m.renewalOnly, age > 80, msg);
          const match = findQuoteHighlights(runs, m.quote, m.selection, layout);
          assert.equal(match.status, "matched", msg);
          // Sort by horizontal position: the PDF text stream stores the left age second.
          const marked = match.spans.map(s => layout[s.start.run]).sort((a,b) => a.transform[4] - b.transform[4]);
          const printedAge = marked.shift();
          assert.equal(printedAge.str.trim(), String(age) + (age > 80 ? "*" : ""), msg);
          assert.equal(marked.length, age < 18 ? 1 : 2, msg);
          assert.ok(marked.every(x => Math.abs(x.transform[5] - printedAge.transform[5]) < 2), msg);
          assert.deepEqual(m.rates.map(num), marked.map(cell => num(cell.str)), msg);
          values += marked.length;
          if (monthly) continue;
          if (cert.startsWith("S")) {
            const row = standardAt(rates, "S00031", age);
            assert.equal(row.male, row.female);
            assert.equal(row.male, num(m.rates[0]));
            assert.deepEqual(row.smokingRates, { nonSmoker: row.male, smoker: age < 18 ? null : num(m.rates[1]) });
          } else {
            const row = flexiAt(rates, cert, age);
            assert.equal(rates.flexi[cert].smoking_columns, true);
            assert.deepEqual([row.min, row.max], [num(m.rates[0]), num(m.rates.at(-1))], msg);
          }
        }
      }
    } finally { await task.destroy(); }
  }
  assert.equal(values, 3640);
});

test("Cigna: reject a misplaced row, stale version, unknown age and monthly/annual mixups", () => {
  const cert = "S00031-01-000-02", proof = all[cert];
  const at = (p, age = 30, monthly = false) => premiumAnchor({[cert]:p}, cert, proof.officialUrl, age, undefined, false, monthly);
  assert.deepEqual(at(proof).rates.map(num), [3089,3602]);
  assert.deepEqual(at(proof,30,true).rates.map(num), [269,313]);
  assert.deepEqual(at(proof,60).rates.map(num), [9131,10617]);
  assert.equal(at(proof,100), null);
  assert.equal(at({...proof, sha256:"bad"}), null);
  assert.equal(at({...proof, monthly:{...proof.monthly, rows: proof.rows}}, 30, true), null);
  const misplaced = structuredClone(proof);
  misplaced.rows[30] = proof.rows[31];
  assert.equal(at(misplaced), null);
  assert.equal(at(misplaced,80), null);
  assert.match(standardPremiumAgeNote("S00031",0), /15日/);
});

test("Cigna: contract takes precedence over the brochure and room-specific benefits remain distinct", () => {
  const rows = vhisLevelRows(product);
  assert.equal(rows.length, 10);
  for (const r of rows) {
    const proof = all[r.cert];
    const age30 = premiumAnchor(all, r.cert, proof.officialUrl, 30);
    assert.match(r.premium, /30歲年繳標準保費，非吸煙/);
    for (const price of age30.rates) assert.ok(r.premium.includes(price.replace(".00","")));
    assert.match(r.limit, r.cert.startsWith("S") ? /420,000/ : r.cert.startsWith("F00012") ?
      /1,000,000/ : /^F00016-0[678]/.test(r.cert) ? /5,000,000/ : /30,000,000/);
  }
  assert.ok(product.key_terms.some(s => /F00016.*31日申請/.test(s)));
  assert.ok(product.key_terms.some(s => /F00016.*註9寫30日.*31日/.test(s)));
  const find = (label, cert) => product.coverage.find(r => r.item === label + "（" + cert + "）").limit;
  assert.match(find("復康治療","F00016-06-000-04"), /不適用/);
  assert.match(find("復康治療","F00016-02-000-06"), /80,000.*60日.*6小時/);
  assert.match(find("附加醫療保障","F00012-01-000-03"), /150,000.*10%.*日症/);
  assert.match(find("內地醫院限制","F00016-02-000-06"), /三級醫院.*批准.*標準計劃/);
});


test('Cigna: all annual/monthly age and smoking selections agree with published metadata (not physical PDF)', () => {
  assert.equal(Object.keys(all).length,10);
  for (const [cert,proof] of Object.entries(all)) {
    assert.equal(proof.effectiveDate,'2026-07-01');
    for (const monthly of [false,true]) for (let age=0;age<100;age++) {
      const a=premiumAnchor(all,cert,proof.officialUrl,age,undefined,false,monthly);
      assert.ok(a,`${cert} age ${age}`);
      assert.equal(a.period,monthly?'monthly':'annual');
      assert.equal(a.page,monthly?2:1);
      assert.equal(a.bySmoking,true);assert.equal(a.renewalOnly,age>80);
      assert.equal(a.rates.length,age<18?1:2);
      if (monthly) continue;
      const prices=a.rates.map(num);
      if (cert.startsWith('S')) {
        const row=standardAt(rates,'S00031',age);
        assert.equal(row.male,row.female);assert.equal(row.male,prices[0]);
        assert.deepEqual(row.smokingRates,{nonSmoker:prices[0],smoker:age<18?null:prices[1]});
      } else {
        const row=flexiAt(rates,cert,age);
        assert.deepEqual([row.min,row.max],[prices[0],prices.at(-1)]);
      }
    }
  }
});

test("Cigna: referral and upgrade conditions stay attached to the applicable contracts", () => {
  const rows = vhisLevelRows(product);
  assert.equal(rows.length, 10);
  assert.equal(product.exclusions.filter(s => s.includes("尚未經當地認可機構批准")).length, 3);
  assert.ok(product.key_terms.some(s => s.includes("每名受保人在信諾自願醫保系列只可投保一份")));
  for (const { cert } of rows) {
    const find = label => product.coverage.find(c => c.item === label + "（" + cert + "）");
    const specialist = find("專科醫生費");
    const imaging = find("訂明診斷成像檢測");
    assert.match(specialist.limit, /住院期間.*主診註冊醫生書面建議.*另一名專科醫生/);
    assert.match(imaging.limit, /主診註冊醫生書面建議.*住院期間或日症設施/);
    for (const c of [specialist, imaging]) {
      const field = "coverage[" + product.coverage.indexOf(c) + "]";
      assert.ok(product.citations.some(s =>
        s.claim_field === field && s.quote.includes("主診註冊醫生的書面建議") &&
        s.url.split("#")[0] === c.source_url.split("#")[0]), cert);
    }
    if (!cert.startsWith("F00016")) continue;
    const upgrade = find("較高級別病房");
    assert.match(upgrade.limit, /醫院或主診註冊醫生簽署.*無相等房級/);
    assert.equal(find("每年保障限額").limit.match(/港元自付費/g)?.length, 1);
  }
});
