import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { clauseSourceLinks } from "../src/components/product/citation/clause-source.ts";
import { evidenceEntries, registerEvidenceSnapshot } from "../src/lib/pdf-evidence.ts";
import { comparableTiers, scopePlanText } from "../src/lib/plan-scope.ts";
import { vhisLevelRows, levelOf } from "../src/lib/vhis-levels.ts";
import { premiumAnchor } from "../src/lib/vhis-premium-anchors.ts";
import { standardAt, flexiAt } from "../src/lib/vhis-premium.ts";
import { promoDisplay } from "../src/lib/premium-display.ts";
import { premiumExamples } from "../src/lib/premium-sample.ts";
import { premiumSourceLinks } from "../src/lib/premium-source-links.ts";

const read = path => JSON.parse(readFileSync(path, "utf8"));
const catalogue = read("public/data/insurance-data.json").products;
const get = id => catalogue.find(p => p.id === id);

test("FWD is the distributor of MyTravel, not another risk carrier or a fourth tier", () => {
  const p = get("travel-fwd");
  assert.match(p.product_name_zh, /富衛金融代理.*保特保險承保/);
  assert.deepEqual(p.plan_tiers, ["經濟計劃", "特選計劃", "頭等計劃"]);
  const policy = product => product.coverage.map(c => [c.item,c.limit,c.source_url,c.page,c.quote]);
  assert.deepEqual(policy(p), policy(get("travel-bolttech")), "same scheduled benefits, same edition");
  assert.ok(p.key_terms.some(v => v.includes("出發日一星期範圍內有效") && v.includes("旅程開始時")));
  const tiers = comparableTiers(p);
  const rows = name => tiers.map(t => scopePlanText(p.coverage.find(r => r.item === name).limit,t,tiers)?.text);
  assert.deepEqual(rows("任何原因取消或更改日期").slice(0,2), ["不適用","不適用"]);
  assert.match(rows("任何原因取消或更改日期")[2], /25,000.*50%.*30天.*公共交通或住宿.*1\.18至1\.30/);
  assert.match(rows("意外身故信用卡保障")[1], /5,000/);
  assert.match(rows("未經授權使用信用卡")[1], /2,000.*24小時/);
  assert.match(rows("海外住院現金")[0], /3,000.*300.*24小時/);
  assert.match(rows("行李延誤")[1], /最少6小時.*超過6小時/);
  assert.match(rows("旅程延誤")[1], /超過連續6小時/);
  assert.match(rows("回港後覆診")[1], /3個月.*90天/);
});

test("FWD conflicting cancellation carve-outs link the actual contract clauses and disclose the FAQ discrepancy", () => {
  const p = get("travel-fwd");
  const entries = evidenceEntries(p);
  for (const clause of ["12.4Exclusions", "12.6Exclusions", "12.4適用於", "12.6適用於"]) {
    const index = p.citations.findIndex(c => c.page === 18 && c.quote.includes(clause));
    const entry = entries.find(e => e.kind === "citation" && e.index === index);
    assert.ok(entry?.review,clause);
    assert.match(p.citations[index].quote, /1\.18.*1\.30/);
  }
  assert.ok(p.exclusions.some(s => /1\.18至1\.30.*1\.1至1\.17.*確認/.test(s)));
  assert.ok(p.key_terms.some(s => /1\.8.*1\.7.*核實/.test(s)));
  assert.ok(p.citations.some(c => c.quote.includes("1.1-1.17") && c.url === p.official_buy_url));
});

test("MyTravel issuer: deadlines and permanent disablement are not the same clock, nor is the group offer a solo rate", () => {
  const p = get("travel-bolttech"), tiers = comparableTiers(p);
  assert.deepEqual(p.premium_sample.rows.map(r => r.noAge), [207,292,440,1403,2063,3713]);
  assert.ok(p.premium_sample.rows.every(row => premiumSourceLinks(p,p.premium_sample)(row,"noAge")));
  for (const tier of tiers) {
    const terms = p.key_terms.map(t => scopePlanText(t, tier, tiers, "term")?.text).join(" ");
    assert.match(terms, /須負責的期間終結後60日.*損失日起一年/);
    assert.match(terms, /15日內仍未發出索償表格/);
    assert.match(terms, /連續維持12個月/);
    assert.equal(terms.includes("起算點未明"), !tier.name.startsWith("經濟"));
    assert.match(scopePlanText(p.premium_notes, tier, tiers, "premium-note").text, /未連保費徵費.*並無套用於示例/);
  }
  const offer = promoDisplay(p, new Date("2026-12-31T15:59:59Z"));
  assert.equal(offer.present, true);
  assert.match(offer.note, /多名受保人.*單人表價未套用/);
  assert.equal(promoDisplay(p, new Date("2026-12-31T16:00:00Z")).present, false);
});

test("FWD brochure tariffs are not live quotes, promotional prices or inclusive of the levy", () => {
  const p = get("travel-fwd");
  const sample = p.premium_sample;
  assert.equal(sample.method, "published-table");
  assert.match(sample.scenario, /30歲及60歲同一價目組/);
  assert.match(sample.conditions, /未計徵費及折扣/);
  assert.deepEqual(sample.rows.map(r => r.noAge), [207,292,440,1403,2063,3713]);
  assert.ok(sample.rows.every(row => premiumSourceLinks(p,sample)(row,"noAge")));
  assert.match(p.premium_notes, /2026年7月1日至12月31日.*不可疊用/);
  assert.ok(p.citations.some(c => c.quote.includes("norusedinconjunctionwithotherpromotions")));
});

test("FWD VHIS: price, sublimits and PDF versions belong to the same full certificate", () => {
  const p = get("medical-fwd");
  const tiers = comparableTiers(p);
  const rows = vhisLevelRows(p);
  assert.equal(tiers.length, 9);
  for (const { code, name } of tiers) {
    assert.ok(p.product_name_zh.includes(name + "（" + code + "）"), name);
  }
  assert.match(tiers.find(t => t.code === "F00032").name, /優越版/);
  assert.match(tiers.find(t => t.code === "F00070").name, /寰譽版/);
  assert.equal(rows.length, 54);
  const all = evidenceEntries(p);
  assert.ok(all.filter(e => e.kind !== "source").every(e => e.review));
  for (const row of rows) {
    const group = p.coverage.filter(c => levelOf(c) === row.cert);
    assert.ok(group.length >= 16);
    assert.equal(group.filter(c => c.item.startsWith("每年保障限額")).length, 1);
    assert.equal(group.filter(c => c.item.startsWith("終身保障限額")).length, 1);
    assert.ok(group.every(c => c.item.includes(row.cert)));
    assert.match(row.premium, /實際年齡30歲年繳.*下次生日31歲/);
    // A PDF table may place the next item number immediately after an amount.
    for (const c of group) assert.doesNotMatch(c.limit, /HK\$[\d,]*,\d{4}|HK\$\d{4}/);
    for (const field of ["premium_range","premium_notes"]) {
      const examples = p.citations.filter(c => c.claim_field === field && c.claim_summary.includes(row.cert));
      assert.equal(examples.length, field === "premium_range" ? 1 : 3);
      assert.ok(examples.every(e => e.url.toUpperCase().includes(row.cert)));
    }
  }
  const cap = cert => rows.find(r => r.cert === cert).limit;
  assert.match(cap("F00067-02-000-03"), /標準（25,000.*18,000,000.*12,000,000.*4,000,000.*合計不超過/);
  assert.match(cap("F00067-08-000-03"), /標準優越版.*45,000,000.*35,000,000.*7,000,000/);
  assert.match(cap("F00072-01-000-02"), /每傷病每保單年度.*750,000.*600,000.*非整份/);
  assert.match(cap("F00045-01-000-05"), /16,500,000.*第14項/);
  assert.match(cap("F00045-06-000-03"), /16,500,000/);
  const claim = (cert, title) => p.coverage.find(c => levelOf(c) === cert && c.item.startsWith(title)).limit;
  assert.match(claim("F00045-03-000-05","大型及複雜手術"), /6,000.*12,000/);
  assert.match(claim("F00045-04-000-05","大型及複雜手術"), /1,200.*2,500/);
  assert.match(claim("F00067-24-000-03","第三期臨床試驗"), /300,000.*60%/);
  assert.match(claim("F00069-02-000-02","入院前"), /3次.*20次/);
});

test("FWD: verify age offsets, periods, rate selection and renewal cutoff over both halves of each page", () => {
  const data = read("public/data/vhis-premiums.json");
  const at30 = standardAt(data, "S00036", 30);
  assert.deepEqual([at30.male,at30.female],[2475,3414]);
  let n = 0;
  for (const base of Object.keys(get("medical-fwd").plan_official_urls)) {
    const proofs = read("src/lib/generated/vhis-anchors/" + base + ".json");
    for (const [cert, source] of Object.entries(proofs)) {
      assert.equal(source.policyForm, "basic");
      for (let age = 0; age <= 99; age++) {
        const lookup = monthly => premiumAnchor(proofs, cert, source.officialUrl, age, undefined, false, monthly);
        const annual = lookup(false);
        const monthly = lookup(true);
        for (const r of [annual,monthly]) {
          assert.equal(r.ageLabel, String(age + 1));
          assert.equal(r.renewalOnly, age >= 81);
          assert.ok(r.rates.every(v => /^HK\$[1-9][\d,]*\.\d{2}$/.test(v)));
          assert.equal(r.selection.cellCount, r.rates.length + 1);
          n++;
        }
        if (annual.page === monthly.page) assert.equal(monthly.selection.firstCell, annual.selection.firstCell + 4);
        const values = annual.rates.map(v => Number(v.slice(3).replaceAll(",", "")));
        if (base === "S00036") {
          const rate = standardAt(data, base, age);
          assert.deepEqual([rate.male,rate.female],values);
        } else {
          const rate = flexiAt(data, cert, age);
          assert.deepEqual([rate.min,rate.max],[Math.min(...values),Math.max(...values)]);
        }
      }
      assert.equal(premiumAnchor(proofs,cert,source.officialUrl,100), null);
      assert.equal(premiumAnchor(proofs,cert,source.officialUrl + "?other",30), null);
    }
  }
  assert.equal(n, 10800);
});

test("vFamily: the optional child rider is neither the certified benefit nor a premium discount", () => {
  const p = get("medical-fwd");
  const tiers = comparableTiers(p);
  const rider = p.key_terms.find(t => t.includes("子女之家添守護選項"));
  assert.match(rider, /投保時另選.*不屬認可計劃.*保費不符合稅務扣減.*不享個人或額外無索償/);
  assert.deepEqual(
    tiers.filter(t => scopePlanText(rider, t, tiers, "term")).map(t => t.id),
    ["f00072"],
  );
  const source = p.citations.find(c => c.claim_field === `key_terms[${p.key_terms.indexOf(rider)}]`);
  assert.equal(source.claim_summary, rider);
  assert.match(source.quote, /子女之家添守護選項.*並不屬於自願醫保認可產品.*F00072-01-000-02.*並不符合申領稅務扣減/);
  assert.ok(source.url.endsWith(`#page=${source.page}`));
});

test("FWD flags contradictory same-edition examples rather than deciding claims", () => {
  const p = get("medical-fwd");
  const disputed = p.citations.filter(c => c.claim_summary.includes("第32頁「醫療所需」"));
  assert.equal(disputed.length, 2);
  assert.equal(new Set(disputed.map(c => c.url)).size, 2);
  assert.ok(disputed.every(c => c.page === 32 && c.claim_summary.includes("F00072")));
  assert.ok(disputed.some(c => c.quote.includes("有關手術或治療能以日症")));
  assert.ok(disputed.some(c => c.quote.includes("程序並不能以日症")));
  assert.equal(p.citations.filter(c => c.page === 69 && c.claim_summary.includes("政府中文同頁")).length, 5);
  assert.equal(p.citations.filter(c => c.page === 68 && c.quote.includes("and/or1to13")).length, 2);
  assert.ok(!p.premium_sample && !p.promo);
});

test("FWD conditions bind to the correct level, including a different excerpt on the same page", () => {
  const p = get("medical-fwd");
  const {supplements} = clauseSourceLinks(p);
  const refs = new Map(evidenceEntries(p).map(e => [e.fingerprint, e]));
  const byItem = new Map();
  for (const [idx, links] of supplements) {
    const row = p.coverage[idx];
    const level = levelOf(row);
    const quotes = links.map(link => {
      const ref = new URL(link.href, "https://example.test").searchParams.get("ref");
      const e = refs.get(ref);
      assert.ok(e?.review);
      assert.equal(e.url.split("#")[0], row.source_url.split("#")[0]);
      assert.equal(p.citations[e.index].claim_field, "coverage[" + idx + "]");
      assert.equal(e.page, link.page);
      if (e.page === row.page) assert.notEqual(e.quote, row.quote);
      return e.quote;
    });
    byItem.set(level + " " + row.item.split("（")[0], quotes.join(""));
  }
  const select = name => [...byItem].filter(([k]) => k.endsWith(" " + name));
  const clauses = select("指定危疾豁免自付費");
  assert.equal(clauses.length, 40);
  assert.ok(clauses.every(([,quote]) => quote.includes("九十(90)日內")));
  const caps = select("每年保障限額");
  const f67 = caps.filter(([key]) => key.startsWith("F00067-"));
  assert.equal(f67.length, 24);
  assert.ok(f67.every(([,text]) => /1–13及15/.test(text)));
  const remaining = caps.filter(([key]) => /^F000(45|69|70)-/.test(key));
  assert.equal(remaining.length,24);
  assert.ok(remaining.every(([,text]) => text.includes("14.訂明非手術癌症治療")));
  assert.match(byItem.get("F00070-02-000-02 每年保障限額"), /2,000,000/);
  assert.equal(select("中風復康治療").length,48);
  for (const [key, text] of select("中風復康治療")) {
    assert.ok(text.includes("三(3)項") && text.includes("六(6)個月"),key);
  }
  assert.match(byItem.get("F00072-01-000-02 出院後私家看護"), /三十\(30\)日內/);
  assert.match(byItem.get("F00051-01-000-04 出院後私家看護"), /三十\(30\)日內/);
});

test("a read-only evidence snapshot cannot carry approval to an edited row or a different PDF", () => {
  const p = structuredClone(get("medical-fwd"));
  const row = p.coverage[0];
  registerEvidenceSnapshot(p);
  assert.throws(() => {row.limit = "new amount";}, TypeError);
  assert.throws(() => {p.citations[0].claim_summary = "another plan";}, TypeError);
  const initial = evidenceEntries(p);
  assert.ok(initial.shift().review);
  assert.equal(evidenceEntries(p).length, initial.length + 1);
  assert.equal(evidenceEntries(p, {})[0].review, undefined);
  const changed = structuredClone(p);
  assert.ok(evidenceEntries(changed)[0].review);
  changed.coverage[0].quote += "（更改）";
  assert.equal(evidenceEntries(changed)[0].review, undefined);
});


test("vTheOne cross-listing uses the same 24 revision-03 certificates, limits and premiums as the medical catalogue", () => {
  const medical = get("medical-fwd"), high = get("high-end-fwd-premier");
  const rows = vhisLevelRows(high);
  assert.equal(rows.length, 24);
  assert.equal(high.plan_official_urls.F00067, medical.plan_official_urls.F00067);
  assert.deepEqual(high.coverage, medical.coverage.filter(c => levelOf(c)?.startsWith("F00067-")));
  const prices = p => p.citations.filter(c => c.claim_field.startsWith("premium_") && c.claim_summary.includes("F00067-"));
  assert.equal(prices(high).length, 96);
  assert.deepEqual(prices(high), prices(medical));
  for (const [i,r] of rows.entries()) {
    assert.equal(r.cert, "F00067-" + String(i+1).padStart(2,"0") + "-000-03");
    for (const href of [r.benefitHref, r.priceHref]) assert.match(href, /product=high-end-fwd-premier/);
    assert.match(r.limit,/香港.*網絡.*非網絡.*合計不超過/);
  }
  assert.ok(high.citations.every(c => !c.url.includes("-000-02-hk.pdf")));
  const clauses = p => p.citations.flatMap(a => {
    const at = a.claim_field.match(/^coverage\[(\d+)\]$/);
    if (!at) return [];
    const row = p.coverage[Number(at[1])];
    if (!levelOf(row)?.startsWith("F00067-")) return [];
    return [[row.item, a.claim_summary, a.url, a.page, a.quote]];
  });
  assert.equal(clauses(high).length, 716);
  assert.deepEqual(clauses(high), clauses(medical));
  for (const { cert } of rows) {
    const terms = clauses(high).filter(([item]) => item.includes(cert));
    const has = (label, page, excerpt) => terms.some(([item, , , at, quote]) =>
      item.startsWith(label) && at === page && excerpt.test(quote.replace(/\s/g, "")));
    const stroke = "中風復康治療", trial = "第三期臨床試驗藥物賠償";
    assert.ok(has(stroke, 50, /上次中風之確診當日超過一\(1\)年.*不會被視為新的事故/), cert);
    assert.ok(has(trial, 47, /第三期或第四期.*血液系統.*反應.*住院.*\(a\)至\(h\)/), cert);
    assert.ok(has(trial, 51, /FDA.*香港衛生署.*其中一家.*研究倫理委員會批准/), cert);
    const limit = label => high.coverage.find(c => c.item.startsWith(label) && levelOf(c) === cert).limit;
    assert.match(limit(stroke), /距緊接上次確診超過一年/);
    assert.match(limit(trial), /之一及用藥地研究倫理委員會.*評估.*住院.*\(a\)–\(h\)/);
  }
});

test("vTheOne separates the optional third-party facilities and paid report from contractual claims", () => {
  const p = get("high-end-fwd-premier");
  assert.match(p.note, /同一份計劃.*非認可合約保障/);
  const services = p.citations.filter(c => c.url.includes("fwd-vtheone-services-"));
  assert.ok(services.every(c => c.claim_field.startsWith("key_terms[")));
  const check = (claim,page,quote) => assert.ok(services.some(c =>
    c.page === page && claim.test(c.claim_summary) && quote.test(c.quote)), String(claim));
  check(/免找數.*非保證/,2,/墊支的行政安排.*非保證/);
  check(/養和.*免費.*香港/,2,/養和癌症中心.*只適用於香港/);
  check(/國際SOS.*指定疾病.*獲批/,3,/索償一經獲批後/);
  check(/報告.*US\$850/,3,/850美元/);
  check(/連續離港.*90天/,3,/九十天/);
  assert.ok(p.citations.some(c => /指定危疾豁免.*16項/.test(c.claim_summary) && c.page === 69 &&
    c.quote.includes("(p)末期疾病") && !/嚴重燒傷|昏迷/.test(c.quote)));
});

test("EBoost: standard premiums link actual ages to the exact next-birthday column and row", () => {
  const p = get("topup-fwd-supplementary");
  const s = p.premium_sample;
  assert.equal(s.method, "published-table");
  assert.match(s.conditions, /未計徵費及折扣/);
  assert.deepEqual(s.rows.map(row => [row.age30, row.age60]), [
    [1869, 5406], [168.21, 486.54], [3760, 10351], [338.4, 931.59],
    [6836, 19050], [615.24, 1714.5]
  ]);
  const entries = evidenceEntries(p);
  const link = premiumSourceLinks(p, s);
  for (const [i, row] of s.rows.entries()) {
    for (const age of [30, 60]) {
      const col = "age" + age;
      const entry = entries.find(e => e.reviewKey === row.evidence[col]);
      assert.equal(entry.review.premium_age_basis, "next-birthday");
      assert.equal(entry.review.premium_age, String(age + 1));
      assert.equal(entry.review.premium_cells.firstCell, 1 + i);
      assert.equal(entry.page, age === 30 ? 26 : 27);
      assert.equal(link(row, col).page, entry.page);
      assert.equal(link({...row, [col]:row[col] + 1}, col), undefined);
    }
    assert.equal(link({...row, age60:row.age30, evidence:{age60:row.evidence.age30}}, "age60"), undefined);
  }
});

test("EBoost: only applicable benefits, including the disputed hospice period", () => {
  const p = get("topup-fwd-supplementary");
  const cover = title => p.coverage.find(c => c.item === title);
  assert.match(cover("每年自付費").limit, /30,000.*60,000.*90,000/);
  assert.match(cover("復康治療").limit, /10,000.*15,000.*20,000.*90日.*不包括醫院.*連續最少6小時/);
  assert.doesNotMatch(cover("復康治療").limit, /留宿/);
  assert.ok(p.citations.some(c => c.page === 48 && c.quote.replace(/\s/g, "").includes("不少於連續六(6)小時")));
  assert.match(cover("身故保障").limit, /13個公曆月內自殺.*不計利息.*欠付.*已賠/);
  assert.ok(p.citations.some(c => c.page === 12 && /自殺.*退還已繳保費/.test(c.quote.replace(/\s/g, ""))));
  assert.match(cover("意外身故保障").limit, /暴力、外在及可見因素/);
  assert.ok(p.key_terms.some(v => /仍欠費或.*不再獲授權.*訂明非手術癌症治療.*30日/.test(v)));
  const example = p.key_terms.find(v => v.includes("官方理賠例子"));
  const tiers = comparableTiers(p);
  assert.deepEqual(tiers.map(t => !!scopePlanText(example, t, tiers, "term")), [false, true, false]);
  assert.match(example, /220,000.*60,000.*90%.*144,000.*140,000.*取低.*80,000/);
  for (const tier of tiers) {
    const notes = scopePlanText(p.premium_notes, tier, tiers, "premium-note");
    assert.match(notes?.text ?? "", /12月31日.*2027年2月28日.*60歲不符.*無扣優惠/);
  }
  assert.match(cover("善終服務").limit, /每保單年度.*每保單.*獲發保障表/);
  assert.match(cover("善終服務").quote, /每保單年度150,000港元/);
  assert.ok(!p.coverage.some(c => /公立醫院.*現金|深切治療.*現金/.test(c.item)));
  assert.match(p.premium_notes, /2026年.*12月31日.*2027年2月28日.*60歲不符/);
  assert.ok(p.citations.some(c => c.page === 10 && /須優先由該等團體醫療保單/.test(c.quote)));
  assert.ok(p.citations.some(c => c.page === 30 && /跟進門診/.test(c.quote)));
  assert.ok(p.citations.some(c => c.page === 34 && /除支付保障表中所列的身故保障外/.test(c.quote)));
});

test("MyTerm: distinguish accidental death, parent benefit and Noble Term across every plan", () => {
  const p = get("life-fwd");
  const tiers = comparableTiers(p);
  assert.equal(tiers.length, 4);
  const items = tiers.map(tier => p.coverage.filter(c => scopePlanText(c.limit, tier, tiers)).map(c => c.item));
  assert.deepEqual(items.map(xs => xs.includes("額外意外身故權益")), [false,true,false,false]);
  assert.deepEqual(items.map(xs => xs.includes("意外身故雙倍賠償")), [false,true,false,false]);
  assert.deepEqual(items.map(xs => xs.includes("父母關愛權益")), [false,false,true,false]);
  assert.deepEqual(items.map(xs => xs.includes("承譽投保額")), [false,false,false,true]);
  assert.deepEqual(items.map(xs => xs.length), [10,12,8,6]);
  const accident = p.coverage.find(c => c.item === "額外意外身故權益");
  assert.match(accident.source_url, /superior-policy-v052023h-tc\.pdf#page=10/);
  assert.match(accident.quote, /180.*86.*100%.*86.*50%/);
  assert.match(p.coverage.find(c => c.item === "承譽投保額").limit, /US\$500,000/);
  assert.deepEqual(tiers.map(t => new URL(p.plan_official_urls[t.fullName]).pathname.split("/").at(-2)),
    ["term-life","term-life","myterm","noble-term"]);
  const s = p.premium_sample;
  assert.equal(s.method, "official-display");
  const upgraded = label => p.coverage.find(c => c.item === label);
  assert.match(upgraded("保障年期").limit, /1年或10年.*保證不變.*下期續保費率不保證/);
  for (const k of ["身故賠償", "額外意外身故權益", "意外身故雙倍賠償", "末期疾病保障"]) {
    assert.match(upgraded(k).limit, /非年繳.*未繳.*保費/);
  }
  assert.match(upgraded("轉換權益").limit, /週年日之前.*特別條件或加費/);
  assert.match(upgraded("原版預支身故權益").quote, /非常可能於12個月內身故.*保單權益人/);
  assert.match(s.scenario, /18歲.*200,000.*每年續保/);
  assert.deepEqual(s.rows.map(r => [r.tier,r.noAge]), [[tiers[0].name,9.72],[tiers[1].name,11.52]]);
  assert.ok(s.rows.every(r => r.age30 === undefined && r.age60 === undefined));
});


test("FWD CI: five choices cannot inherit a different series' ages, claim periods or benefits", () => {
  const p = get("critical-illness-fwd");
  const tiers = comparableTiers(p);
  assert.equal(tiers.length, 5);
  const fields = label => p.coverage.find(c => c.item === label);
  const visible = key => tiers.map(t => !!scopePlanText(fields(key).limit, t, tiers));
  assert.deepEqual(visible("亞爾茲默氏病或柏金遜症終身年金"), [false,true,false,false,false]);
  assert.deepEqual(visible("家添守護：受保子女（自選）"), [true,true,false,false,false]);
  assert.match(fields("家添守護：受保子女（自選）").limit, /68種主要危疾、22種兒童疾病/);
  assert.match(fields("投保年齡及供款期").limit, /10年供款1至70歲、15年1至60歲、20年1至55歲、25或30年1至50歲/);
  assert.deepEqual(visible("自主揀額外59種危疾"), [false,false,false,true,true]);
  assert.deepEqual(visible("自主揀續保年期"), [false,false,true,true,false]);
  assert.deepEqual(visible("二合一三大疾病額外醫療"), [false,false,false,false,true]);
  const medical = fields("二合一三大疾病額外醫療");
  assert.equal(medical.page, 76);
  assert.match(medical.quote, /500,000港元.*1,000,000港元.*兩\(2\)年/);
  assert.match(fields("二合一癌症、影像及復康").limit, /最少6小時.*超過6小時/);
  assert.match(fields("保費寬限期").limit, /欠繳到期日終止.*貸款.*連息/);
  assert.match(fields("主要危疾").limit, /已付達.*100%.*嚴重骨質疏鬆症.*未滿70歲/);
  assert.match(fields("自主揀原位或早期癌症").limit, /不同器官.*左右算同一器官.*只付最高一項/);
  assert.match(fields("自主揀續保年期").limit, /續保期內保費亦不保證/);
  assert.match(fields("二合一升房調整").limit, /任何一天.*50%.*25%/);
  assert.match(fields("二合一出院後門診及看護").limit, /已賠.*31曆日.*處方藥物和診斷測試/);
  for (const [i,tier] of tiers.entries()) {
    const terms = p.key_terms.map(x => scopePlanText(x,tier,tiers,"term")?.text).filter(Boolean).join(" ");
    assert.match(terms, /2026年10月12日/);
    assert.equal(terms.includes("事件發生後90日內通知"), i < 2);
    assert.equal(terms.includes("30個曆日內書面通知索償"), i >= 2);
    assert.equal(terms.includes("欠費失效後一年內可書面申請復效"), i >= 2);
  }
  assert.deepEqual(p.premium_sample.rows.map(r => [r.tier,r.noAge]),
    tiers.slice(2).map((t,i) => [t.name,[14.31,15.93,24.57][i]]));
});


test("MySafe separates the advance and Double-only benefits and withholds the conflicting rate", () => {
  const p = get("accident-fwd");
  assert.deepEqual(p.plan_tiers, ["標準計劃","更心安計劃"]);
  const tiers = comparableTiers(p);
  const field = name => p.coverage.find(c => c.item === name);
  for (const name of ["永久完全傷殘權益","雙倍賠償保障","傷殘保費豁免"]) {
    assert.deepEqual(tiers.map(t => !!scopePlanText(field(name).limit,t,tiers)), [false,true]);
    assert.match(field(name).source_url, /msa2-v032022h-tc\.pdf#page=1[23]$/);
  }
  assert.match(field("永久完全傷殘權益").limit, /19歲以下.*under age 19.*剛好19歲.*核實.*180日.*第13個月.*1%.*已付18期.*第31個月.*餘額/);
  for (const tier of tiers) {
    assert.match(scopePlanText(p.coverage[7].limit, tier, tiers).text, /15,000.*1至18歲.*7,500/);
  }
  assert.match(scopePlanText(field("永久完全傷殘權益").limit, tiers[1], tiers).text, /恢復繳費.*已付18期後.*餘額/);
  assert.match(field("雙倍賠償保障").limit, /以行人身份被機動車撞擊或於交通意外受傷/);
  assert.match(scopePlanText(field("永久完全傷殘權益").limit, tiers[1], tiers).text, /無職業.*永久無法擔任任何日常工作/);
  assert.match(scopePlanText(field("傷殘保費豁免").limit, tiers[1], tiers).text, /受薪或營利工作.*恢復繳費/);
  assert.match(scopePlanText(field("雙倍賠償保障").limit, tiers[1], tiers).text, /英文列明行人身份.*勿理解為所有交通意外/);
  assert.ok(p.citations.some(c => c.claim_field === "coverage[10]" && c.page === 15 && c.quote.includes("while being a pedestrian")));
  for (const row of p.coverage.slice(2, 6)) assert.match(row.limit, /180日內/);
  assert.match(field("單眼晶體").limit, /50%.*並非單眼永久完全失明的100%/);
  assert.match(field("足腿縮短").limit, /5厘米或以上.*7\.5%/);
  assert.ok(p.citations.some(c => c.claim_field === "coverage[8]" && c.url.endsWith("accident-policy.pdf#page=13") && c.quote.includes("under age 19")));
  assert.match(field("意外疤痕保障").limit, /預支.*20%.*餘額/);
  assert.match(field("意外賠償共同上限").limit, /身故體恤.*雙倍賠償不扣/);
  assert.match(p.premium_notes, /1,180.*1,880.*富衛確認/);
  assert.equal(p.premium_sample.method, "published-table");
  assert.equal(p.premium_sample.rows.length, 23);
  assert.deepEqual(p.premium_sample.rows.filter(r => r.plan.startsWith("更心安計劃 · 職業2類")).map(r => r.noAge), [940,2820]);
  assert.equal(p.promo, undefined);
});

test("FWD Pet Care matches its carrier, with selected-tier costs, restrictions and quote caveats", () => {
  const p = get("pet-fwd");
  const carrier = get("pet-bolttech");
  assert.match(p.insurer_zh,/代理.*保特承保/);
  for (const key of ["coverage","key_terms","exclusions","plan_tiers","premium_range","premium_notes","premium_sample","premium_trials"]) {
    assert.deepEqual(p[key], carrier[key]);
  }
  assert.match(p.premium_notes, /8歲表價.*網上/);
  assert.match(p.premium_notes, /9至15歲只列續保/);
  assert.equal(p.premium_sample.rows.length, 24);
  assert.equal(p.premium_trials[0].rows.length, 9);
  assert.deepEqual(p.premium_sample.rows.filter(r => / · 6歲/.test(r.plan)).map(r => r.noAge), [1411.41,4277.27,7936.93]);
  const tiers = comparableTiers(p);
  assert.deepEqual(tiers.map(r => r.name), ["計劃1","計劃2","計劃3"]);
  for (const [i,t] of tiers.entries()) {
    const text = item => scopePlanText(p.coverage.find(row => row.item === item).limit,t,tiers)?.text;
    assert.match(text("第三者責任"), /每宗自付首HK\$3,000/);
    assert.match(text("第三者責任"), /香港具司法管轄權的法院/);
    assert.equal(/非由香港有管轄權法院/.test(text("海外保障") ?? ""), i > 0);
    assert.match(text("獸醫診金"), /共同保險20%/);
    assert.equal(!!scopePlanText(p.exclusions.find(x => x.includes("香港醫院發出的住院證明")),t,tiers,"term"), i > 0);
    if (!i) {
      assert.equal(text("緊急寄養費用"), "不適用");
      assert.equal(text("自選附加醫療費用"),"不適用");
    } else {
      assert.match(text("緊急寄養費用"), /最多5日.*50%.*超過4日/);
      assert.match(text("自選附加醫療費用"), /保險期內獸醫診所手術或住院.*須相關第1D項應付額耗盡後方可賠付.*20%共同保險/);
    }
  }
});

test("Pet Care: claims, replacement and promotional clawback stay attached to both listings", () => {
  for (const id of ["pet-bolttech", "pet-fwd"]) {
    const p = get(id);
    assert.equal(p.premium_sample.checked, p.premium_trials[0].checked);
    const at = time => premiumExamples(p, undefined, new Date(time));
    const before = at("2026-12-31T15:59:59Z");
    const after = at("2026-12-31T16:00:00Z");
    assert.equal(before.length, 3);
    assert.match(before[1].scenario, /20PET/);
    assert.equal(before[1].trialOffer.source, "https://www.fwd.com.hk/online-insurance/pets-insurance/");
    assert.equal(before[1].trialOffer.deadlineType, "promotion");
    assert.ok(p.source_urls.some(url => url.endsWith("/tnc_petcare_20pet.pdf")));
    assert.deepEqual(after, [before[0], before[2]]);
    assert.match(after[1].scenario, /松鼠狗/);
    assert.deepEqual(after[1].rows.map(row => row.noAge), [1411.41, 3697.69, 6857.85]);
    assert.ok(p.key_terms.some(t => /主診獸醫均須填妥並簽署/.test(t)));
    assert.ok(p.key_terms.some(t => /索償信、傳票.*立即轉交.*切勿自行回覆/.test(t)));
    assert.ok(p.key_terms.some(t => /12個曆月.*仲裁/.test(t)));
    const replacement = p.key_terms.findIndex(t => t.includes("更換同一物種一次"));
    assert.match(p.key_terms[replacement], /書面確認.*等候期.*兩隻合計不可超過/);
    const pages = i => p.citations.filter(c => c.claim_field === "key_terms[" + i + "]");
    assert.deepEqual(pages(replacement).map(c => c.page), [9, 10]);
    const promo = p.key_terms.findIndex(t => t.includes("20PET優惠"));
    assert.match(p.key_terms[promo], /簽發日起9個月.*扣回保費折扣.*折前/);
    assert.ok(pages(promo).some(c => c.page === 3 && /within9monthsfromthepolicyissuedate/i.test(c.quote.replace(/\s/g, ''))));
    const links = clauseSourceLinks(p).key_terms;
    assert.ok(links[replacement].exact && links[replacement].related?.length);
    assert.ok(links[promo].exact);
  }
});

test("MotorSmart Plus distinguishes the quote from the sample limits and driver excesses", () => {
  const p = get("motor-fwd");
  assert.match(p.insurer_zh, /代理.*保特承保/);
  const tiers = comparableTiers(p);
  const text = (item,i=0) => scopePlanText(p.coverage.find(x => x.item === item).limit,tiers[i],tiers)?.text;
  assert.match(text("第三者財物損毀"),/出入.*樣本.*2,000,000.*報價頁.*3,000,000.*批單/);
  assert.match(text("第三者財物損毀",1),/2,000,000/);
  assert.doesNotMatch(text("第三者財物損毀",1),/3,000,000/);
  assert.ok(p.citations.some(x=>x.claim_field==="coverage[1]" && x.page===5 && x.quote.includes("HK$2,000,000")));
  assert.match(text("擋風玻璃及車窗"), /不超過HK\$5,000才.*不是.*天窗/);
  assert.match(text("記名司機住院現金"), /香港註冊醫院.*批單/);
  assert.match(text("無索償折扣保障"), /扣除墊底費.*15%.*較低.*轉保/);
  assert.match(text("後備車輛"), /48小時.*48小時.*自付租金20%/);
  assert.match(text("後備車輛"), /碰撞損毀費.*燃油全數自付.*記名司機.*不負責送車/);
  assert.match(text("車損與盜竊自負額"), /受保車輛遭偷竊或企圖偷竊/);
  assert.match(p.key_terms[12], /公用或私人.*自有.*第三者法律責任另計.*2,000,000/);
  for (const tier of tiers) {
    const terms = p.key_terms.map(t => scopePlanText(t, tier, tiers, "term")?.text).filter(Boolean);
    assert.ok(terms.some(t => /主張事故非己方責任.*另有條件/.test(t)));
    assert.ok(terms.some(t => /逾8個月不退.*515/.test(t)));
    assert.ok(terms.some(t => /北上另購.*車上人員傷亡.*另選/.test(t)));
    assert.ok(terms.some(t => /北上.*1,140.*1,320.*商業險不適用/.test(t)));
    assert.ok(terms.some(t => /北上商業險.*1,106.*1,309.*人民幣1萬元/.test(t)));
  }
  assert.match(text("車損與盜竊自負額"), /不再併計.*第8\(a\)及\(b\)/);
  assert.match(p.key_terms[13], /有責.*180,000.*無責.*18,000.*另購商業/);
  assert.match(p.key_terms[14], /政府.*最多8座.*9座.*不能/);
  assert.ok(p.citations.some(c => c.claim_field === "key_terms[13]" && c.url.endsWith("dfe6bfae.pdf#page=2") && c.quote.includes("1,800")));
  assert.ok(p.citations.some(c => c.claim_field === "key_terms[14]" && c.url === "https://www.hzmbqfs.gov.hk/tc/about/" && c.quote.includes("八座位")));
  for (const c of p.coverage) {
    if (!c.item.startsWith("第三者")) assert.equal(text(c.item,1), undefined);
  }
  assert.equal(p.premium_sample.method, "official-calculator");
  assert.match(p.premium_sample.scenario, /2024 Toyota Prius.*240,000/);
  assert.deepEqual(p.premium_sample.rows.map(r=>[r.tier,r.age30,r.age60]),[["綜合保險",4549.68,4094.71],["第三者保險",2062,1855.8]]);
  assert.equal(p.premium_trials[0].rows.length,1);
  assert.match(p.premium_notes, /FMSPO10.*無效.*FLMSP10-.*清空/);
  assert.equal(p.promo, undefined);
});

test("HelperCare applies the prerequisites in DD1P and quotes by whole term, not per annum", () => {
  const p = get("domestic-helper-fwd");
  const text = name => p.coverage.find(c => c.item === name)?.limit;
  assert.match(p.insurer_zh, /代理.*保特承保/);
  assert.match(text("中醫跌打治療"), /500計入門診每年HK\$4,000/);
  assert.match(text("住院現金津貼"), /4\.2\.1.*有效應賠.*第三天起.*200.*6,000/);
  assert.match(text("緊急牙科費用"), /緊急牙科.*75%.*2,000/);
  assert.match(text("忠誠保障"), /扣除.*5,000.*期滿後30日.*較早期限.*24小時內報警/);
  assert.match(text("遣送費用"), /不等同.*返程費用責任/);
  assert.ok(p.key_terms.some(x => /14天內.*死亡個案為7天.*由知悉起計/.test(x)));
  assert.ok(p.citations.some(x => x.url === "https://www.labour.gov.hk/tc/faq/cap282b_whole.htm" && x.quote.includes("知悉事件後")));
  assert.ok(p.key_terms.some(x => /第2\.11條.*第2\.10條.*批註優先.*核實/.test(x)));
  for (const name of ["改聘費用","償還貸款保障"]) assert.match(text(name),/第5項有效應賠.*10,000/);
  assert.ok(p.key_terms.some(x=>/不超過65歲.*續保.*並非新造/.test(x)));
  assert.ok(p.exclusions.some(x=>/第2項的已有疾病.*只限第4.2.1條/.test(x)));
  const tiers = comparableTiers(p);
  assert.deepEqual(tiers.map(t=>!!scopePlanText(p.key_terms.find(x=>x.includes("第二年HK$612")),t,tiers,"term")), [false,true]);
  assert.equal(p.premium_sample.method, "official-calculator");
  assert.deepEqual(p.premium_sample.rows.map(r=>[r.plan,r.age30,r.age60]),[["一年保單",691.48,691.48],["兩年保單",1314.89,1314.89]]);
  assert.deepEqual(p.premium_trials[0].rows.map(r=>[r.age30,r.age60]),[[622.34,622.34],[1183.41,1183.41]]);
  assert.match(p.premium_notes,/FLHPC10D.*格式不同/);
  assert.ok(p.citations.some(c => c.claim_field === "key_terms[15]" && c.url.startsWith("https://www.labour.gov.hk/") && c.quote.includes("指明的職業病")));
  for (const tier of tiers) {
    const terms = p.key_terms.map(t => scopePlanText(t, tier, tiers, "term")?.text).filter(Boolean);
    assert.ok(terms.some(t => /未有索償發生.*未遞表.*90%.*保留HK\$500/.test(t)));
    assert.ok(terms.some(t => /指明的職業病.*14天.*7天.*知悉/.test(t)));
    const exclusions = p.exclusions.map(t => scopePlanText(t, tier, tiers, "term")?.text).filter(Boolean);
    assert.ok(exclusions.some(t => /整容.*意外傷害.*本地家傭.*緊急牙科/.test(t)));
  }
  const at = time => premiumExamples(p, undefined, new Date(time));
  const before = at("2026-12-31T15:59:59Z");
  assert.equal(before.length, 2);
  assert.deepEqual(at("2026-12-31T16:00:00Z"), [before[0]]);
});

test("Both MyTravel listings resolve current Chinese provisions to the visually reviewed October file, not the old address", () => {
  const versions = read("docs/review/pdf-version-evidence.json");
  const fresh = "/docs/brochures/fwd-mytravel-tmt-c-2026-003-202610-zh.pdf";
  const older = "/docs/brochures/fwd-mytravel-tmt-c-2026-003-zh.pdf";
  assert.equal(versions[fresh].sha256, "f1086931515765b3a8d62a91a7c28c365714f72ed681cd62bee9fd79ef1f9ebf");
  const unique = new Set();
  for (const id of ["travel-fwd", "travel-bolttech"]) {
    const p = get(id);
    const refs = evidenceEntries(p).filter(e => e.kind === "citation");
    const old = refs.filter(e => e.url.startsWith(older + "#"));
    assert.equal(old.length, 1, "older PDF only for explicit version history");
    assert.equal(old[0].page, 24);
    assert.match(old[0].item, /舊址.*勿使用/);
    const current = refs.filter(e => e.url.startsWith(fresh + "#"));
    assert.ok(current.length >= 6);
    for (const entry of current) {
      assert.equal(entry.review?.source, versions[fresh].document_url);
      assert.ok(entry.review.scan_regions?.length);
      assert.doesNotMatch(entry.quote, /德輔道/);
      unique.add(entry.page + "|" + entry.quote);
    }
    assert.ok(current.some(e => e.page === 17 && /12\.1\.6.*黑色.*百分之一百/.test(e.quote)));
    assert.ok(current.some(e => e.page === 18 && /12\.1\.7.*紅色.*百分之五十/.test(e.quote)));
    const anchor = current.find(e => e.page === 24);
    const index = p.key_terms.indexOf(anchor.item);
    assert.ok(index >= 0);
    const source = clauseSourceLinks(p).key_terms[index];
    assert.ok(source.exact && source.related?.length === 2);
    assert.ok(new URL(source.href, "https://a.invalid/").searchParams.get("ref") === anchor.fingerprint);
  }
  assert.equal(unique.size, 22);
});

test("FWD reconstruction is a bounded benefit, not an unconditional allowance for cosmetic surgery", () => {
  for (const [id, count] of [["medical-fwd", 48], ["high-end-fwd-premier", 24]]) {
    const p = get(id);
    const rows = p.coverage.flatMap((c, i) => c.item.startsWith("重建手術保障（") ? [[c, i]] : []);
    assert.equal(rows.length, count);
    for (const [row, i] of rows) {
      assert.match(row.limit, /主診註冊醫生書面建議.*住院或日症.*美容或整容.*意外後超過90日但12個月內.*切除當日起12個月內/);
      const sources = p.citations.filter(c => c.claim_field === "coverage[" + i + "]");
      assert.ok(sources.every(c => c.url.split("#")[0] === row.source_url.split("#")[0]), row.item);
      const text = sources.map(c => c.quote).join("");
      assert.equal(text.split("以美容或整容為目的而進行").length - 1, 2, row.item);
      assert.match(text, /超過九十\(90\)日後接受.*於乳房切除手術當日起計十二\(12\)個月內接受/);
    }
  }
  const ward = get("medical-fwd").coverage.find(c => c.item === "合資格病房級別（F00051-02-000-04）");
  assert.equal(ward.quote, "合資格病房級別標準半私家病房");
});

test("EBoost: distinguish applications, issue deadlines and the two-page contractual conversion right", () => {
  const p = get("topup-fwd-supplementary");
  assert.doesNotMatch(p.premium_sample.conditions, /各50%|另有指定渠道/);
  for (const text of [p.premium_notes, p.premium_sample.conditions]) {
    assert.match(text, /2026年8月8日至12月31日.*截止後新申請不適用/);
  }
  assert.match(p.premium_notes, /扣除優惠後首年保費連徵費.*2027年2月28日/);
  const index = p.coverage.findIndex(c => c.item === "智．承轉換選項");
  const clauses = p.citations.filter(c => c.claim_field === "coverage[" + index + "]");
  assert.ok(clauses.some(c => c.page === 36 && /連續生效滿兩.*毋須健康核保.*計劃1/.test(c.quote)));
  assert.ok(clauses.some(c => c.page === 37 && /相同或較低病房級別.*三十\(30\)日前提出.*不可撤回/.test(c.quote)));
  assert.ok(p.citations.some(c => c.page === 2 && /指定銷售渠道.*保費徵費遞交至富衛/.test(c.quote)));
});

test("MyTravel issuer and agency: same wording, limited rerouting and health disclosure", () => {
  const viaAgency = get("travel-fwd"), issuer = get("travel-bolttech");
  assert.deepEqual(viaAgency.coverage, issuer.coverage);
  assert.deepEqual(viaAgency.promo, issuer.promo);
  assert.deepEqual(viaAgency.exclusions[0], issuer.exclusions[0]);
  assert.deepEqual(viaAgency.premium_sample.rows.map(r => r.noAge), issuer.premium_sample.rows.map(r => r.noAge));
  for (const record of [viaAgency,issuer]) {
    const entries = evidenceEntries(record);
    for (const tier of comparableTiers(record)) {
      const text = record.key_terms.map(k => scopePlanText(k, tier, comparableTiers(record), 'term')?.text).join(' ');
      assert.match(text, /醫療或牙科事件.*必須通知保特.*取消旅程/);
      assert.match(text, /連續維持12個月/);
      assert.match(text, /提交書面損失證明後60日/);
      assert.equal(text.includes("起算點未明"), !tier.name.startsWith("經濟"));
    }
    assert.match(record.exclusions[0], /起義.*合理預防措施.*改道/);
    for (const [page,phrase] of [[27, "持續披露責任"], [26, "1.18 戰爭"], [26, "1.20 對政府"]]) {
      const entry = entries.find(e => e.page === page && e.quote?.includes(phrase));
      assert.ok(entry?.review?.scan_regions?.length);
    }
    assert.ok(entries.some(e => e.page === 27 && e.review && /newmedicalordentalevent/i.test(e.quote.replace(/\s/g,''))));
  }
  for (const tier of comparableTiers(viaAgency)) {
    const note = scopePlanText(viaAgency.premium_notes, tier, comparableTiers(viaAgency), "premium-note");
    assert.match(note.text, /未計徵費或折扣.*不可疊用.*單人例子不適用/);
  }
});
