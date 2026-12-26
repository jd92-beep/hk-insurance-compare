import assert from "node:assert/strict";
import test from "node:test";
import { highlightRegion } from "../src/lib/pdf-highlight-region.ts";

const page = { left: 503, top: 218, width: 797, height: 1178 };
const line = { left: 598, top: 555, width: 705, height: 19 };

test("AXA note 6 uses the actual PDF advance, not the wider fallback glyphs", () => {
  assert.deepEqual(highlightRegion(line, line, page, 639), { x: 95, y: 337, width: 639, height: 19 });
  const part = { ...line, left: line.left + line.width / 3, width: line.width / 3 };
  assert.deepEqual(highlightRegion(part, line, page, 639), { x: 308, y: 337, width: 213, height: 19 });
});

test("do not stretch rotated selections or draw outside the visible PDF", () => {
  const cut = { ...line, left: 501, top: 216, width: 50 };
  assert.deepEqual(highlightRegion(cut, line, page), { x: 0, y: 0, width: 48, height: 17 });
  assert.equal(highlightRegion({ ...line, left: 1345 }, line, page), undefined);
  assert.equal(highlightRegion({ ...line, height: 0 }, line, page, 639), undefined);
});
