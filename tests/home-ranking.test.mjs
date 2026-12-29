import { PDF_DOCUMENT_HASHES } from '../src/lib/generated/pdf-manifest.ts';
import { publicPdfScope } from './helpers/pdf-test-scope.mjs';
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { HOME_SCENARIOS, homeRankReason, parseHomeScenario, rankHomeProducts } from "../src/lib/homeRanking.ts";
import { premiumExamples } from "../src/lib/premium-sample.ts";
import { HOME_EVIDENCE, HOME_REFERENCE_EVIDENCE } from "../src/lib/homeRankingEvidence.ts";

const home = JSON.parse(readFileSync(new URL("../public/data/insurance-data.json", import.meta.url), "utf8"))
  .products.filter(product => product.category === "home");
const blue = home.find(product => product.id === "home-blue-cross");
const hsbc = home.find(product => product.id === "home-hsbc");

test("HomeSure needs both the allowance and the eligibility clause before scoring", () => {
  const plan = home.find(product => product.id === "home-dah-sing");
  for (const [role, metric, condition, field] of [
    ["tenant", "lodging", "住宿條件", "key_terms[6]"],
    ["owner", "lodging", "住宿條件", "key_terms[6]"],
    ["landlord", "rent-loss", "租金條件", "key_terms[6]"],
    ["landlord", "damage", "起訴條件", "key_terms[7]"],
  ]) {
    const rank = product => rankHomeProducts([product], role)[0].rows;
    const measure = rows => rows.find(row => row.evidence?.id === metric);
    const rows = rank(plan);
    const rule = rows.find(row => row.evidence?.id === condition);
    assert.equal(measure(rows).evidence.page, 12);
    assert.ok(measure(rows).points > 0);
    assert.equal(rule.evidence.page, 14);
    assert.match(rule.evidence.evidenceHref, /ref=/);
    const stale = structuredClone(plan);
    stale.citations.find(c => c.claim_field === field).quote += " altered";
    assert.equal(measure(rank(stale)).points, null);
  }
});

test("tenant shortlist uses one contract and plan per product, with role-specific evidence", () => {
  const results = rankHomeProducts(home, "tenant");
  const [first, second] = results;
  assert.equal(first.product.id, blue.id);
  assert.match(homeRankReason(results), /高 20 分.*財物總上限.*13.3 分/);
  assert.equal(homeRankReason([first]), null);
  assert.match(first.plan, /家居至專寶\+ · 計劃1.*租客/);
  assert.equal(first.badge, "已核項目暫列首位");
  assert.equal(first.rows.find(row => row.evidence?.id === "contents").evidence.value, 3_000_000);
  assert.equal(second.product.id, hsbc.id);
  assert.match(second.plan, /計劃4.*租客/);
  assert.equal(second.badge, "已核項目暫列次位");
  const complete = rankHomeProducts([blue, hsbc], "tenant");
  assert.ok(complete.every(row => !row.pendingPoints));
  assert.deepEqual(complete.map(row => row.badge), ["已核實項目首位", "已核實項目次位"]);
  assert.match(second.rows.find(row => row.evidence?.id === "tenant").evidence.text, /業主固定裝置/);
  assert.equal(second.score, second.rows.reduce((total, row) => total + row.points, 0));
});

test("AXA tenant ranking uses the direct A/B schedule, not the C/D landlord amounts", () => {
  const tenant = rankHomeProducts(home, "tenant").find(row => row.product.id === "home-axa");
  const landlord = rankHomeProducts(home, "landlord").find(row => row.product.id === "home-axa");
  assert.match(tenant.plan, /Plan B.*租客/);
  assert.equal(tenant.rows.find(row => row.evidence?.id === "contents").evidence.value, 1_600_000);
  assert.match(tenant.rows.find(row => row.evidence?.id === "tenant").evidence.text, /承租樓宇/);
  assert.notEqual(tenant.rank, null);
  assert.match(landlord.plan, /Plan D.*出租業主/);
  assert.equal(landlord.rows.find(row => row.evidence?.id === "rent-loss").evidence.value, 75_000);
});

test("AXA ranking opens the reviewed clause and drops points when the underlying citation changes", () => {
  const axa = structuredClone(home.find(p => p.id === "home-axa"));
  const [before] = rankHomeProducts([axa], "tenant");
  const contents = before.rows.find(r => r.evidence?.id === "contents");
  assert.match(contents.evidence.evidenceHref, /^\/documents\?product=home-axa&kind=coverage&entry=0&ref=[0-9a-f]+$/);
  axa.coverage[0].quote += " changed";
  const [after] = rankHomeProducts([axa], "tenant");
  assert.equal(after.rows[before.rows.indexOf(contents)].evidence, undefined);
  assert.equal(after.rows[before.rows.indexOf(contents)].points, null);
  assert.ok(after.score === null || after.score < before.score);
});

test("tenant, owner-occupier and landlord are the first shortcuts; old shared scenario maps to pets", () => {
  assert.deepEqual(HOME_SCENARIOS.map(row => row.id), ["tenant", "owner", "landlord", "pet", "helper", "leaks"]);
  assert.equal(parseHomeScenario("pets-helpers"), "pet");
  assert.equal(parseHomeScenario("helper"), "helper");
  assert.equal(parseHomeScenario("unknown"), null);
  assert.equal(parseHomeScenario(null), null);
});

test("ranking retains missing, historical and partial records without treating them as exclusions", () => {
  for (const scenario of HOME_SCENARIOS) {
    const results = rankHomeProducts(home, scenario.id);
    assert.equal(results.length, home.length);
    assert.equal(new Set(results.map(row => row.product.id)).size, home.length);
    for (const id of ["home-starr", "home-china-taiping"]) {
      const result = results.find(row => row.product.id === id);
      assert.equal(result.score, null);
      assert.equal(result.rank, null);
      assert.equal(result.badge, null);
    }
    assert.ok(results.filter(row => row.rank !== null).length >= 7, scenario.id);
    assert.ok(results.filter(row => row.referenceOnly).some(row => row.product.id === "home-china-taiping"));
    const fwd = results.find(row => row.product.id === "home-fwd");
    assert.equal(fwd.referenceOnly, false);
    assert.ok(fwd.rank > 0, scenario.id);
    assert.ok(fwd.rows.filter(row => row.evidence).every(row => row.evidence.evidenceHref?.startsWith("/documents?product=home-fwd&")));
  }
  const [single] = rankHomeProducts([blue], "tenant");
  assert.equal(single.score, 100);
  assert.equal(single.rank, null);
  assert.equal(single.badge, null);
  const [archived] = rankHomeProducts([{ ...blue, record_status: "archived" }], "tenant");
  assert.equal(archived.score, null);
  assert.equal(archived.badge, null);
});

test("partial points are not normalized, and missing daily accommodation is not a zero", () => {
  const owner = rankHomeProducts(home, "owner");
  const result = owner.find(row => row.product.id === "home-zurich");
  const lodging = result.rows.find(row => row.evidence?.id === "lodging");
  assert.equal(lodging.points, null);
  assert.match(lodging.evidence.text, /並非每日/);
  assert.equal(result.pendingPoints, 15);
  assert.equal(result.score, 38.3);
  assert.notEqual(result.rank, null);
  const filtered = rankHomeProducts(home.filter(row => row.id === "home-zurich" || row.id === "home-blue-cross"), "owner");
  assert.equal(filtered[1].score, result.score);
  assert.match(homeRankReason(filtered), /待核項目/);
});

test("exactly sourced zero excess is not unknown; tied second gets no badge", () => {
  const [first, ...others] = rankHomeProducts(home, "leaks");
  assert.equal(first.rows[0].evidence.value, 0);
  assert.equal(first.rows[0].points, 100);
  assert.equal(first.rank, 1);
  assert.equal(first.badge, "已核實項目首位");
  const seconds = others.filter(row => row.rank === 2);
  assert.ok(seconds.length > 1);
  assert.ok(seconds.every(row => row.tied && row.badge === null));
  assert.equal(others.find(row => row.product.id === "home-qbe").score, 90);
});

test("pets and helpers rank independently, and optional terms stay labelled", () => {
  const pets = rankHomeProducts(home, "pet");
  const helpers = rankHomeProducts(home, "helper");
  assert.ok(pets.filter(row => row.rank !== null).length >= 9);
  assert.ok(helpers.filter(row => row.rank !== null).length >= 9);
  const bluePet = pets.find(row => row.product.id === blue.id);
  assert.equal(bluePet.score, 90);
  assert.equal(bluePet.pendingPoints, 0);
  const blueVet = bluePet.rows.find(row => row.evidence?.id === "pet-medical");
  assert.equal(blueVet.points, 15);
  assert.match(blueVet.evidence.text, /火災、搶劫或爆竊.*24小時.*3個月.*5,000/);
  assert.match(blueVet.evidence.evidenceHref, /ref=/);
  assert.equal(bluePet.rows.find(row => row.evidence?.id === "pet-damage").points, 0);
  assert.ok(pets.filter(row => row.tied).every(row => row.badge === null));
  const pet = pets.find(row => row.product.id === "home-dah-sing");
  assert.equal(pet.score, 15);
  const medical = pet.rows.find(row => row.evidence?.id === "pet-medical");
  assert.equal(medical.evidence.optional, true);
  assert.equal(medical.points, 15);
  const helper = helpers.find(row => row.product.id === "home-msig");
  const comp = helper.rows.find(row => row.evidence?.id === "helper-comp");
  assert.equal(comp.evidence.optional, true);
  assert.match(comp.evidence.text, /100,000,000/);
  assert.equal(comp.points, 65);
  const blueComp = helpers.find(row => row.product.id === "home-blue-cross").rows.find(row => row.evidence?.id === "helper-comp");
  assert.equal(blueComp.points, null);
  assert.match(blueComp.evidence.text, /唔將兩者當成同一項/);
});

test("landlord plans distinguish eligible rental loss, default, contents damage and building-only cover", () => {
  const [landlord, followup] = rankHomeProducts(home, "landlord");
  assert.match(landlord.plan, /計劃5.*未加購/);
  assert.match(landlord.rows.find(row => row.evidence?.id === "damage").evidence.text, /24小時內報警.*定.*罪行/);
  assert.equal(landlord.rows.find(row => row.evidence?.id === "rent-loss").evidence.value, 240_000);
  assert.equal(followup.rows.find(row => row.evidence?.id === "default").evidence.optional, true);
  const avo = rankHomeProducts(home, "landlord").find(row => row.product.id === "home-avo");
  const loss = avo.rows.find(row => row.label === "受保財物事故租金損失上限");
  assert.equal(loss.points, 10);
  assert.equal(loss.evidence.optional, true);
  assert.equal(loss.evidence.value, 60_000);
  assert.match(loss.evidence.text, /3個月租金.*較低/);
  assert.match(avo.plan, /單一租客/);
  assert.equal(avo.rows.find(row => row.evidence?.id === "財物損毀觸發").evidence.page, 10);
  assert.equal(avo.rows.find(row => row.evidence?.id === "多人租約限制").evidence.page, 11);
  const arrears = avo.rows.find(row => row.evidence?.id === "default");
  assert.equal(arrears.points, 15);
  assert.equal(arrears.evidence.optional, true);
  assert.equal(arrears.evidence.page, 10);
});

test("Avo: ranking depends on the shared building cap, mortgagee and applicable helper conditions", () => {
  const original = home.find(p => p.id === "home-avo");
  const ranked = (role, p = original) => rankHomeProducts([p], role)[0];
  const find = (role, id, p) => ranked(role, p).rows.find(r => r.evidence?.id === id);
  for (const [role, id, page] of [
    ["tenant", "責任限額", 5], ["owner", "責任限額", 5], ["pet", "責任限額", 5],
    ["helper", "家傭身份", 2], ["helper", "個人物件限制", 3],
    ["landlord", "樓宇共用上限", 8], ["landlord", "承按人收款", 12],
    ["leaks", "滲漏責任除外", 7],
  ]) {
    const evidence = find(role, id).evidence;
    assert.match(evidence.source, /hom-o-policy-en\.pdf$/);
    assert.equal(evidence.page, page);
    assert.match(evidence.evidenceHref, /ref=/);
  }
  assert.match(find("landlord", "樓宇共用上限").evidence.text, /5,000,000.*借貸餘額.*較低/);
  assert.match(find("helper", "個人物件限制").evidence.text, /電子器材.*貴重物品.*金錢/);
  const changed = structuredClone(original);
  const cap = changed.citations.find(c => c.claim_field === "coverage[66]" && c.page === 8);
  assert.match(cap.quote, /outstanding loan amount.*whichever is lower/);
  cap.quote += " revised";
  for (const id of ["default", "rent-loss"]) assert.equal(find("landlord", id, changed).points, null);
  assert.equal(find("landlord", "rent-loss").points, 10);
});

test("Avo: preserve shared add-ons, explicit exclusions and unresolved water excess", () => {
  const ranked = scenario => rankHomeProducts(home, scenario).find(r => r.product.id === "home-avo");
  for (const scenario of ["pet", "helper"]) {
    assert.match(ranked(scenario).plan, /租客/);
    assert.ok(ranked(scenario).rows.some(r => r.evidence?.source.includes("hom-t-benefits")));
  }
  assert.equal(ranked("helper").rows.find(r => r.evidence?.id === "helper-comp").points, 0);
  const water = ranked("leaks").rows.find(r => r.evidence?.id === "excess");
  assert.equal(water.points, null);
  assert.match(water.evidence.text, /1,500–20,000/);
});

test("every evidence row links an HTTPS official source or an existing bundled PDF, with PDF page locators", () => {
  const profiles = [...Object.values(HOME_EVIDENCE).flatMap(Object.values), ...Object.values(HOME_REFERENCE_EVIDENCE)];
  for (const profile of profiles) {
    assert.ok(profile.plan);
    assert.equal(new Set(profile.rows.map(row => row.id)).size, profile.rows.length);
    for (const row of profile.rows) {
      assert.ok(row.text);
      if (row.source.startsWith("/docs/brochures/")) {
        assert.ok(Number.isInteger(row.page) && row.page > 0);
        assert.ok(publicPdfScope ? PDF_DOCUMENT_HASHES[row.source.split('#')[0]] : existsSync(new URL(`../public${row.source}`, import.meta.url)), row.source);
      } else {
        assert.equal(new URL(row.source).protocol, "https:");
        if (row.page !== undefined) assert.ok(Number.isInteger(row.page) && row.page > 0);
      }
    }
  }
});

test("Easy HomeCare scores require the relevant limitation and expire only the promotional quote", () => {
  const original = home.find(product => product.id === "home-fwd");
  const samples = time => premiumExamples(original, undefined, new Date(time));
  const before = samples("2026-12-31T15:59:59Z");
  assert.equal(before.length, 2);
  assert.match(before[1].scenario, /EHOME10/);
  assert.deepEqual(samples("2026-12-31T16:00:00Z"), [before[0]]);
  for (const [scenario, criterion, limitation, page] of [
    ["tenant", "tenant", "判決限制", 8],
    ["tenant", "liability", "判決限制", 8],
    ["owner", "liability", "判決限制", 8],
    ["landlord", "liability", "判決限制", 8],
    ["pet", "pet-liability", "判決限制", 8],
    ["leaks", "excess", "慢性滲漏", 3],
  ]) {
    const p = structuredClone(original);
    const row = id => rankHomeProducts([p], scenario)[0].rows.find(r => r.evidence?.id === id);
    assert.ok(row(criterion).points > 0);
    const evidence = row(limitation).evidence;
    assert.equal(evidence.page, page);
    const params = new URL(evidence.evidenceHref, "https://example.invalid").searchParams;
    assert.equal(params.get("kind"), "citation");
    p.citations[Number(params.get("entry"))].quote += " changed";
    assert.equal(row(criterion).points, null);
  }
});

test("Easy HomeCare uses current bolttech terms, not the other plan promoted to ineligible homes", () => {
  const p = home.find(x => x.id === "home-fwd");
  assert.equal(p.record_status, "active");
  const row = (scenario, id) => rankHomeProducts([p],scenario)[0].rows.find(r => r.evidence?.id === id);
  assert.equal(row("tenant","tenant").evidence.page, 8);
  assert.equal(row("tenant","lodging").evidence.value, 1_000);
  assert.equal(row("owner","contents").evidence.value, 500_000);
  assert.equal(row("landlord","liability").evidence.value, 5_000_000);
  assert.equal(row("landlord","damage").points, 0);
  assert.equal(row("landlord","rent-loss"), undefined);
  assert.equal(row("pet","pet-liability").points, 35);
  assert.equal(row("pet","pet-damage").points, 0);
  assert.equal(row("helper","helper-property").evidence.value, 5_000);
  assert.equal(row("helper","helper-comp"), undefined);
  assert.equal(row("leaks","excess").points, 90);
  assert.equal(row("leaks","excess").evidence.page, 6);
  assert.match(p.exclusions[0],/連續超過60天.*盜竊.*惡意破壞/);
  assert.match(p.premium_notes, /378\.38.*378\.42.*0\.04/);
  assert.deepEqual(p.premium_sample.rows.map(r=>r.noAge), Array(4).fill(420.42));
  assert.deepEqual(p.premium_trials[0].rows.map(r=>r.noAge), Array(4).fill(378.38));
});

test("Liberty separates home and optional helper limits, and does not score an unanswered landlord or leak condition", () => {
  const product = home.find(p => p.id === "home-liberty");
  const ranked = scenario => rankHomeProducts([product], scenario)[0];
  for (const scenario of ["owner", "tenant", "helper", "landlord", "leaks"]) {
    const rows = ranked(scenario).rows.filter(r => r.evidence?.page);
    assert.ok(rows.length > 0);
    for (const r of rows) assert.match(r.evidence.evidenceHref, /^\/documents\?product=home-liberty&kind=/);
  }
  for (const s of ["landlord", "leaks"]) assert.equal(ranked(s).score, null);
  const helper = ranked("helper").rows.filter(r => r.evidence);
  assert.equal(helper.find(r => r.evidence.id === "helper-property").evidence.value, 10_000);
  assert.ok(helper.every(r => r.evidence.optional));
  assert.equal(product.premium_sample.rows.length, 14);
  assert.deepEqual(product.premium_sample.rows.filter(r => r.tier === "Plan 1").map(r => r.noAge), [500, 600]);
});



test("each registered home ranking source still resolves after a catalogue refresh", () => {
  const links = JSON.parse(readFileSync(new URL("../src/lib/generated/home-ranking-links.json", import.meta.url), "utf8"));
  for (const [id, scenarios] of Object.entries(links)) {
    const product = home.find(p => p.id === id);
    assert.ok(product, id);
    for (const [scenario, refs] of Object.entries(scenarios)) {
      const { rows } = rankHomeProducts([product], scenario)[0];
      for (const key of Object.keys(refs)) {
        const row = rows.find(r => r.evidence?.id === key);
        assert.ok(row?.evidence?.evidenceHref, `${id} / ${scenario} / ${key} has a stale evidence link`);
      }
    }
  }
});

test("MyHomeGuard only scores the ceiling or excess alongside the English qualifying clause", () => {
  const product = home.find(p => p.id === "home-chubb");
  for (const [scenario, id, condition, page, points] of [
    ["owner", "liability", "法律責任", 7, 17.5],
    ["tenant", "liability", "法律責任", 7, 15],
    ["leaks", "excess", "固定管道", 9, 85],
  ]) {
    const ranked = item => rankHomeProducts([item], scenario)[0].rows;
    const metric = item => ranked(item).find(row => row.evidence?.id === id);
    const clause = ranked(product).find(row => row.evidence?.id === condition).evidence;
    assert.equal(clause.page, page);
    assert.equal(metric(product).points, points);
    const ref = new URLSearchParams(clause.evidenceHref.split("?")[1]);
    assert.equal(ref.get("kind"), "citation");
    const changed = structuredClone(product);
    const source = changed.citations[Number(ref.get("entry"))];
    assert.match(source.quote, scenario === "leaks" ? /fixed pipe bursting/ : /legally liable/);
    source.quote += " altered";
    assert.equal(metric(changed).points, null);
  }
  const tenant = rankHomeProducts([product], "tenant")[0];
  assert.equal(tenant.rows.find(row => row.evidence?.id === "tenant").points, null);
  assert.equal(tenant.rows.find(row => row.evidence?.id === "租客身分").evidence.page, 8);
});

test("all scored rows have a bound evidence entry and fail closed when sources disappear", () => {
  for (const scenario of HOME_SCENARIOS) {
    for (const result of rankHomeProducts(home, scenario.id)) {
      for (const row of result.rows.filter(row => row.points !== null)) {
        assert.match(row.evidence?.evidenceHref ?? "", /^\/documents\?product=/, `${result.product.id} ${scenario.id} ${row.label}`);
      }
    }
    for (const id of ["home-avo", "home-hsbc", "home-zurich"]) {
      const original = home.find(product => product.id === id);
      const changed = { ...structuredClone(original), coverage: [], citations: [], source_urls: [] };
      const result = rankHomeProducts([changed], scenario.id)[0];
      assert.equal(result.score, null, `${id} ${scenario.id}`);
    }
  }
});

test("Avo and HSBC exact excerpts survive only while their source claims remain unchanged", () => {
  for (const [id, expected] of [["home-avo", 56.7], ["home-hsbc", 80]]) {
    const p = structuredClone(home.find(product => product.id === id));
    const before = rankHomeProducts([p], "tenant")[0];
    assert.equal(before.score, expected);
    const evidence = before.rows.find(row => row.evidence?.id === "contents").evidence;
    const params = new URLSearchParams(evidence.evidenceHref.split("?")[1]);
    const field = params.get("kind") === "coverage" ? p.coverage : p.citations;
    field[Number(params.get("entry"))].quote += " changed";
    const after = rankHomeProducts([p], "tenant")[0];
    assert.equal(after.rows.find(row => row.label === "家居財物總上限").points, null);
    assert.ok(after.score < before.score);
  }
  const avo = rankHomeProducts([home.find(p => p.id === "home-avo")], "tenant")[0];
  assert.equal(avo.rows.find(row => row.label === "列明租客專屬保障").points, 20);
  assert.match(avo.rows.find(row => row.evidence?.id === "租約責任限制").evidence.text, /租約.*不保/);
});

test("Zurich web amount is bound to the exact quoted size-band entry", () => {
  const original = home.find(product => product.id === "home-zurich");
  // The insurer's reviewed size band is coverage[3]: 1,501+ gross or 1,201+ net,
  // HK$1.25m comprehensive, without the optional additional contents cover.
  for (const scenario of ["owner", "tenant"]) {
    const before = rankHomeProducts([original], scenario)[0];
    const row = before.rows.find(row => row.evidence?.id === "contents");
    assert.equal(row.evidence.value, 1_250_000);
    assert.match(row.evidence.evidenceHref, /kind=coverage&entry=3/);
    for (const field of ["quote", "limit", "item", "source_url"]) {
      const changed = structuredClone(original);
      changed.coverage[3][field] += " changed";
      const after = rankHomeProducts([changed], scenario)[0];
      assert.equal(after.rows.find(row => row.label === "家居財物總上限").points, null, `${scenario} ${field}`);
      assert.equal(after.pendingPoints, before.pendingPoints + row.weight, `${scenario} ${field}`);
    }
  }
});


test("PDF ranking citations are invalidated when product document identity changes", () => {
  for (const id of ["home-avo", "home-hsbc"]) {
    const product = structuredClone(home.find(row => row.id === id));
    assert.notEqual(rankHomeProducts([product], "owner")[0].score, null);
    product.source_document_version = "changed for test";
    const changed = rankHomeProducts([product], "owner")[0];
    assert.equal(changed.score, null);
    assert.equal(changed.pendingPoints, 100);
  }
});

test("Avo: a benefit table alone cannot earn points if qualifying clauses are changed", () => {
  for (const [scenario, evidenceId, dependencies] of [
    ["tenant", "tenant", ["租約責任限制"]],
    ["landlord", "rent-loss", ["財物損毀觸發", "多人租約限制", "租金扣減"]],
    ["landlord", "default", ["多人租約限制", "租金扣減"]],
    ["pet", "pet-death-theft", ["寵物身故條件"]],
  ]) {
    const row = (p, id) => rankHomeProducts([p], scenario)[0].rows.find(r => r.evidence?.id === id);
    for (const dependency of dependencies) {
      const p = structuredClone(home.find(r => r.id === "home-avo"));
      assert.ok(row(p, evidenceId).points > 0);
      const params = new URLSearchParams(row(p, dependency).evidence.evidenceHref.split("?")[1]);
      assert.equal(params.get("kind"), "citation");
      p.citations[Number(params.get("entry"))].quote += " changed";
      assert.equal(row(p, evidenceId).points, null, scenario + ":" + dependency);
    }
  }
});

test("AXA household scores require both the limit and the qualifying clauses", () => {
  for (const [scenario, criterion, qualifier, amount] of [
    ["tenant", "lodging", "住宿保額表", 1_500],
    ["tenant", "tenant", "還原費限制", 1],
    ["helper", "helper-property", "家傭財物限制", 10_000],
    ["landlord", "rent-loss", "損租計算", 75_000],
  ]) {
    const p = structuredClone(home.find(p => p.id === "home-axa"));
    const rows = () => rankHomeProducts([p], scenario)[0].rows;
    const score = () => rows().find(r => r.evidence?.id === criterion);
    assert.equal(score().evidence.value, amount);
    const link = rows().find(r => r.evidence?.id === qualifier).evidence.evidenceHref;
    const params = new URL(link, "https://example.invalid").searchParams;
    assert.equal(params.get("kind"), "citation");
    p.citations[Number(params.get("entry"))].quote += "test: changed condition";
    assert.equal(score().points, null);
  }
});

test("Blue Cross: helper property points need both the live-in contract and police report evidence", () => {
  const helper = product => rankHomeProducts([product], "helper")[0].rows;
  const rows = helper(blue);
  const property = entries => entries.find(r => r.evidence?.id === "helper-property");
  assert.equal(property(rows).evidence.value, 5_000);
  assert.match(property(rows).evidence.text, /全職同住.+24小時/);
  for (const [label, page] of [["同住僱員條件", 23], ["家傭物品報案", 26]]) {
    const anchor = rows.find(row => row.label === label).evidence;
    assert.equal(anchor.page, page);
    assert.match(anchor.evidenceHref, /ref=/);
    const modified = { ...blue, citations: blue.citations.filter(c =>
      !(c.claim_field === "coverage[16]" && c.page === page)) };
    assert.equal(property(helper(modified)).points, null);
  }
});

test("BOCG: rank tenant contents only alongside the let or sub-let theft exception", () => {
  const boc = home.find(product => product.id === "home-boc-group-insurance");
  const contents = (product, scenario) => rankHomeProducts([product], scenario)[0].rows
    .find(row => row.evidence?.id === "contents");
  const note = rankHomeProducts([boc], "tenant")[0].rows.find(r => r.label === "出租住所盜竊除外");
  assert.equal(note.evidence.page, 7);
  assert.match(note.evidence.evidenceHref, /kind=citation.*ref=/);
  assert.equal(contents(boc, "tenant").evidence.value, 1_200_000);
  const modified = { ...boc, citations: boc.citations.filter(c =>
    !(c.claim_field === "exclusions[8]" && c.page === 7)) };
  assert.equal(contents(modified, "tenant").points, null);
  assert.equal(contents(modified, "owner").evidence.value, 1_200_000);
});
