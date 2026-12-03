import test from "node:test";
import assert from "node:assert/strict";
import { readPriorities, writePriorities, meetsTravelRequirements } from "../src/lib/travel-priorities.ts";

test("keeps multiple interests, strips unknown or unselected must-haves from shared URLs", () => {
  const p = readPriorities(new URLSearchParams("focus=medical,delay,delay,foo&must=delay,ski,foo"));
  assert.deepEqual(p, { selected: ["medical", "delay"], required: ["delay"] });
  assert.deepEqual(readPriorities(writePriorities(new URLSearchParams(), p)), p);
});

test("a required benefit removes only explicit, reviewed whole-benefit exclusions", () => {
  const p = { selected: ["medical", "baggage"], required: ["medical"] };
  const row = { item: "海外醫療", limit: "不承保", quote: "海外醫療：不承保", page: 5, source_url: "https://example.test/terms.pdf", reviewed_at: "2026-09-01" };
  const product = { category: "travel", coverage: [row], key_terms: [], exclusions: [], plan_tiers: ["單一計劃"] };
  assert.equal(meetsTravelRequirements(product, p), false);
  assert.equal(meetsTravelRequirements(product, { ...p, required: [] }), true);
  for (const changes of [
    { coverage: [] }, { exclusions: ["未有人看管的行李"], coverage: [] },
    { plan_tiers: ["基本", "進階"] }, { exclusions: ["海外醫療不保，另購附加保障除外"] }, { coverage: [{ ...row, quote: "不承保某些藥物" }] },
    { coverage: [{ ...row, limit: "基本不承保，進階另計" }] },
    { coverage: [{ ...row, reviewed_at: undefined }] }, { key_terms: ["海外醫療可另加保障"] },
  ]) assert.equal(meetsTravelRequirements({ ...product, ...changes }, p), true);
});
