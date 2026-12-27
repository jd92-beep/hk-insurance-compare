// China Life 202012 p.2: both coupon tables are painted column-first, but
// their headers are interleaved differently. Bind to the complete signed table;
// a matching percentage or the nth occurrence on the page is never sufficient.
const tables = [
  { size: 31, title: 20, rows: 4, terms: [6, 8, 12, 18], cols: [[5,1,8], [6,2,12], [10,3,16], [12,21,22], [18,26,27]] },
  { size: 26, title: 25, rows: 2, terms: [5, 10, 15, 20], cols: [[5,1,6], [10,10,11], [15,15,16], [20,20,21]] },
];
const compact = (s: string) => s.normalize("NFKC").replace(/[\s\u00ad]/gu, "");

export function couponCells(quote: string, selection: readonly unknown[]) {
  const tokens = quote.trim().split(/\s+/u);
  const table = tables.find(t => t.size === tokens.length);
  if (!table || tokens[0] !== "保費供款年期" || tokens[table.title] !== "保證可支取現金（保額之百分比）") return;
  const row = table.terms.findIndex(t => t + "年" === selection[1]);
  if (row < 0 || table.terms.some((t, i) => tokens[table.rows + i] !== t + "年")) return;
  const indices = [table.title, table.rows + row];
  const sums = [0, 0, 0, 0];
  for (const [year, header, first] of table.cols) {
    if (tokens[header] !== "第" + year + "個保單週年日") return;
    for (let i = 0; i < 4; i++) {
      const cell = tokens[first + i];
      if (cell === "-") continue;
      if (!/^[1-9]\d?%$/.test(cell)) return;
      sums[i] += Number.parseInt(cell, 10);
      if (i === row) indices.push(header, first + i);
    }
  }
  if (sums.some(sum => sum !== 100) || indices.length !== selection.length ||
      !indices.every((index, i) => tokens[index] === selection[i])) return;
  return indices.map(index => ({
    offset: compact(tokens.slice(0, index).join("")).length,
    value: compact(tokens[index]),
  }));
}
