import assert from "node:assert/strict";
import { test } from "node:test";
import { deriveCardSellingPoints } from "../src/lib/product-card-data.ts";

test("a selected emergency medical expenses row is displayed once under medical cover", () => {
  const product = {
    category: "travel",
    coverage: [{ item: "緊急醫療費用", limit: "HK$500,000" }],
    key_terms: [],
  };
  assert.deepEqual(deriveCardSellingPoints(product), [{ label: "醫療保障", text: "HK$500,000" }]);
});

test("separate medical and emergency transport rows retain the same stated amount", () => {
  const product = {
    category: "travel",
    coverage: [
      { item: "緊急醫療費用", limit: "HK$500,000" },
      { item: "緊急醫療運送", limit: "HK$500,000" },
    ],
    key_terms: [],
  };
  assert.deepEqual(deriveCardSellingPoints(product), [
    { label: "醫療保障", text: "HK$500,000" },
    { label: "全球救援", text: "HK$500,000" },
  ]);
});
