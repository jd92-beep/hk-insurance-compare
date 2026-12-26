import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { compareBenefits } from "../src/components/compare/benefit-sources.ts";
import { certificateBenefits, certificateRanges } from "../src/components/compare/certificate-benefits.ts";
import { productEvidence } from "../src/components/product/citation/clause-source.ts";
import { evidenceHref } from "../src/lib/pdf-evidence.ts";
import { comparableTiers, scopePlanText } from "../src/lib/plan-scope.ts";

const product = JSON.parse(readFileSync("public/data/insurance-data.json")).products.find(p => p.id === "medical-aia");
const benefits = compareBenefits([product]);
const benefit = key => benefits.find(b => b.key === key);
const levels = key => certificateBenefits(product, benefit(key), 0);
const { entries } = productEvidence(product);
const normalize = s => s.normalize("NFKC").replace(/\s/g, "");
const byHref = new Map(entries.map(e => [evidenceHref(product.id, e), e]));
const tiers = comparableTiers(product);

for (const series of ["F00074", "F00081"]) {
  const ultra = series === "F00074";
  const total = ultra ? 16 : 10;
  const selected = tiers.find(t => t.code === series);
  const group = key => levels(key).groups.find(g => g.base === series).rows;
  const act = ultra ? "II(a)–(i)、(l)及(n)" : "II(a)–(i)、(l)、(m)及(n)";
  const ded = "II(a)–(e)、(h)(i)、(h)(ii)、(i)" + (ultra ? "、(l)" : "") + "及(n)";
  const hkd = ultra ? ["0", "16,000", "25,000", "50,000"] : ["0", "8,800", "18,000", "30,000", "55,000"];
  const usd = ultra ? ["0", "2,000", "3,125", "6,250"] : ["0", "1,100", "2,250", "3,750", "6,875"];

  test(series + ": one original schedule and applicable benefit set per certified level", () => {
    for (const key of ["annual-limit", "lifetime-limit", "deductible", "area"]) {
      const rows = group(key);
      assert.equal(rows.length, total);
      for (const [i, row] of rows.entries()) {
        const cert = series + "-" + String(i + 1).padStart(2, "0") + "-000-01";
        const { entry } = row;
        assert.equal(row.cert, cert);
        assert.equal(entry.review.source, "https://www.vhis.gov.hk/doc/certifiedplan/fp/" + series + "/" + cert + "-PlanDoc-c.pdf");
        assert.equal(entry.page, ultra ? 44 : 56);
        assert.equal(entry.url, "/docs/brochures/vhis-" + cert.toLowerCase() + "-zh.pdf#page=" + entry.page);
        assert.ok(entry.review.scope.includes(cert));
        assert.ok(entry.reviewKey && entry.fingerprint);
        assert.ok(entry.limit.includes(cert));
        const region = ultra && i % 8 >= 4 ? "全球（美國除外）" : "亞洲";
        const quote = normalize(entry.quote);
        if (key === "area") {
          assert.ok(row.text.includes("非急症主要保障地域為" + region));
          assert.ok(quote.includes(region === "亞洲" ? "非急症治療:亞洲" : "非急症治療:全球(美國(7)除外)"));
          assert.ok(quote.endsWith("急症治療:全球"));
          assert.match(row.text, /精神科治療及次級病房級別現金惠益只限香港及澳門/);
          assert.equal(row.text.includes("交通費用津貼只限中國大陸"), !ultra);
          const scoped = scopePlanText(entry.limit, selected, tiers);
          assert.match(scoped.text, /地域外非急症部分項目按標準計劃處理,其餘列明項目不賠/);
          const links = benefit(key).supplemental[0].filter(l => l.item === entry.item);
          assert.equal(links.length, 1);
          const source = byHref.get(links[0].href);
          assert.equal(source.review.source, entry.review.source);
          assert.equal(source.page, ultra ? 40 : 51);
          assert.match(source.item, /非急症超出所選地域/);
          assert.ok(source.item.includes(cert));
          continue;
        }
        const us = i >= total / 2;
        const fees = us ? usd : hkd;
        const amount = key === "deductible" ? fees[i % fees.length] : key === "annual-limit"
          ? us ? "1,500,000" : "12,000,000" : us ? "7,500,000" : "60,000,000";
        const label = key === "deductible" ? "自付費" : key === "annual-limit" ? "每年保障限額" : "終身保障限額";
        const period = key === "lifetime-limit" ? "(以個人計)" : "(以每保單年度計)";
        assert.equal(quote, "保障項目I(a)–(r)及" + (key === "deductible" ? ded : act) + "的" +
          label + (us ? "美元" : "港元") + amount + period);
        assert.equal(row.amount, (us ? "US$" : "HK$") + amount);
        if (ultra && key === "deductible") assert.equal(row.region, region);
      }
    }
  });
}

test("F00081-01 room qualification and emergency exception point to distinct passages", () => {
  const linked = benefits.flatMap(b => b.supplemental[0]).find(l => l.summary.includes("同一傷病"));
  const exception = byHref.get(linked.href);
  const room = entries.find(e => e.kind === "coverage" && e.item === linked.item);
  assert.equal(room.review.source, exception.review.source);
  assert.ok(room.review.source.endsWith("/F00081-01-000-01-PlanDoc-c.pdf"));
  assert.equal(room.page, 47);
  assert.equal(exception.page, 47);
  assert.notEqual(room.quote, exception.quote);
  assert.match(normalize(room.quote), /指定醫院.*網絡服務提供者.*預先核准/);
  assert.match(normalize(exception.quote), /普通房.*同一傷病.*急症治療.*非網絡.*半私家房.*文件證明/);
});

test("only abbreviate consecutive numbers; preserve both standalone limits", () => {
  const rows = levels("area").groups[0].rows;
  assert.equal(certificateRanges(rows.filter(r => r.text.includes("亞洲"))), "01–04、09–12");
  assert.equal(certificateRanges([rows[4], rows[6], rows[7]]), "05、07–08");
  for (const key of ["annual-limit", "lifetime-limit"]) {
    assert.equal(levels(key).individual.length, 2);
    assert.equal(levels(key).groups.flatMap(g => g.rows).length, 26);
  }
});

test("a merged view cannot drop an extra qualification or promote ambiguous evidence", () => {
  const source = benefit("deductible");
  for (const change of [
    (e,b) => { b.limits[0] += "；其他限制"; },
    e => { delete e.review; },
    e => { e.review.source = e.review.source.replace("www.vhis.gov.hk", "example.org"); },
    e => { e.url = e.url.replace("#page=56", "#page=55"); },
    e => { e.quote = e.quote.replace("港元0", "美元0"); },
    e => { e.quote = e.quote.replace("港元0", "港元8,800"); },
    (e,b) => { b.entries[0].pop(); },
    (e,b) => { b.entries[0][1] = e; },
  ]) {
    const copy = structuredClone(source);
    change(copy.entries[0][0], copy);
    assert.equal(certificateBenefits(product, copy, 0), undefined);
  }
  assert.equal(certificateBenefits({ ...product, category: "travel" }, source, 0), undefined);
});

test("a standard-plan basis is not a new plan; another named price is", () => {
  const tier = tiers.find(t => t.code === "F00074");
  const own = "尊耀計劃 F00074：F00074-01-000-01，地域限制。";
  const restriction = "地域外非急症部分項目按標準計劃處理，其餘不賠。";
  const text = own + restriction + "睿選計劃 F00081：每年保費 HK$1,234。";
  assert.match(scopePlanText(text, tier, tiers).text, /按標準計劃處理,其餘不賠/);
  assert.doesNotMatch(scopePlanText(text, tier, tiers).text, /睿選|1,234/);
  assert.equal(scopePlanText(text, tiers.find(t => t.code === "S00013"), tiers), null);
});
