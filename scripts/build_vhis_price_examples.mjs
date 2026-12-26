/** Rebuild only from reviewed, integrity-bound government schedules. Keep monthly examples out of annual ranks. */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { premiumAnchor } from '../src/lib/vhis-premium-anchors.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = p => JSON.parse(fs.readFileSync(path.join(root, p), 'utf8'));
export function buildExamples() {
  const registry = read('public/data/vhis-plans.json');
  const plans = [...registry.standard_plans.map(p => ({...p, base:p.cert_base, label:p.name_zh, parentStatus:p.status})),
    ...registry.flexi_products.flatMap(p => p.levels.map(l => ({...l, base:p.cert_base, label:l.level_zh || l.level_en, parentStatus:p.status})))];
  const selected = {};
  for (const p of plans) {
    if (p.status !== 'active' || p.parentStatus !== 'active') continue;
    const file = path.join(root, 'src/lib/generated/vhis-anchors', `${p.base}.json`);
    if (!fs.existsSync(file)) continue;
    const proofs = JSON.parse(fs.readFileSync(file, 'utf8'));
    const proof = proofs[p.cert_no];
    if (!proof || proof.currency !== 'HKD' || !['annual','monthly'].includes(proof.period) || proof.policyForm === 'rider') continue;
    if (!/^\/docs\/brochures\/[a-z0-9.-]+\.pdf$/.test(proof.localUrl)) continue;
    const local = path.join(root, 'public', proof.localUrl.slice(1));
    if (!fs.existsSync(local) || createHash('sha256').update(fs.readFileSync(local)).digest('hex') !== proof.sha256) continue;
    const anchor = premiumAnchor(proofs, p.cert_no, p.premium_doc_url, 30);
    if (!anchor?.rates?.length) continue;
    const sexFormats = ['entry-sex-annual-monthly','attained-sex-annual-monthly','attained-sun-sex','next-birthday-sex','next-birthday-pru-ward','nearest-birthday-sex','age-male-female','male-age-female-left','age-male-ns-s-female-ns-s','age-sex-smoking-panels','bilingual-age-male-female','age-smoking-by-period','age-annual-monthly-by-sex','sex-age-pair-panels','paired-sex-form-pages','entry-forms-age-last'];
    let sex;
    if (proof.period === 'monthly') {
      if (proof.format === 'monthly-smoking-age-last' && anchor.rates.length === 2 &&
          (p.base.startsWith('S') || proof.policyForm === 'basic')) sex = 'male';
      else if (proof.format === 'monthly-pairs-age-last' && anchor.rates.length === 1 && proof.policyForm === 'basic') sex = 'neutral';
      else continue;
    } else if (proof.format === 'next-birthday-pru-forms' && anchor.rates.length === 4 && !anchor.basicRenewalOnly) sex = 'male';
    else if (['aia-basic-rider','basic-rider-age-last','entry-forms-age-last'].includes(proof.format) && anchor.rates.length === 4) sex = 'male';
    else if (['nearest-birthday-smoking','attained-smoking-periods'].includes(proof.format) && anchor.rates.length === 2 && anchor.bySmoking && proof.policyForm === 'basic') sex = 'neutral';
    else if (['aia-pair','paired-forms'].includes(proof.format) && anchor.rates.length === 2) sex = 'neutral';
    else if (sexFormats.includes(proof.format) && anchor.rates.length === 2 && (p.base.startsWith('S') || anchor.policyForm === 'basic')) sex = 'male';
    else if (['two-ages-one-rate','nearest-triples-age-last','next-birthday-unisex','next-birthday-pru-region','annual-semiannual-pairs','age-annual-semiannual-quarterly-monthly','entry-age-annual-monthly','attained-annual-monthly','attained-sun-triples','entry-pairs-age-last'].includes(proof.format) && anchor.rates.length === 1 && proof.policyForm === 'basic') sex = 'neutral';
    else if (['two-ages-one-rate','annual-triples-age-last'].includes(proof.format) && anchor.rates.length === 1 && /基本計劃及附加契約按相同年繳表/.test(proof.scope || '')) sex = 'neutral';
    else continue; // Unknown role is not proof of a basic policy.
    const raw = anchor.rates[0];
    if (!/^HK\$(?:\d{1,3}(?:,\d{3})*|\d+)(?:\.\d{1,2})?$/.test(raw)) continue;
    const amount = Number(raw.slice(3).replaceAll(',', ''));
    if (!(amount > 0)) continue;
    const candidate = {cert:p.cert_no, level:p.label, amount, sex, nonSmoker:['age-male-ns-s-female-ns-s','age-sex-smoking-panels','age-smoking-by-period','nearest-birthday-smoking','attained-smoking-periods'].includes(proof.format), effectiveDate:proof.effectiveDate, officialUrl:proof.officialUrl, planDocUrl:p.plan_doc_url, sha256:proof.sha256};
    if (anchor.nearestBirthday) candidate.nearestBirthday = true;
    // Preserve the paired female value only for verified standard annual sex columns.
    if (p.base.startsWith('S') && proof.period === 'annual' && sex === 'male' &&
        (sexFormats.includes(proof.format) || proof.format === 'next-birthday-pru-forms') && /^HK\$(?:\d{1,3}(?:,\d{3})*|\d+)(?:\.\d{1,2})?$/.test(anchor.rates[1])) {
      const female = Number(anchor.rates[1].slice(3).replaceAll(',', ''));
      if (female > 0) candidate.femaleAmount = female;
    }
    if (proof.period === 'monthly') {
      candidate.period = 'monthly';
      candidate.nonSmoker = proof.format === 'monthly-smoking-age-last';
    }
    const prev = selected[p.base];
    if (prev && prev.period !== candidate.period) {
      if (candidate.period !== 'monthly') selected[p.base] = candidate;
    } else if (!prev || amount < prev.amount || amount === prev.amount && p.cert_no < prev.cert) selected[p.base] = candidate;
  }
  return Object.fromEntries(Object.entries(selected).sort(([a],[b]) => a.localeCompare(b)));
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const examples = buildExamples();
  fs.writeFileSync(path.join(root,'src/lib/generated/vhis-price-examples.json'), JSON.stringify(examples, null, 2) + '\n');
  console.log(`Generated ${Object.keys(examples).length} reviewed VHIS examples`);
}
