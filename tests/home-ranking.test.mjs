import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { HOME_SCENARIOS, homeRankReason, parseHomeScenario, rankHomeProducts } from "../src/lib/homeRanking.ts";
import { HOME_EVIDENCE, HOME_REFERENCE_EVIDENCE } from "../src/lib/homeRankingEvidence.ts";

const home = JSON.parse(readFileSync(new URL("../public/data/insurance-data.json", import.meta.url), "utf8"))
  .products.filter(product => product.category === "home");
const blue = home.find(product => product.id === "home-blue-cross");
const hsbc = home.find(product => product.id === "home-hsbc");

test("tenant shortlist uses one contract and plan per product, with role-specific evidence", () => {
  const results = rankHomeProducts(home, "tenant");
  const [first, second] = results;
  assert.equal(first.product.id, blue.id);
  assert.match(homeRankReason(results), /高 20 分.*財物總上限.*13.3 分/);
  assert.equal(homeRankReason([first]), null);
  assert.match(first.plan, /家居至專寶\+ · 計劃1.*租客/);
  assert.equal(first.badge, "已核實首位");
  assert.equal(first.rows.find(row => row.evidence?.id === "contents").evidence.value, 3_000_000);
  assert.equal(second.product.id, hsbc.id);
  assert.match(second.plan, /計劃4.*租客/);
  assert.equal(second.badge, "已核實次位");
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
    assert.ok(results.filter(row => row.referenceOnly).some(row => row.product.id === "home-fwd"));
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
  assert.equal(first.badge, "已核實首位");
  const seconds = others.filter(row => row.rank === 2);
  assert.ok(seconds.length > 1);
  assert.ok(seconds.every(row => row.tied && row.badge === null));
  assert.equal(others.find(row => row.product.id === "home-qbe").score, null);
});

test("pets and helpers rank independently, and optional terms stay labelled", () => {
  const pets = rankHomeProducts(home, "pet");
  const helpers = rankHomeProducts(home, "helper");
  assert.ok(pets.filter(row => row.rank !== null).length >= 9);
  assert.ok(helpers.filter(row => row.rank !== null).length >= 9);
  assert.ok(pets.slice(0, 2).every(row => row.tied && row.badge === null));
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
  assert.equal(landlord.rows.find(row => row.evidence?.id === "rent-loss").evidence.value, 240_000);
  assert.equal(followup.rows.find(row => row.evidence?.id === "default").evidence.optional, true);
  const avo = rankHomeProducts(home, "landlord").find(row => row.product.id === "home-avo");
  assert.equal(avo.rows.find(row => row.label === "受保財物事故租金損失上限").points, null);
  assert.ok(avo.rows.some(row => row.evidence?.id === "租金損失（樓宇自選組合）"));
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
        assert.ok(existsSync(new URL(`../public${row.source}`, import.meta.url)), row.source);
      } else {
        assert.equal(new URL(row.source).protocol, "https:");
        if (row.page !== undefined) assert.ok(Number.isInteger(row.page) && row.page > 0);
      }
    }
  }
});
