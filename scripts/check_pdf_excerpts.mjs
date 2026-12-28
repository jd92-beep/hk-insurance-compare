import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { htmlCoverageKey } from '../src/lib/external-coverage.ts';
import { visiblePdfText } from '../src/lib/pdf-visible-text.ts';
import { mirroredPdfHash } from '../src/lib/pdf-integrity.ts';
import { premiumAnchor } from '../src/lib/vhis-premium-anchors.ts';
import { couponCells } from '../src/lib/pdf-coupon.ts';
import { evidenceEntries, findQuote, findQuoteHighlights, isScanRegion, isTierRow, sourceTarget } from '../src/lib/pdf-evidence.ts';
import { validatePublicPhysicalRows, validateTravelWiseRows } from './check_public_physical.mjs';

const metadataOnly = process.argv[2] === '--metadata-only';
if ((metadataOnly && process.argv.length !== 3) || (process.argv.length > 2 && !metadataOnly && process.argv[2] !== '--ref')) {
  throw new Error('Unknown option; use --metadata-only for explicit public metadata checks or no option for the full private check.');
}

const read = path => readFileSync(new URL(path, import.meta.url));
const catalogue = read('../public/data/insurance-data.json');
const { products } = JSON.parse(catalogue);
const entries = new Map(products.map(product => [product.id, evidenceEntries(product)]));
const physicalPages = new Map();
async function physicalPage(entry) {
  const path = entry.url.split('#')[0];
  const key = path + '#' + entry.page;
  if (physicalPages.has(key)) return physicalPages.get(key);
  const data = new Uint8Array(read('../public/' + path.slice(1)));
  const hash = createHash('sha256').update(data).digest('hex');
  assert.equal(hash, mirroredPdfHash(path), 'physical-row PDF hash differs from pinned mirror');
  const assets = folder => fileURLToPath(new URL('../public/pdfjs/' + folder + '/', import.meta.url));
  const task = getDocument({ data, cMapUrl: assets('cmaps'), cMapPacked: true,
    standardFontDataUrl: assets('standard_fonts'), wasmUrl: assets('wasm'), verbosity: 0 });
  try {
    const pdf = await task.promise, page = await pdf.getPage(entry.page);
    const content = await visiblePdfText(pdf, page, hash);
    const items = content.items.filter(item => typeof item.str === 'string');
    physicalPages.set(key, items);
    return items;
  } finally { await task.destroy(); }
}

if (process.argv[2] === '--ref') {
  const [, , , id, kind, index] = process.argv;
  const entry = entries.get(id)?.find(row => row.kind === kind && row.index === Number(index));
  assert.ok(entry?.reviewKey, '需要有明確 PDF 頁碼、逐字摘錄及鏡像指紋');
  console.log(JSON.stringify(entry, null, 2));
} else {
  const reviews = JSON.parse(read('../public/data/pdf-reviewed-excerpts.json'));
  const audit = JSON.parse(read('../public/data/evidence-audit.json'));
  assert.equal(audit.source_dataset_sha256, createHash('sha256').update(catalogue).digest('hex'),
    '請先用當前 catalogue 重建證據審核表');
  const productsById = new Map(audit.products.map(product => [product.id, product.entries]));
  let total = 0;
  let physicalUnverified = 0;
  for (const [id, refs] of Object.entries(reviews)) {
    for (const [key, review] of Object.entries(refs)) {
      const entry = entries.get(id)?.find(row => row.reviewKey === key);
      assert.ok(entry, `${id} ${key} 嘅文件、摘要或範圍有改動，請重核`);
      assert.ok(review.scope?.trim() && /^\d{4}-\d{2}-\d{2}$/.test(review.checked_at), `${id} 要有核查範圍及日期`);
      assert.equal(sourceTarget(review.source)?.local, false, `${id} 要有 HTTPS 官方來源`);
      if (review.scan_rate_cell !== undefined) {
        assert.equal(entry.kind, 'citation');
        const [age, ...prices] = entry.quote.trim().split(/\s+/);
        assert.ok(/^\d{1,3}$/.test(age) && entry.item.includes('下次生日' + age + '歲'));
        assert.ok(prices.every(s => /^\d+\.\d{2}$/.test(s)));
        const index = review.scan_rate_cell;
        assert.ok(Number.isInteger(index) && index >= 0 && index < prices.length);
        assert.ok(entry.item.includes('HK$' + prices[index] + '／月'));
        assert.equal(review.scan_regions?.length, 2);
        const [label, price] = review.scan_regions;
        assert.ok(label.x + label.width <= price.x &&
          Math.max(label.y, price.y) < Math.min(label.y + label.height, price.y + price.height));
      }
      if (review.premium_age_basis !== undefined) {
        assert.equal(review.premium_age_basis, 'next-birthday');
        assert.equal(review.premium_cells?.cellCount, 1);
        assert.ok(review.premium_age && entry.item.includes('下次生日' + review.premium_age + '歲'));
      }
      if (review.premium_cells !== undefined) {
        const { firstCell, cellCount } = review.premium_cells;
        assert.ok(entry.kind === "citation" && !review.highlight_segments && !review.scan_regions);
        if (cellCount !== 1) assert.equal(review.premium_age, undefined);
        const parts = entry.quote.trim().split(/\s+/u);
        assert.ok(Number.isInteger(firstCell) && firstCell >= 0 && firstCell + cellCount <= parts.length);
        const selected = parts.slice(firstCell, firstCell + cellCount);
        if (id === 'travel-asia-insurance') {
          // p8: days, adult Asia A/B, adult Worldwide A/B, then child A/B.
          // Ages 30 and 60 share the same 18–75 rate, not adjacent columns.
          const sample = products.find(p => p.id === id).premium_sample;
          const tier = firstCell - 1;
          assert.ok(tier === 0 || tier === 1);
          assert.equal(entry.url, '/docs/brochures/travel-asia-insurance-insurer-current-hk.pdf#page=8');
          assert.equal(review.source, sample.source);
          assert.equal(sample.method, 'published-table');
          assert.equal(sample.currency, 'HKD');
          assert.equal(sample.scenario, '一名香港居民由香港出發，單次日本旅遊 7 日（亞洲區域）。');
          assert.deepEqual(review.premium_cells, { firstCell, cellCount: 1 });
          assert.equal(review.premium_age, undefined);
          assert.deepEqual(parts, ['7', '213', '333', '246', '373', '147', '186']);
          const plan = tier === 0 ? '計劃A' : '計劃B';
          const row = sample.rows.find(r => r.plan === plan);
          assert.deepEqual(row.evidence, { age30: key, age60: key });
          assert.equal(row.age30, Number(selected[0]));
          assert.equal(row.age60, Number(selected[0]));
          assert.equal(entry.item, plan + '：亞洲單次7日（18至75歲成人），每人 HK$' + selected[0] + '。');
        } else if (review.premium_cells.rateColumn !== undefined) {
          // Thankful Care prints the notional amount on the left and rates
          // by nearest-birthday band across the row. Never match a price alone.
          assert.equal(id, 'accident-manulife-thankful-care');
          assert.equal(entry.url, '/docs/brochures/manulife-hk-thankful-care-brochure-zh.pdf#page=8');
          const { rateColumn } = review.premium_cells;
          assert.deepEqual(review.premium_cells, { firstCell: 0, cellCount: 2, rateColumn });
          assert.ok([1,2].includes(rateColumn));
          const age = rateColumn === 1 ? 30 : 60;
          const column = 'age' + age;
          const p = products.find(p => p.id === id);
          const bound = p.premium_sample.rows.filter(r => r.evidence?.[column] === key);
          assert.equal(bound.length, 1);
          const row = bound[0];
          const units = Number(parts[0].replaceAll(',', '')) / 100000;
          assert.ok([5,6,7,8,9,10,20,30].includes(units));
          assert.equal(row.plan, '名義額 HK$' + parts[0]);
          assert.deepEqual(parts.slice(1).map(s => Math.round(100 * Number(s.replaceAll(',', '')))), [27760,37760,44760].map(rate => units * rate));
          assert.equal(row[column], Number(parts[rateColumn].replaceAll(',', '')));
          assert.equal(review.source, p.premium_sample.source);
          assert.equal(entry.item, row.plan + '：最近生日' + age + '歲（' + (age === 30 ? '0至50' : '51至60') + '歲），年繳 HK$' + parts[rateColumn] + '。');
        } else if (review.premium_cells.visualRow) {
          // DBS ManuMaster is painted by column. Compare the full printed row,
          // then bind exactly one price to the correct tier and deductible.
          assert.equal(id, 'high-end-manulife-supreme');
          assert.equal(entry.url, '/docs/brochures/manulife-hk-dbs-manumaster-tc-202601.pdf#page=23');
          assert.deepEqual(review.premium_cells, { firstCell, cellCount: 1, visualRow: true });
          assert.equal(review.premium_age_basis, undefined);
          assert.equal(parts.length, 10);
          assert.equal(parts[0], review.premium_age);
          assert.ok(['30','60'].includes(parts[0]));
          assert.ok(firstCell >= 1 && firstCell <= 6); // Do not sell the legacy Standard column.
          const product = products.find(p => p.id === id);
          const column = 'age' + parts[0];
          const bound = product.premium_sample.rows.filter(r => r.evidence?.[column] === key);
          assert.equal(bound.length, 1);
          const row = bound[0];
          assert.equal(row.tier, firstCell <= 3 ? '卓越計劃' : '優越計劃');
          const excess = ['0', '8,000', '22,800'][(firstCell - 1) % 3];
          assert.equal(row.plan, row.tier + ' · 自付額 HK$' + excess);
          assert.equal(row[column], Number(selected[0].replaceAll(',', '')));
          assert.equal(review.source, product.premium_sample.source);
          assert.equal(entry.item, row.plan + '：最近生日' + parts[0] + '歲，年繳 HK$' + selected[0] + '（未計徵費）。');
        } else if (review.premium_cells.billingPair) {
          assert.equal(id, 'accident-aia');
          assert.equal(entry.url, '/docs/brochures/aia-xtraprotect-hk-tc-202604.pdf#page=5');
          assert.deepEqual(review.premium_cells, { firstCell, cellCount: 2, billingPair: true });
          assert.ok(firstCell === 0 || firstCell === 1);
          assert.deepEqual(parts, ['年繳', '月繳', '計劃', '1', '2,128', '188']);
          const sample = products.find(p => p.id === id).premium_sample;
          assert.equal(review.source, sample.source);
          assert.equal(sample.method, 'published-table');
          assert.equal(sample.currency, 'HKD');
          const rows = sample.rows.filter(row => row.evidence?.noAge === key);
          assert.equal(rows.length, 1);
          const row = rows[0];
          assert.equal(row.plan, '計劃1 · ' + parts[firstCell]);
          assert.equal(row.tier, '計劃1（只可以基本計劃投保）');
          assert.equal(row.noAge, Number(parts[firstCell + 4].replaceAll(',', '')));
          assert.ok(entry.item.startsWith(row.plan + '：HK$' + parts[firstCell + 4] + '，'));
        } else if (review.premium_cells.termIllustration) {
          assert.equal(id, 'life-china-life-overseas');
          assert.equal(products.find(p => p.id === id).record_status, 'archived');
          assert.deepEqual(review.premium_cells, { firstCell, cellCount: 2, termIllustration: true });
          const books = {
            '/docs/brochures/life-china-life-overseas-en-hk.pdf#page=3': [[6,8,12,18], ['93,200','74,600','51,300','35,900']],
            '/docs/brochures/chinalife-superior-wealth-plus-c234-c237-en.pdf#page=3': [[5,10,15,20], ['117,050','62,000','42,200','32,500']],
          };
          const [terms, annual] = books[entry.url];
          assert.ok(firstCell < 4);
          assert.equal(entry.quote, [...terms.map(y => y + ' years'), ...annual].join(' '));
          assert.ok(entry.item.includes(terms[firstCell] + '年供款：2020年12月舊例，40歲非吸煙女性、保額HK$500,000，年繳HK$' + annual[firstCell] + '，不含徵費。'));
        } else if (review.premium_cells.secondPair !== undefined) {
          // Bind both disjoint age/rate pairs back to the reviewed certificate,
          // including the payment frequency, not merely two amounts on the page.
          const cert = /[SF]\d{5}-\d\d-\d{3}-\d\d/.exec(entry.document)?.[0];
          assert.ok(cert && entry.item.includes(cert.slice(0, 6)));
          const proofs = JSON.parse(read('../src/lib/generated/vhis-anchors/' + cert.slice(0, 6) + '.json'));
          const row = proofs[cert];
          const age = Number(parts[firstCell].replace(/\*$/, ''));
          const monthly = entry.item.includes(age + '歲月繳');
          assert.ok(monthly || entry.item.includes(age + '歲年繳'));
          const base = premiumAnchor(proofs, cert, row.officialUrl, age, undefined, false, monthly);
          const marker = base?.riderAnchor && entry.item.includes('附加契約') ? base.riderAnchor : base;
          assert.ok((marker?.bySex || marker?.format === 'paired-forms') && marker.rates.length === 2);
          if (base.riderAnchor) assert.ok(entry.item.includes(marker.policyForm === 'rider' ? '附加契約' : '基本計劃'));
          assert.equal(entry.url, marker.localUrl + '#page=' + marker.page);
          assert.equal(entry.quote, marker.quote);
          assert.deepEqual(review.premium_cells, marker.selection);
          const labels = marker.bySex ? ['男 ', '／女 '] : ['基本計劃 ', '／附加契約 '];
          assert.ok(entry.item.includes(labels[0] + marker.rates[0] + labels[1] + marker.rates[1]));
        } else if (id === 'medical-sun-life' || id === 'high-end-sun-life-prestige') {
          // The 30-/60-year examples share a physical row with other ages.
          const cert = /F0006[36]-0[1-4]-000-01/.exec(entry.document)?.[0];
          const age = Number(/(30|60)歲（已屆年齡）年繳標準保費/.exec(entry.item)?.[1]);
          if (id === 'high-end-sun-life-prestige') assert.ok(cert?.startsWith('F00063-'));
          assert.ok(cert && age && entry.item.includes('：' + cert + '，'));
          const proofs = JSON.parse(read('../src/lib/generated/vhis-anchors/' + cert.slice(0, 6) + '.json'));
          const marker = premiumAnchor(proofs, cert, review.source, age);
          assert.ok(marker && marker.format === 'attained-sun-triples' && marker.ageLabel === String(age));
          const deductible = ['0', '20,000', '50,000', '80,000'][Number(cert.slice(7, 9)) - 1];
          assert.ok(entry.item.includes('，' + deductible + '港元自付費，'));
          assert.ok(entry.item.endsWith('不分性別 ' + marker.rates[0] + '。'));
          assert.equal(entry.url, marker.localUrl + '#page=' + marker.page);
          assert.equal(entry.quote, marker.quote);
          assert.deepEqual(review.premium_cells, marker.selection);
        } else if (id === 'medical-prudential') {
          // The VIP tariff prints two or three different age/price pairs per line.
          // Match the specific currency and certificate, not a neighbouring amount.
          const cert = /F00050-\d{2}-000-\d{2}/.exec(entry.document)?.[0];
          const ages = /實歲(30|60)（下次生日(\d+)歲）年繳標準保費/.exec(entry.item);
          assert.ok(cert && ages && entry.item.includes('：' + cert + '，'));
          const proofs = JSON.parse(read('../src/lib/generated/vhis-anchors/F00050.json'));
          const marker = premiumAnchor(proofs, cert, review.source, Number(ages[1]));
          assert.ok(marker && marker.ageLabel === ages[2] && !marker.renewalOnly);
          assert.equal(entry.url, marker.localUrl + '#page=' + marker.page);
          assert.equal(entry.quote, marker.quote);
          assert.deepEqual(review.premium_cells, marker.selection);
          assert.deepEqual(selected, [marker.rates[0].slice(3), ages[2]]);
          assert.ok(entry.item.endsWith(' ' + marker.rates[0] + '。'));
        } else if (id === 'medical-liberty-international' || id === 'medical-yf-life') {
          // The left and right pairs are two different ages, not two prices.
          const cert = (id === 'medical-yf-life' ? /F00065-0[1-4]-000-02/ : /(?:S00017|F0004[678])-01-00[01]-02/).exec(entry.document)?.[0];
          const match = /(30|60)歲年繳標準保費/.exec(entry.item);
          assert.ok(cert && match && entry.item.includes('：' + cert + '，'));
          const proofs = JSON.parse(read('../src/lib/generated/vhis-anchors/' + cert.slice(0, 6) + '.json'));
          const marker = premiumAnchor(proofs, cert, review.source, Number(match[1]));
          assert.ok(marker && marker.format === 'two-ages-one-rate' && marker.ageLabel === match[1] && !marker.renewalOnly);
          assert.equal(entry.url, marker.localUrl + '#page=' + marker.page);
          assert.equal(entry.quote, marker.quote);
          assert.deepEqual(review.premium_cells, marker.selection);
          assert.ok(entry.item.endsWith(marker.rates[0].replace(/\.00$/, '') + '。'));
        } else if (id === 'medical-hsbc-life') {
          // Unisex tariff. Each line contains both halves of the age
          // range twice, first for annual premiums and then for monthly premiums.
          const cert = /F00049-\d{2}-000-\d{2}/.exec(entry.document)?.[0];
          const match = /(30|60)歲(年繳|月繳)標準保費/.exec(entry.item);
          assert.ok(cert && match && entry.item.includes('：' + cert + '，'));
          const proofs = JSON.parse(read('../src/lib/generated/vhis-anchors/F00049.json'));
          const marker = premiumAnchor(proofs, cert, review.source, Number(match[1]), undefined, false, match[2] === '月繳');
          assert.ok(marker && marker.ageLabel === match[1] && !marker.renewalOnly);
          assert.equal(entry.url, marker.localUrl + '#page=' + marker.page);
          assert.equal(entry.quote, marker.quote);
          assert.deepEqual(review.premium_cells, marker.selection);
          assert.ok(entry.item.endsWith(marker.rates[0].replace(/\.00$/, '') + '。'));
        } else if (id === 'medical-fwd') {
          // The printed age is the next birthday. The second half of the line
          // contains another age, with a different column order on sex-rated plans.
          const cert = /[SF]\d{5}-\d\d-\d{3}-\d\d/.exec(entry.document)?.[0];
          const match = /實際年齡(30|60)歲(年繳|月繳)標準保費（下次生日(\d+)歲），/.exec(entry.item);
          assert.ok(cert && match && entry.item.includes("：" + cert + "，"));
          const age = Number(match[1]);
          assert.equal(Number(match[3]), age + 1);
          const proofs = JSON.parse(read('../src/lib/generated/vhis-anchors/' + cert.slice(0, 6) + '.json'));
          const marker = premiumAnchor(proofs, cert, review.source, age, undefined, false, match[2] === '月繳');
          assert.ok(marker && marker.ageLabel === match[3] && !marker.renewalOnly);
          assert.equal(entry.url, marker.localUrl + '#page=' + marker.page);
          assert.equal(entry.quote, marker.quote);
          assert.deepEqual(review.premium_cells, marker.selection);
          const [male, female] = marker.rates.map(price => price.replace(/\.00$/, ''));
          assert.ok(entry.item.endsWith((marker.bySex ? '男 ' + male + '／女 ' + female : '男女同價 ' + male) + '。'));
        } else if (id === 'medical-manulife' && cellCount === 2) {
          // Supreme / Supreme Lite: each price precedes its age, with up to
          // three pairs per row. The rider has separate HKD and USD schedules.
          const cert = /F000(?:41|71)-\d{2}-000-\d{2}/.exec(entry.document)?.[0];
          const match = /最接近生日年齡(30|60)歲(附加保障)?年繳標準保費 /.exec(entry.item);
          assert.ok(cert && match && entry.item.includes('：' + cert + '，'));
          const proofs = JSON.parse(read('../src/lib/generated/vhis-anchors/' + cert.slice(0, 6) + '.json'));
          const marker = premiumAnchor(proofs, cert, review.source, Number(match[1]));
          assert.ok(marker && marker.format === 'nearest-triples-age-last' && !marker.renewalOnly);
          assert.equal(marker.ageLabel, match[1]);
          assert.equal(marker.policyForm, match[2] ? 'rider' : 'basic');
          assert.equal(entry.url, marker.localUrl + '#page=' + marker.page);
          assert.equal(entry.quote, marker.quote);
          assert.deepEqual(review.premium_cells, marker.selection);
          const rate = marker.rates[0].replace(/\.00$/, '');
          assert.ok(entry.item.endsWith(' ' + rate + '。'));
          assert.equal(rate.startsWith('US$'), entry.item.includes('美元自付費'));
        } else if (id === 'medical-chow-tai-fook-life' && cellCount === 2) {
          const cert = /F00077-\d{2}-000-\d{2}/.exec(entry.document)?.[0];
          const proofs = JSON.parse(read('../src/lib/generated/vhis-anchors/F00077.json'));
          const age = Number(parts[firstCell + 1]);
          assert.ok(cert && entry.item.includes(cert) && entry.item.includes(age + '歲年繳'));
          const marker = premiumAnchor(proofs, cert, proofs[cert].officialUrl, age);
          assert.equal(marker.format, 'annual-triples-age-last');
          assert.equal(entry.url, marker.localUrl + '#page=' + marker.page);
          assert.equal(entry.quote, marker.quote);
          assert.deepEqual(marker.selection, review.premium_cells);
          assert.ok(entry.item.includes(marker.rates[0]));
        } else if (id === 'domestic-helper-zurich') {
          // ZDH-003-05-2022C: same HK$300, two different riders and terms.
          assert.equal(entry.url, '/docs/brochures/zurich-hk-helpersafe-zdh-003-05-2022c.pdf#page=3');
          assert.deepEqual(review.premium_cells, { firstCell, cellCount: 1 });
          const sample = products.find(p => p.id === id).premium_sample;
          assert.equal(review.source, sample.source);
          const rows = sample.rows.filter(r => r.evidence?.noAge === key);
          assert.equal(rows.length, 1);
          const [row] = rows;
          const tariff = new Map([
            ['「傭易保」家傭保障計劃 946 1,798', ['「傭易保」家傭保障計劃', '主計劃']],
            ['附加保障(標準計劃) 150 300', ['「傭易保」家傭保障計劃', '標準附加保費']],
            ['附加保障(特級計劃) 300 600', ['「傭易保」家傭保障計劃', '特級附加保費']],
            ['僱員補償保險計劃 350 不適用', ['僱員補償保險計劃', '主計劃']],
          ]).get(entry.quote);
          assert.ok(tariff);
          assert.ok(firstCell === 1 || (firstCell === 2 && parts[2] !== '不適用'));
          assert.equal(row.tier, tariff[0]);
          assert.equal(row.plan, tariff.join(' · ') + ' · ' + firstCell + '年');
          assert.equal(row.noAge, Number(parts[firstCell].replaceAll(',', '')));
          assert.equal(entry.item, row.plan + '：HK$' + parts[firstCell] + '，小冊子列明已含徵費。');
        } else if (id === 'domestic-helper-qbe') {
          // The 2-year rider and the 1-year limited policy both cost $450.
          // Verify the tier, tariff row AND column, not just the amount.
          assert.equal(entry.url, '/docs/brochures/qbe-domestic-helper-protector-plan-v2.pdf#page=4');
          assert.ok(firstCell === 1 || firstCell === 2);
          assert.deepEqual(review.premium_cells, { firstCell, cellCount: 1 });
          const p = products.find(p => p.id === id);
          assert.equal(review.source, p.premium_sample.source);
          const rows = p.premium_sample.rows.filter(r => r.evidence?.noAge === key);
          assert.equal(rows.length, 1);
          const [row] = rows;
          const rider = row.plan.includes('附加保費');
          const full = row.tier === '全項計劃';
          assert.ok(full || (!rider && row.tier === '僱主責任及個人意外計劃'));
          const expected = rider ? 'OptionalCover—Cancerand 250 450 HeartDiseaseExtension*'
            : full ? 'AllSections 750 1,350' : 'Section1&5only 450 810';
          assert.equal(entry.quote, expected);
          assert.equal(row.plan, row.tier + ' · ' + (rider ? '癌症及心臟病附加保費' : '主計劃') + ' · ' + firstCell + '年');
          assert.equal(row.noAge, Number(parts[firstCell].replaceAll(',', '')));
          assert.ok(entry.item.startsWith(row.plan + '：HK$' + parts[firstCell] + '，'));
        } else if (id === 'accident-dah-sing' && cellCount === 1) {
          // A and B are separate columns, each spanning both age bands.
          // The DIY column says individually calculated, never a third price.
          const sample = products.find(p => p.id === id).premium_sample;
          const rows = sample.rows.filter(r => r.evidence?.age30 === key || r.evidence?.age60 === key);
          assert.equal(rows.length, 1);
          const [row] = rows;
          assert.equal(entry.url, '/docs/brochures/accident-dah-sing-bank-zh-hk.pdf#page=4');
          assert.equal(sample.source, review.source);
          assert.equal(review.premium_age, undefined);
          assert.deepEqual(parts, ['900', '1,700']);
          assert.equal(firstCell, ['計劃A', '計劃B'].indexOf(row.plan));
          assert.deepEqual(row.evidence, {age30: key, age60: key});
          assert.equal(Number(selected[0].replaceAll(',', '')), row.age30);
          assert.equal(row.age30, row.age60);
          assert.equal(entry.item, row.plan + '：每人每年 HK$' + selected[0] + '，30及60歲同一費率組。');
        } else if (id === 'home-dah-sing' && cellCount === 1) {
          // HomeSure: building age up to 40, GFA up to 500 or saleable up to
          // 400. The three amounts are across A/B/C, not policyholder ages.
          const sample = products.find(p => p.id === id).premium_sample;
          const rows = sample.rows.filter(r => r.evidence?.noAge === key);
          assert.equal(rows.length, 1);
          const [row] = rows;
          assert.equal(entry.url, '/docs/brochures/dahsing-wmd_gi_homesure.pdf#page=5');
          assert.equal(review.premium_age, undefined);
          assert.equal(sample.source, review.source);
          assert.deepEqual(parts, ['530', '680', '1,080']);
          assert.equal(firstCell, ['計劃A', '計劃B', '計劃C'].indexOf(row.plan));
          assert.equal(Number(selected[0].replaceAll(',', '')), row.noAge);
          assert.equal(entry.item, row.plan + '：樓齡不超過40年、建築面積不超過500或實用不超過400平方呎基本年費 HK$' + selected[0] + '。');
        } else if (id === 'home-chubb' && cellCount === 1) {
          // MyHomeGuard lists high-rise and low-rise prices on separate rows,
          // then A, B and C across. There is no age or fixed DIY premium.
          const p = products.find(p => p.id === id);
          const sample = p.premium_sample;
          const rows = sample.rows.filter(r => r.evidence?.noAge === key);
          assert.equal(rows.length, 1);
          const [row] = rows;
          const band = row.plan.split(' · ')[1];
          const rates = { '高樓': ['718', '1,058', '1,738'], '矮房': ['1,139', '1,764', '3,160'] };
          assert.equal(entry.url, '/docs/brochures/chubb-mhg-brochure-2022-revamp.pdf#page=4');
          assert.equal(review.premium_age, undefined);
          assert.equal(sample.source, review.source);
          assert.deepEqual(parts, rates[band]);
          assert.equal(firstCell, ['計劃A', '計劃B', '計劃C'].indexOf(row.tier));
          assert.equal(row.plan, row.tier + ' · ' + band);
          assert.equal(Number(selected[0].replaceAll(',', '')), row.noAge);
          assert.ok(entry.item.startsWith(row.plan + '全年基本保費 HK$' + selected[0] + '，'));
        } else if (cellCount === 1 && id === 'home-liberty') {
          // The first two rows contain three annual premiums; the rest
          // have no Plan 1 amount. The optional helper plans are separate.
          const p = products.find(p => p.id === id);
          const rows = p.premium_sample.rows.filter(r => r.evidence?.noAge === key);
          assert.equal(rows.length, 1);
          const [row] = rows;
          const [plan, band] = row.plan.split(' · ');
          const tier = p.plan_tiers.indexOf(row.tier);
          const bands = ['≤500呎', '501–700呎', '701–1,000呎', '1,001–1,500呎', '1,501–2,000呎', '2,001–2,500呎'];
          const size = bands.indexOf(band);
          const offset = Number(size >= 2);
          assert.equal(entry.url, '/docs/brochures/liberty-hk-home-protector-plus-brochure.pdf#page=5');
          assert.equal(review.source, p.premium_sample.source);
          assert.equal(review.premium_age, undefined);
          assert.equal(plan, row.tier);
          assert.ok(size >= 0 && tier >= offset && tier < 3);
          assert.equal(parts.length, 3 - offset);
          assert.equal(parts[0], ['500', '600', '1,060', '1,485', '1,800', '2,180'][size]);
          assert.equal(firstCell, tier - offset);
          assert.equal(row.noAge, Number(selected[0].replaceAll(',', '')));
          assert.equal(entry.item, row.plan + '：年繳HK$' + selected[0] + '，已含徵費，家傭另計。');
        } else if (cellCount === 1 && id === 'domestic-helper-msig') {
          // H1040 p.5 has two terms per tier. Optional covers start at
          // Standard; 1 and 2 repeat the same prices under Enhanced.
          const p = products.find(p => p.id === id);
          const rows = p.premium_sample.rows.filter(r => r.evidence?.noAge === key);
          assert.equal(rows.length, 1);
          const [row] = rows;
          const [plan, option, term] = row.plan.split(' · ');
          const tier = ['基本計劃', '標準計劃', '優進計劃'].indexOf(plan);
          const duration = ['1年', '2年'].indexOf(term);
          const band = ['主計劃', '自選1加費', '自選2加費', '自選3加費'].indexOf(option);
          const prices = [
            ['380', '688', '568', '1,028', '750', '1,350'],
            ['120', '200', '120', '200'],
            ['250', '450', '250', '450'],
            ['280', '500', '380', '660'],
          ];
          assert.equal(entry.url, '/docs/brochures/msig-ihelper_insurance_brochure_sept_2026.pdf#page=5');
          assert.equal(review.source, p.premium_sample.source);
          assert.equal(review.premium_age, undefined);
          assert.equal(plan, row.tier);
          assert.ok(band >= 0 && duration >= 0 && tier >= Number(band > 0));
          assert.deepEqual(parts, prices[band]);
          assert.equal(firstCell, 2 * (tier - Number(band > 0)) + duration);
          assert.equal(row.noAge, Number(selected[0].replaceAll(',', '')));
          assert.equal(entry.item, row.plan + '：HK$' + selected[0] + '，未計優惠及保監局徵費。');
        } else if (cellCount === 1 && id === 'home-qbe') {
          // Each gross-area price is shared by the two occupancies, not
          // by the similarly priced saleable-area calculator observations.
          const p = products.find(product => product.id === id);
          const rows = p.premium_sample.rows.filter(r => r.evidence?.noAge === key);
          const matrix = [
            ['0-500', '641', '754', '1,265'],
            ['501-700', '885', '1,041', '1,697'],
            ['701-1000', '1,125', '1,323', '2,180'],
            ['1001-1500', '1,447', '1,702', '2,709'],
            ['1501-2000', '1,755', '2,065', '3,387'],
            ['2001-2500', '2,049', '2,410', '3,956'],
            ['2501-3000', '2,224', '2,617', '4,163'],
          ];
          const band = matrix.find(([label]) => entry.item.startsWith('建築' + label + '呎 · '));
          assert.ok(band);
          assert.equal(entry.url, '/docs/brochures/qbe-hk-home-plus-brochure-202609.pdf#page=9');
          assert.equal(review.source, p.premium_sample.source);
          assert.equal(review.premium_age, undefined);
          assert.deepEqual(parts, band.slice(1));
          const level = ['基本', '尊貴', '卓越'][firstCell];
          assert.deepEqual(rows.map(row => row.tier), ['住客' + level, '出租業主' + level]);
          assert.equal(entry.item, '建築' + band[0] + '呎 · ' + level + '：年費 HK$' + selected[0] + '，住客與出租業主報價相同。');
          for (const row of rows) {
            assert.equal(row.plan, '建築' + band[0] + '呎 · ' + row.tier);
            assert.equal(row.noAge, Number(selected[0].replaceAll(',', '')));
          }
        } else if (cellCount === 1 && id === 'home-msig') {
          // H1048 p.8: a pair of annual prices per gross/saleable area.
          // 1,740 occurs twice; bind both the area row and the plan column.
          const p = products.find(p => p.id === id);
          const rows = p.premium_sample.rows.filter(r => r.evidence?.noAge === key);
          assert.equal(rows.length, 1);
          const [row] = rows;
          const table = [
            ['500以下', '400以下', '1,340', '1,100'],
            ['501–700', '401–560', '1,740', '1,400'],
            ['701–1,000', '561–800', '2,170', '1,740'],
            ['1,001–1,500', '801–1,200', '2,780', '2,210'],
            ['1,501–2,000', '1,201–1,600', '3,250', '2,580'],
          ];
          const band = table.find(([gross, saleable]) =>
            row.plan === row.tier + ' · 建築' + gross + '／實用' + saleable + '呎');
          assert.ok(band);
          assert.deepEqual(parts, band.slice(2));
          assert.equal(entry.url, '/docs/brochures/msig-ihome_insurance_brochure_jul_2026.pdf#page=8');
          assert.equal(review.source, p.premium_sample.source);
          assert.equal(review.premium_age, undefined);
          assert.equal(firstCell, ['計劃A','計劃B'].indexOf(row.tier));
          assert.equal(row.noAge, Number(selected[0].replaceAll(',', '')));
          assert.equal(entry.item, row.plan + '：每年 HK$' + selected[0] + '，未計折扣、徵費及自選保障。');
        } else if (cellCount === 1 && id === 'home-hsbc') {
          // ResidenceSurance p.4 has monthly/annual pairs. Above 750 ft²
          // the dash in plan 1 is not a pair; the first price is plan 2.
          const p = products.find(p => p.id === id);
          const rows = p.premium_sample.rows.filter(r => r.evidence?.noAge === key);
          assert.equal(rows.length, 1);
          const [row] = rows;
          const tier = p.plan_tiers.indexOf(row.tier);
          const [name, size, period] = row.plan.split(' · ');
          const bands = ['≤375', '376–525', '526–750', '751–1,125', '1,126–1,500', '1,501–1,875', '1,876–2,250', '2,251–3,750'];
          const band = bands.findIndex(b => size === b + '呎');
          assert.equal(entry.url, '/docs/brochures/hsbc-residencesurance-factsheet-tc.pdf#page=4');
          assert.equal(review.source, p.premium_sample.source);
          assert.equal(review.premium_age, undefined);
          assert.equal(name, row.tier);
          assert.ok(band >= 0 && ['年繳', '月繳'].includes(period));
          const offset = Number(band >= 3);
          assert.ok(tier >= offset && tier < 6);
          assert.equal(parts.length, 2 * (6 - offset));
          assert.equal(parts[0], ['60','86','130','182','232','332','507','734'][band]);
          assert.equal(firstCell, 2 * (tier - offset) + Number(period === '年繳'));
          assert.equal(row.noAge, Number(selected[0].replaceAll(',', '')));
          assert.ok(entry.item.startsWith(row.plan + '：表列HK$' + selected[0] + '，'));
        } else if (cellCount === 1 && id === 'travel-zurich') {
          // TSP-001: Essential has a separate 10-day grid. On the other
          // grids Deluxe is on the left, Comprehensive on the right.
          const p = products.find(product => product.id === id);
          const rows = p.premium_sample.rows.filter(r => r.evidence?.noAge === key);
          assert.equal(rows.length, 1);
          const [row] = rows;
          const tier = p.plan_tiers.indexOf(row.tier);
          assert.ok(tier >= 0 && tier < 3 && firstCell > 0);
          assert.deepEqual(review.premium_cells, { firstCell, cellCount: 1 });
          assert.equal(review.source, p.premium_sample.source);
          assert.equal(review.premium_age, undefined);
          assert.equal(row.noAge, Number(selected[0].replaceAll(',', '')));
          assert.ok(entry.item.startsWith(row.plan + '：HK$' + selected[0] + '，'));
          assert.ok(parts.slice(1).every(s => /^\d{1,3}(?:,\d{3})*$/.test(s)));
          const band = parts[0], annual = parts.length === 3;
          assert.equal(entry.url, '/docs/brochures/zurich-hk-get-z-go-plus-tsp-001-08-2026c-01.pdf#page=' + (annual ? 6 : 5));
          let period, group;
          if (annual) {
            assert.notEqual(tier, 0);
            assert.equal(firstCell, 3 - tier);
            assert.ok(['成人6/兒童7','額外隨行兒童8/自選保障19'].includes(band));
            period = '全年';
            group = band.startsWith('成人') ? '成人' : '兒童加費';
          } else if (parts.length === 4 && !/^\d+$/.test(band)) {
            assert.match(band, /^(?:1-5|6-10|11-15|16-20|21-25|26-30|以後每五日)$/);
            if (tier === 0) assert.ok(['1-5','6-10'].includes(band));
            if (firstCell === 2) assert.equal(tier, 2);
            period = band === '以後每五日' ? '額外每5日' : '單次' + band.replace('-', '–') + '日';
            group = ['運動及單車加費','郵輪加費','寵物加費'][firstCell - 1];
          } else {
            assert.equal(parts.length, tier === 0 ? 4 : 7);
            assert.match(band, tier === 0 ? /^(?:[1-9]|10)$/ : /^(?:[1-9]|1[0-5]|16-20|21-25|26-30|以後每日)$/);
            period = band === '以後每日' ? '額外每日' : '單次' + band.replace('-', '–') + '日';
            group = ['成人','兒童加費','長者'][firstCell - (tier === 1 ? 4 : 1)];
          }
          assert.ok(group);
          assert.equal(row.plan, row.tier.split('（')[0] + ' · ' + period + group);
          assert.equal(!!row.tariffOnly, group !== '成人' || !['單次7日','全年'].includes(period));
        } else if (cellCount === 1 && id === 'travel-prudential') {
          // This insurer paints each 32-day column and its weekly supplement
          // first. Check the whole column before taking a single cell.
          const p = products.find(p => p.id === id);
          const rows = p.premium_sample.rows.filter(r => r.evidence?.noAge === key);
          assert.equal(rows.length, 1);
          const [row] = rows;
          const area = p.plan_tiers.indexOf(row.tier);
          assert.ok(area >= 0 && area < 3);
          assert.equal(entry.url, '/docs/brochures/prudential-hk-travel-tariff-0625.pdf#page=' + Math.min(2, area + 1));
          assert.deepEqual(review.premium_cells, { firstCell, cellCount: 1 });
          assert.equal(review.source, p.premium_sample.source);
          assert.equal(review.premium_age, undefined);
          assert.equal(row.noAge, Number(selected[0].replaceAll(',', '')));
          assert.ok(entry.item.startsWith(row.plan + '：HK$' + selected[0] + '，'));
          if (area === 2) {
            assert.deepEqual(parts, ['2,130','4,260']);
            assert.equal(row.plan, row.tier + ' · 全年' + ['個人','家庭'][firstCell]);
            assert.equal(!!row.tariffOnly, firstCell !== 0);
          } else {
            assert.equal(parts.length, 33);
            const col = (area === 0 ? ['92','184','138','230'] : ['138','276','207','345']).indexOf(parts[0]);
            assert.ok(col >= 0);
            assert.equal(parts[32], (area === 0 ? ['84','168','126','210'] : ['198','396','297','495'])[col]);
            const days = firstCell === 32 ? '額外每週' : '單次' + (firstCell + 1) + '日';
            assert.equal(row.plan, row.tier + ' · ' + days + ['個人','投保人及配偶','投保人及子女','家庭'][col]);
            assert.equal(!!row.tariffOnly, firstCell !== 6 || col !== 0);
          }
        } else if (cellCount === 1 && id === 'travel-hsbc') {
          // The annual and single-trip tables re-use "Worldwide", but not
          // the price column or the premium. Anchor the complete row first.
          const p = products.find(p => p.id === id);
          const rows = p.premium_sample.rows.filter(r => r.evidence?.noAge === key);
          assert.equal(rows.length, 1);
          const [row] = rows;
          const single = row.tier.endsWith('單次');
          const labels = single ? ['亞洲基本單次', '亞洲標準單次', '環球基本單次', '環球標準單次']
            : ['大灣區多程', '環球基本多程', '環球標準多程'];
          assert.ok(labels.includes(row.tier));
          assert.equal(firstCell, Number(single) + labels.indexOf(row.tier));
          assert.deepEqual(parts, single ? ['7','247','338','391','534'] : ['1,400','2,382','3,065']);
          assert.equal(row.plan, row.tier + (single ? ' · 7日' : ' · 全年'));
          assert.equal(entry.url, '/docs/brochures/hsbc-travelsurance-details-tc.pdf#page=9');
          assert.equal(review.source, p.premium_sample.source);
          assert.equal(review.premium_age, undefined);
          assert.equal(row.noAge, Number(selected[0].replaceAll(',', '')));
          assert.ok(entry.item.startsWith(row.plan + '：HK$' + selected[0] + '，'));
        } else if (cellCount === 1 && id === 'travel-hang-seng') {
          // Col 0 is trip length; the last pair repeats the individual price
          // for a friend or relative. Pin the first pair, not the repeat.
          const p = products.find(p => p.id === id);
          const rows = p.premium_sample.rows.filter(r => r.evidence?.noAge === key);
          assert.equal(rows.length, 1);
          const [row] = rows;
          const [tier, zone, kind] = row.plan.split(' · ');
          const bands = {
            '內地及澳門3日': [1,0,["3","72","54","115","86","95","71","186","140","72","54"]],
            '亞洲3日': [1,1,["3","154","116","237","178","200","150","377","283","154","116"]],
            '亞洲7日': [1,1,["7","254","191","447","335","375","281","713","535","254","191"]],
            '全球（不含美加）7日': [2,1,["7","405","304","711","533","579","434","1,157","868","405","304"]],
            '全球（含美加）7日': [3,1,["7","519","389","924","693","751","563","1,486","1,115","519","389"]],
          };
          const [page, level, values] = bands[zone];
          assert.equal(row.tier, p.plan_tiers[level]);
          assert.equal(tier, row.tier);
          assert.equal(firstCell, ['日數', '原價', '75折表列'].indexOf(kind));
          assert.ok(firstCell === 1 || firstCell === 2);
          assert.equal(entry.url, '/docs/brochures/hang-seng-travelsure-premium-tc.pdf#page=' + page);
          assert.equal(review.source, p.premium_sample.source);
          assert.equal(review.premium_age, undefined);
          assert.deepEqual(parts, values);
          assert.equal(row.noAge, Number(selected[0]));
          assert.ok(entry.item.startsWith(row.plan + '：HK$' + selected[0] + '，'));
        } else if (cellCount === 1 && id === 'accident-sun-life') {
          const p = products.find(p => p.id === id);
          const rows = p.premium_sample.rows.filter(r => r.evidence?.age30 === key && r.evidence.age60 === key);
          assert.equal(rows.length, 1);
          const [row] = rows;
          assert.equal(entry.url, '/docs/brochures/sunlife-hk-stand-by-you-brochure-tc.pdf#page=11');
          assert.equal(review.source, p.premium_sample.source);
          assert.deepEqual(parts, ['1,988', '3,588', '6,788', '9,488']);
          assert.deepEqual(review.premium_cells, { firstCell: p.plan_tiers.indexOf(row.tier), cellCount: 1 });
          assert.equal(review.premium_age, undefined);
          assert.equal(row.plan, row.tier);
          assert.equal(row.age30, row.age60);
          assert.equal(Number(selected[0].replaceAll(',', '')), row.age30);
          assert.ok(entry.item.startsWith(row.plan + '：18至70歲表列 HK$' + selected[0] + '，'));
        } else if (cellCount === 1 && id === 'accident-generali') {
          const p = products.find(p => p.id === id);
          const rows = p.premium_sample.rows.filter(r => r.evidence?.noAge === key);
          assert.equal(rows.length, 1);
          const [row] = rows;
          const tier = p.plan_tiers.indexOf(row.tier);
          assert.ok(tier >= 0 && tier < 3);
          assert.equal(entry.url, '/docs/brochures/generali-hk-bravo-ipa-benefits-and-premium.pdf#page=6');
          assert.equal(review.source, p.premium_sample.source);
          assert.deepEqual(review.premium_cells, { firstCell: tier + 1, cellCount: 1 });
          assert.equal(review.premium_age, undefined);
          const labels = ['Class1','Class2','Class3','Child'];
          const band = labels.indexOf(parts[0]);
          assert.ok(band >= 0);
          const rates = [
            ['765','1,133','1,585'], ['1,090','1,605','2,235'],
            ['1,675','2,475','3,450'], ['765','1,133','1,585']
          ];
          assert.deepEqual(parts.slice(1), rates[band]);
          assert.equal(row.plan, row.tier + ' · ' + (band < 3 ? '成人職業類別' + (band + 1) : '子女表列年費'));
          assert.equal(Number(selected[0].replaceAll(',', '')), row.noAge);
          assert.ok(entry.item.startsWith(row.plan + '：HK$' + selected[0] + '，'));
        } else if (cellCount === 1 && id === 'travel-generali') {
          // The brochure prints Premier first. Seven-day rows include a day;
          // annual rows have N/A in the middle of each group of three.
          const p = products.find(p => p.id === id);
          const rows = p.premium_sample.rows.filter(r => r.evidence?.noAge === key);
          assert.equal(rows.length, 1);
          const [row] = rows;
          const tier = p.plan_tiers.indexOf(row.tier);
          const annual = row.plan.endsWith(" · 全年個人");
          assert.equal(row.plan, row.tier + (annual ? " · 全年個人" : " · 單次7日個人"));
          assert.deepEqual(p.plan_tiers, ['標準計劃', '優越計劃', '尊貴計劃']);
          assert.ok(tier >= 0 && tier < 3);
          assert.equal(entry.url, '/docs/brochures/generali-hk-bravo-travel-brochure-en-aug24.pdf#page=1');
          assert.equal(review.source, p.premium_sample.source);
          assert.equal(review.premium_age, undefined);
          assert.equal(firstCell, 3 * (2 - tier) + Number(!annual));
          assert.equal(parts.length, annual ? 9 : 10);
          if (annual) assert.deepEqual(parts.filter((_, i) => i % 3 === 1), ["N/A", "N/A", "N/A"]);
          else assert.equal(parts[0], "7");
          assert.equal(Number(selected[0].replaceAll(',', '')), row.noAge);
          assert.ok(entry.item.startsWith(row.plan + '參考保費 HK$' + selected[0] + '，'));
        } else if (cellCount === 1 && id === 'life-aia') {
          assert.equal(entry.url, '/docs/brochures/aia-easyguardtermlife_tc.pdf.coredownload.inline.pdf#page=4');
          assert.deepEqual(review.premium_cells, { firstCell, cellCount: 1 });
          const [age, ...rates] = parts;
          assert.equal(age, review.premium_age);
          assert.ok(['30', '60'].includes(age) && !review.premium_age_basis);
          assert.equal(rates.length, 4);
          assert.ok(rates.every(rate => /^\d+\.\d{2}$/.test(rate)));
          const sample = products.find(p => p.id === id).premium_sample;
          assert.equal(sample.source, review.source);
          assert.equal(sample.currency, 'HKD');
          assert.equal(sample.scenario, '守康易基本計劃 · 保額 HK$1,000,000，標準風險，首年年繳。');
          const column = 'age' + age;
          const bound = sample.rows.filter(r => r.evidence?.[column] === key);
          assert.equal(bound.length, 1);
          const profiles = ['男 · 非吸煙', '男 · 吸煙', '女 · 非吸煙', '女 · 吸煙'];
          const [row] = bound;
          assert.equal(row.plan, profiles[firstCell - 1]);
          // Reconstruct every amount in printed order from hundredths per $1,000.
          assert.deepEqual(profiles.map(plan => sample.rows.find(r => r.plan === plan)[column]),
            rates.map(rate => Number(rate.replace('.', '')) * 10));
          assert.ok(entry.item.startsWith(row.plan + '：實歲' + age + '歲，每千元年費率 ' +
            selected[0] + ' × 1,000 ＝ HK$' + row[column].toLocaleString('en-US') + '（保額100萬港元，首年年繳'));
        } else if (cellCount === 1 && id === 'high-end-aia-ceo') {
          // Each half of the Citi table contains four annual prices;
          // the original age is printed separately at the far left.
          assert.equal(entry.url, '/docs/brochures/high-end-aia-ceo-citi-202607-en.pdf#page=17');
          assert.deepEqual(review.premium_cells, { firstCell, cellCount: 1 });
          const age = review.premium_age;
          assert.ok(['30', '60'].includes(age) && !review.premium_age_basis);
          const sample = products.find(p => p.id === id).premium_sample;
          assert.equal(sample.source, review.source);
          assert.equal(sample.currency, 'HKD');
          const column = 'age' + age;
          const bound = sample.rows.filter(r => r.evidence?.[column] === key);
          assert.equal(bound.length, 1);
          const [row] = bound;
          const worldwide = row.tier === '至尊醫療計劃（環球）5';
          assert.ok(worldwide || row.tier === '至尊醫療計劃5');
          const area = worldwide ? '環球' : '全球不含美國';
          const plans = ['0', '16,000', '25,000', '50,000'].map(d => area + ' · 墊底費 HK$' + d);
          assert.equal(row.plan, plans[firstCell]);
          assert.equal(parts.length, 4);
          assert.deepEqual(parts.map(x => Number(x.replaceAll(',', ''))),
            plans.map(plan => sample.rows.find(r => r.tier === row.tier && r.plan === plan)[column]));
          assert.ok(entry.item.startsWith(row.plan + '：實歲' + age + '歲，核心保障首年年繳 HK$' + selected[0] + '（'));
        } else if (cellCount === 1 && id === 'topup-fwd-supplementary') {
          // EBoost has three pairs of annual and monthly rates, indexed by age next birthday.
          assert.equal(review.premium_age_basis, 'next-birthday');
          assert.equal(parts.length, 7);
          assert.equal(parts[0], review.premium_age);
          const age = Number(parts[0]) - 1;
          assert.ok(age === 30 || age === 60);
          assert.equal(entry.url, '/docs/brochures/fwd-ebeyond-eboost-202609-tc.pdf#page=' + (age === 30 ? 26 : 27));
          const p = products.find(p => p.id === id);
          const rows = p.premium_sample.rows.filter(r => r.evidence?.['age' + age] === key);
          assert.equal(rows.length, 1);
          const [row] = rows;
          const tier = p.plan_tiers.indexOf(row.tier);
          assert.ok(tier >= 0 && tier < 3 && row.plan.startsWith(row.tier));
          assert.match(row.plan, / (?:年繳|月繳)$/);
          assert.equal(firstCell, 1 + 2 * tier + Number(row.plan.endsWith('月繳')));
          assert.equal(review.source, row.source ?? p.premium_sample.source);
          assert.equal(Number(selected[0].replaceAll(',', '')), row['age' + age]);
          assert.ok(entry.item.startsWith(row.plan + '：實歲' + age + '歲') && entry.item.includes('HK$' + selected[0] + '，'));
        } else if (cellCount === 1) {
          // VTop: one age followed by three pairs of annual and monthly prices.
          // Pin the exact plan/period column, not any matching value in the row.
          assert.equal(id, 'topup-bupa-carepro');
          assert.equal(parts.length, 7);
          assert.equal(parts[0], review.premium_age);
          assert.ok(parts.slice(1).every(v => /^[1-9]\d{0,2}(?:,\d{3})*$/.test(v)));
          const p = products.find(p => p.id === id);
          const rows = p.premium_sample.rows.filter(r => r.evidence?.['age' + parts[0]] === key);
          assert.equal(rows.length, 1);
          const [row] = rows;
          const tier = p.plan_tiers.indexOf(row.tier);
          assert.ok(tier >= 0 && tier < 6 && row.plan.includes(row.tier));
          assert.match(row.plan, / (?:年繳|月繳)$/);
          assert.equal(entry.page, tier < 3 ? 34 : 35);
          assert.equal(firstCell, 1 + (tier % 3) * 2 + Number(row.plan.endsWith('月繳')));
          assert.equal(row.source, review.source);
          assert.equal(Number(selected[0].replaceAll(',', '')), row['age' + parts[0]]);
          assert.ok(entry.item.startsWith(row.plan + '：') && entry.item.includes('HK$' + selected[0] + '，'));
        } else if (cellCount === 3 && entry.url === '/docs/brochures/bowtie-touchwood-monthly-01.pdf#page=1') {
          // Two age bands side by side, not repeated bilingual columns. The final row is unpaired.
          const [cell, male, female] = selected;
          const age = Number(cell.replace(/\*$/, ''));
          assert.ok(Number.isInteger(age) && age >= 2 && age <= 60);
          assert.equal(cell, String(age) + (age > 55 ? '*' : ''));
          assert.equal(firstCell, age >= 31 && age <= 59 ? 3 : 0);
          assert.equal(parts.length, age === 60 ? 3 : 6);
          if (parts.length === 6) assert.equal(Number(parts[3].replace(/\*$/, '')), Number(parts[0]) + 29);
          assert.ok([male, female].every(n => /^[1-9]\d*$/.test(n)));
          assert.ok(entry.item.startsWith(age + '歲標準月供男HK$' + male + '、女HK$' + female + '。'));
          assert.equal(entry.item.includes('只屬續保費率'), age > 55);
        } else if (cellCount === 3) {
          // A bilingual row: prove the complete Chinese half repeats age, male and female in order.
          assert.equal(firstCell, 3);
          assert.equal(parts.length, 6);
          assert.deepEqual(selected, parts.slice(0, 3));
          const [age, male, female] = selected;
          assert.ok(/^\d{1,3}$/.test(age) && entry.item.includes(age + "歲"));
          assert.ok([male, female].every(n => /^\d{1,3}(?:,\d{3})*$/.test(n)));
          assert.ok(entry.item.includes("男 HK$" + male + "／女 HK$" + female));
        } else {
          assert.equal(cellCount, 2);
          assert.ok(selected.some(part => /^\d{1,3}$/.test(part) && entry.item.includes(part + "歲")));
          assert.ok(selected.some(part => entry.item.includes("HK$" + part.replace(/\.00$/, ""))));
        }
      }
      if (review.premium_age !== undefined) {
        assert.ok(entry.kind === "citation" && !review.scan_regions && !review.highlight_segments &&
          /^\d{1,3}$/.test(review.premium_age) && entry.item.includes(review.premium_age + "歲"),
          id + " 年齡標註須對應已核對保費引文");
      }
      if (review.related_coverage !== undefined) {
        const rows = entries.get(id);
        const product = products.find(product => product.id === id);
        const parent = rows.find(row => row.kind === 'coverage' &&
          (row.review ? row.reviewKey : htmlCoverageKey(product, row)) === review.related_coverage);
        const claim = product.citations?.[entry.index];
        assert.ok(entry.kind === 'citation' && entry.item.startsWith('條款對照：') &&
          parent && claim?.claim_field === `coverage[${parent.index}]` &&
          entry.url.split('#')[0] !== parent.url.split('#')[0],
          `${id} ${key} 補充文件必須對應已核實嘅保障及另一份已核實文件`);
      }
      if (review.coverage_heading !== undefined) {
        assert.ok(entry.kind === "coverage" && !review.scan_regions && typeof review.coverage_heading === "string" && review.coverage_heading.trim(),
          `${id} ${entry.kind}[${entry.index}] 嘅標題只可用於有逐字摘錄嘅保障項目`);
      }
      const result = productsById.get(id)?.find(row => row.kind === entry.kind && row.index === entry.index);
      if (review.scan_regions !== undefined) {
        assert.ok(['no-text', 'not-found'].includes(result?.status), `${id} 只可使用已視讀頁面位置處理無法搜尋嘅摘錄`);
        assert.equal(review.highlight_segments, undefined, `${id} 掃描高亮須以原頁位置定位`);
        assert.ok(Array.isArray(review.scan_regions) && review.scan_regions.length > 0 && review.scan_regions.every(isScanRegion),
          `${id} 掃描高亮位置必須完全位於頁面之內`);
        assert.equal(findQuote([], entry.quote).status, 'no-text', `${id} 掃描頁須有足夠嘅逐字摘錄`);
      } else {
        assert.equal(result?.status, review.premium_cells?.visualRow ? 'visual-row-match' : 'literal-match', `${id} ${entry.kind}[${entry.index}] 嘅原文要喺指定頁出現一次`);
      }
      if (review.highlight_segments !== undefined) {
        assert.ok(Array.isArray(review.highlight_segments) && review.highlight_segments.length > 0);
        const coupon = id === "life-china-life-overseas" && entry.kind === "coverage" && entry.item.startsWith("保證現金派發時間");
        // Equal percentages are permitted only at separately verified coupon intersections.
        if (!coupon) assert.equal(new Set(review.highlight_segments.map(s => JSON.stringify(s))).size, review.highlight_segments.length);
        // Validate with the same contextual boundaries used by the viewer.
        // Isolated short numbers or split-row labels must never be page searches.
        const physical = review.highlight_segments.some(part => typeof part === 'object' && part !== null && 'row' in part);
        const leading = review.highlight_segments.some(part => part && typeof part === 'object' && 'leadingAmount' in part);
        let match;
        if (coupon) {
          const parts = review.highlight_segments;
          assert.equal(entry.item, '保證現金派發時間（' + parts[1] + '供款）');
          assert.equal(entry.page, 2);
          assert.ok(couponCells(entry.quote, parts), 'coupon amounts must match their reviewed term and anniversary');
          if (metadataOnly) {
            physicalUnverified++;
            total++;
            continue;
          }
          const layout = await physicalPage(entry);
          match = findQuoteHighlights(layout.map(s => s.str), entry.quote, parts, layout);
        } else if (leading) {
          const parts = review.highlight_segments, cell = parts.at(-1), labels = parts.slice(0, -1);
          assert.equal(physical, false);
          assert.equal(entry.kind, 'coverage');
          assert.deepEqual(Object.keys(cell), ['leadingAmount']);
          assert.match(cell.leadingAmount, /^[1-9]\d{0,2}(?:,\d{3})+$/);
          assert.ok(entry.quote.startsWith(cell.leadingAmount) && labels.every(s => typeof s === 'string'));
          assert.ok(labels.at(-1)?.replace(/\s/g, '').length >= 20 && /\p{L}/u.test(labels.at(-1)));
          assert.equal(findQuoteHighlights([entry.quote], entry.quote, labels).status, 'matched');
          if (metadataOnly) {
            physicalUnverified++;
            total++;
            continue;
          }
          const layout = await physicalPage(entry);
          match = findQuoteHighlights(layout.map(item => item.str), entry.quote, parts, layout);
        } else if (physical) {
          if (id === 'travel-aig') {
            assert.ok(review.highlight_segments.every(isTierRow));
            validateTravelWiseRows(entry, products.find(p => p.id === id), review.highlight_segments);
          } else {
            assert.equal(id, 'motor-liberty');
            assert.equal(entry.url, '/docs/brochures/liberty-hk-privilege-motor-brochure.pdf#page=3');
            validatePublicPhysicalRows(review.highlight_segments);
          }
          if (metadataOnly) {
            physicalUnverified++;
            total++;
            continue;
          }
          const layout = await physicalPage(entry);
          match = findQuoteHighlights(layout.map(item => item.str), entry.quote, review.highlight_segments, layout);
        } else {
          match = findQuoteHighlights([entry.quote], entry.quote, review.highlight_segments);
        }
        assert.equal(match.status, 'matched', `${id} 嘅高亮片段要喺已核對摘錄及實體欄位內唯一出現`);
        assert.equal(match.spans.length, review.highlight_segments.length * (physical ? 1 + review.highlight_segments[0].columns.length : 1));
      }
      total++;
    }
  }
  if (metadataOnly) console.log(`Public excerpt metadata checks: ${total}; ${physicalUnverified} physical-row checks require the private PDF. No PDF bytes or page text checked.`);
  else console.log(`PDF excerpt approvals checked: ${total}`);
}
