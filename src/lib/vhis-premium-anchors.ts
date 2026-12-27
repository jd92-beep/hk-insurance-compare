import type { PdfTableSelection } from "./pdf-evidence.ts";
import { mirroredPdfHash } from "./pdf-integrity.ts";

/** Each row is bound to the bytes and full certification number actually reviewed.
 * Per-product JSON is loaded only after a visitor requests that table. */
interface PremiumRows {
  start: number;
  rows: readonly (readonly [page: number, literal: string] | null)[];
  /** First age in the right-hand half; not necessarily age 50. */
  rightFrom?: number;
  /** Printed open-ended last row, which may differ by entry cohort (80+ vs 81+). */
  finalAgePlus?: number;
}
export interface PremiumProof extends PremiumRows {
  officialUrl: string;
  localUrl: string;
  sha256: string;
  effectiveDate: string | null;
  currency: "HKD" | "USD";
  period: "annual" | "monthly";
  format: string;
  /** Scope is not implied by the currency, insurer, or neighbouring levels. */
  policyForm?: "basic" | "rider";
  scope?: string;
  /** A separately checked monthly page. Never infer instalments from annual rates. */
  monthly?: PremiumRows & {
    /** When the government publishes only a factor, bind the actual issuer
     * table independently. Never apply the government URL to the issuer page. */
    issuer?: {
      cert: string;
      officialUrl: string;
      localUrl: string;
      sha256: string;
      effectiveDate: string;
      format: "sex-age-pair-panels";
      scope: string;
    };
  };
  /** A separate policy form with its own page, never a premium discount. */
  rider?: PremiumRows;
  /** Some tariff schedules publish a separate smoker page, with dashes below 18. */
  smoker?: PremiumRows;
  /** The age on the tariff may be the next birthday, not the attained age at application. */
  nearestBirthday?: boolean;
  /** The issuer explicitly labels a complete zero-based table by attained age. */
  attainedAge?: boolean;
  laterEntry?: PremiumRows & { lastEntry: number };
  /** Additional policy-entry groups. Each is a distinct column in the reviewed tariff. */
  additionalEntries?: readonly (PremiumRows & { lastEntry: number })[];
  renewalOnly?: boolean;
  lastApplicationAge?: number;
  conflict?: { ages: number[]; source: string; pages: [number, number]; annual: [number, number] };
}
export type PremiumProofs = Readonly<Record<string, PremiumProof>>;

// One company PDF contains four different levels. Identical layouts and some
// identical rates cannot tell us which one is the reviewed monthly table.
const issuerMonthPages: Readonly<Record<string, number>> = {
  "F00024-01-000-03": 2,
  "F00030-01-000-03": 2, "F00030-01-001-03": 4,
  "F00030-02-000-03": 6, "F00030-02-001-03": 8,
};

export function entryGroups(proof?: PremiumProof) {
  return proof?.laterEntry ? [proof.laterEntry, ...(proof.additionalEntries ?? [])] : [];
}

/** For new business, select the current entry cohort, never a cheaper renewal column. */
export function entryGroupAt(proof: PremiumProof | undefined, age: number) {
  return entryGroups(proof).filter(band => age >= band.start).length;
}

interface ReviewedRate extends PremiumProof {
  page: number;
  quote: string;
  ageLabel: string;
  selection?: PdfTableSelection;
  rates: string[] | null;
  monthlyRates?: string[];
  monthlyRate?: string;
  smokerRates?: string[] | null;
  bySex?: boolean;
  basicRenewalOnly?: boolean;
  bySmoking?: boolean;
  smokingClass?: "non-smoker" | "smoker";
  smokerAnchor?: ReviewedRate;
  riderAnchor?: ReviewedRate & { rates: string[]; policyForm: "rider" };
}

export function premiumAnchor(proofs: PremiumProofs | undefined, cert: string, url: string,
  age: number, versions?: Readonly<Record<string, string>>, group: boolean | number = false, monthly = false): ReviewedRate | null {
  const proof = proofs?.[cert];
  if (!proof || !Number.isInteger(age) || age < 0 || url !== proof.officialUrl ||
      mirroredPdfHash(proof.localUrl, versions) !== proof.sha256) return null;
  const pairedPeriods = proof.format === "entry-pairs-age-last";
  if (monthly && !pairedPeriods && (!proof.monthly || proof.period !== "annual" || proof.laterEntry || group ||
      !["male-age-female-left", "age-male-female", "sex-age-pair-panels", "attained-smoking-periods",
        "next-birthday-sex", "next-birthday-unisex", "attained-sun-sex", "attained-sun-triples"].includes(proof.format))) return null;
  const issuer = monthly && !pairedPeriods ? proof.monthly?.issuer : undefined;
  if (issuer && (issuer.cert !== cert || issuer.effectiveDate !== proof.effectiveDate ||
      !issuer.officialUrl.startsWith("https://www.chinalife.com.hk/sites/default/files/") ||
      !issuer.localUrl.startsWith("/docs/brochures/") || !issuer.sha256 ||
      mirroredPdfHash(issuer.localUrl, versions) !== issuer.sha256)) return null;
  const entry: PremiumProof = monthly ? { ...proof, ...(!pairedPeriods && proof.monthly), ...issuer, period: "monthly" } : proof;
  const index = Number(group);
  if (!Number.isInteger(index) || index < 0) return null;
  const cohort = index ? entryGroups(entry)[index - 1] : entry;
  const rowAge = pairedPeriods && cohort?.finalAgePlus != null && age <= 99
    ? Math.min(age, cohort.finalAgePlus) : age;
  const row = cohort?.rows[rowAge - cohort.start];
  if (!row || !Number.isInteger(row[0]) || row[0] < 1 || !row[1]?.trim()) return null;
  const [page, quote] = row;
  // Layout and column roles are verified per certificate, not inferred from an amount.
  // A two-column schedule can have two ages on one visual line (different text order).
  const symbol = entry.currency === "HKD" ? "HK$" : "US$";
  const columns = quote.trim().split(/\s+/);
  // All 51 AXA annual schedules put * on ages 81–99. The age can be
  // last, between the two rates, or on either half of the line. Verify
  // the actual printed marker before showing the renewal label.
  if (/^(?:S000(?:14|33|38)|F000(?:17|18|34))-/.test(cert)) {
    const ageCell = entry.format === "basic-rider-age-last" ? 4
      : entry.format === "male-age-female-left" ? (age < 50 ? 1 : 0)
      : entry.format === "age-male-female" ? 0
      : entry.format === "two-ages-one-rate" ? (age < 50 ? 0 : 2) : -1;
    if (entry.period !== "annual" || entry.lastApplicationAge !== 80 || entry.renewalOnly ||
        index !== 0 || entry.start !== 0 || entry.rows.length !== 100 || age > 99 ||
        columns[ageCell] !== String(age) + (age > entry.lastApplicationAge ? "*" : "")) return null;
  }
  // Bolttech's Flexi schedules repeat the 81–99 renewal stars on both
  // annual and monthly pages. Check the printed age in the correct half.
  if (/^F00078-0[123]-00[01]-01$/.test(cert) &&
      (entry.format !== "male-age-female-left" || entry.lastApplicationAge !== 80 ||
       entry.start !== 0 || entry.rows.length !== 100 || age > 99 || index !== 0 ||
       columns[age < 50 ? 1 : 0] !== String(age) + (age > 80 ? "*" : ""))) return null;
  // BOCGI prints the renewal-only asterisk on both halves of its
  // bilingual Standard table, and once in each Flexi row. The infant
  // band (15 days to age 1) is a shared, unstarred line.
  if (/^(?:S00035-01-000|F00028-01-00[0-7])-02$/.test(cert)) {
    const standard = cert.startsWith("S");
    if (entry.format !== (standard ? "bilingual-age-male-female" : "age-male-female") ||
        entry.period !== "annual" || entry.lastApplicationAge !== 80 || entry.renewalOnly ||
        index !== 0 || entry.start !== 0 || entry.rows.length !== 100 || age > 99) return null;
    const label = String(age) + (age > entry.lastApplicationAge ? "*" : "");
    if (age > 1 && (columns[0] !== label || (standard && columns[3] !== label))) return null;
  }
  if (entry.format === "entry-sex-annual-monthly") {
    // Zurich -02: table I and II have the same ages, not the same
    // application cohort. Several levels start table II mid-page.
    const standard = cert === "S00024-01-000-02";
    const flexi = /^F00044-0[12]-00[01]-02$/.test(cert);
    const plus = /^F00036-0([1-8])-000-02$/.exec(cert);
    const short = plus && "3478".includes(plus[1]);
    const tableOne = standard ? [47] : flexi ? [31,69] : short ? [37,84] : [42,96];
    const tableTwo = standard ? 3 : flexi ? (age < 98 ? 4 : 5)
      : (short ? age >= 84 : plus?.[1] === "1") ? 4 : 3;
    const printedPage = index ? tableTwo : 1 + tableOne.filter(min => age >= min).length;
    if ((!standard && !flexi && !plus) || page !== printedPage || index > 1 || entry.start !== 0 ||
        entry.period !== "annual" || entry.policyForm !== "basic" || entry.currency !== "HKD" ||
        entry.rows.length !== 100 || entry.laterEntry?.start !== 65 || entry.laterEntry.lastEntry !== 80 ||
        entry.laterEntry.rows.length !== 35 || entryGroups(entry).length !== 1 || entry.lastApplicationAge !== 80 ||
        entry.nearestBirthday || entry.renewalOnly || columns.length !== 5 ||
        entry.localUrl !== "/docs/brochures/vhis-" + cert.toLowerCase() + "-standard-premium.pdf" ||
        !url.endsWith("/" + cert + "-StandardPremium-c.pdf") ||
        columns[0] !== String(age) + (age > (index ? 80 : 64) ? "*" : "") ||
        !columns.slice(1).every(v => /^[1-9]\d{0,2}(?:,\d{3})*$/.test(v))) return null;
    return { ...entry, page, quote, ageLabel: String(age), bySex: true, renewalOnly: age > 80,
      rates: [symbol + columns[1], symbol + columns[2]], monthlyRates: [symbol + columns[3], symbol + columns[4]] };
  }
  if (entry.attainedAge) {
    // YF Life uses two layouts. Only Plus is closed to new business at
    // every age, so its renewal rates have no 81+ stars.
    const closed = /^F00020-(?:0[1-4]-00[01]-03|05-00[01]-01)$/.test(cert);
    const unisex = /^F00065-0[1-4]-000-02$/.test(cert);
    if ((!closed && !unisex && !/^(?:S00025-01-000-02|F00080-0[1-4]-00[01]-01)$/.test(cert)) ||
        entry.format !== (unisex ? "two-ages-one-rate" : "male-age-female-left") ||
        index || monthly || entry.nearestBirthday || entry.period !== "annual" || entry.start !== 0 ||
        entry.rows.length !== 100 || !!entry.renewalOnly !== closed || entry.currency !== "HKD" ||
        (!closed && (entry.lastApplicationAge !== 80 || entry.policyForm !== "basic")) ||
        page !== 1 || entry.localUrl !== "/docs/brochures/vhis-" + cert.toLowerCase() + "-standard-premium.pdf" ||
        !url.endsWith("/" + cert + "-StandardPremium-Bilingual.pdf")) return null;
    const position = unisex ? (age < 50 ? 0 : 2) : (age < 50 ? 1 : 0);
    if (columns[position] !== String(age) + (!closed && age > 80 ? "*" : "") ||
        (unisex && entry.rows[(age + 50) % 100]?.[1] !== quote)) return null;
  }
  if (entry.format.startsWith("attained-sun-")) {
    // Sun Life: the PDF objects are not in visual order. The first two
    // products have male, age, female on the left and age, male, female
    // on the right. A different layout uses three age bands, not genders.
    const split = /^(S00018-01-000-02|F00026-01-00[01]-03)$/.test(cert);
    const triples = /^F0006[36]-0[1-4]-000-01$/.test(cert);
    const last = split ? 99 : 120;
    const ageCell = (value: number) => String(value) + (value === 120 ? "+" : "") + (value > 80 ? "*" : "");
    const rate = (s: string) => /^(?:[1-9]\d{0,2}(?:,\d{3})*|0)\.\d{2}$/.test(s) && s !== "0.00";
    if ((!split && !triples) || entry.format !== (split ? "attained-sun-sex" : "attained-sun-triples") ||
        index || issuer || entry.nearestBirthday || proof.period !== "annual" ||
        entry.start !== 0 || entry.rows.length !== last + 1 || entry.lastApplicationAge !== 80 ||
        (triples && entry.finalAgePlus !== 120) || entry.policyForm !== "basic" ||
        entry.currency !== "HKD" || page !== (monthly ? 3 : 1) ||
        entry.localUrl !== "/docs/brochures/vhis-" + cert.toLowerCase() + "-standard-premium.pdf" ||
        !url.endsWith("/" + cert + "-StandardPremium-Bilingual.pdf")) return null;
    const ageLabel = ageCell(age).replace("*", "");
    if (split) {
      const [label] = columns.splice(age < 50 ? 1 : 0, 1);
      if (label !== ageCell(age) || columns.length !== 2 || !columns.every(rate)) return null;
      return { ...entry, page, quote, ageLabel, bySex: true, renewalOnly: age > 80,
        rates: columns.map(value => symbol + value) };
    }
    const line = age % 51;
    if (columns.length !== (line < 19 ? 6 : 4)) return null;
    for (let j = 0; j < columns.length; j += 2) {
      const other = line + 51 * (j / 2);
      if (columns[j + 1] !== ageCell(other) || !rate(columns[j]) ||
          entry.rows[other]?.[1] !== quote || entry.rows[other]?.[0] !== page) return null;
    }
    const firstCell = 2 * Math.floor(age / 51);
    return { ...entry, page, quote, ageLabel, renewalOnly: age > 80,
      rates: [symbol + columns[firstCell]], selection: { firstCell, cellCount: 2 } };
  }
  if (entry.format.startsWith("next-birthday-pru-")) {
    // Government schedules index by next birthday. The PDF text order is
    // not the visual order: e.g. male / age / female on the left of F00068.
    const standard = cert.startsWith("S00026-");
    const flex = cert.startsWith("F00013-");
    const vip = cert.startsWith("F00050-");
    const easy = cert.startsWith("F00068-");
    const forms = standard || flex;
    const label = age + 1;
    const expected = forms ? "forms" : vip ? "region" : "ward";
    const printed = String(label) + (label === 121 ? "+" : "") + (label > 81 ? "*" : "");
    const ageCell = forms ? 4 : label <= 51 || label > 102 ? 1 : 0;
    const expectedPage = forms ? 1 + Math.floor(age / 51) : vip || label <= 102 ? 1 : 2;
    if ((!forms && !vip && !easy) || entry.format !== "next-birthday-pru-" + expected ||
        index || issuer || monthly || entry.nearestBirthday || proof.period !== "annual" ||
        proof.start !== 0 || age < 0 || page !== expectedPage || proof.lastApplicationAge !== 80 ||
        proof.rows.length !== (standard ? 100 : 121) || (!standard && proof.finalAgePlus !== 121) ||
        proof.localUrl !== "/docs/brochures/vhis-" + cert.toLowerCase() + "-standard-premium.pdf" ||
        !url.endsWith("/" + cert + "-StandardPremium-Bilingual.pdf")) return null;
    if (vip) {
      // Three side-by-side age bands. Use the whole line as context, so
      // repeated short values like "680.70 1" can still be located safely.
      const line = age % 51;
      if (columns.length !== (line < 19 ? 6 : 4)) return null;
      for (let j = 0; j < columns.length; j += 2) {
        const other = line + 51 * (j / 2);
        const expected = String(other + 1) + (other === 120 ? "+" : "") + (other > 80 ? "*" : "");
        if (columns[j + 1] !== expected || proof.rows[other]?.[1] !== quote ||
            !/^[1-9]\d{0,2}(?:,\d{3})*\.\d{2}$/.test(columns[j])) return null;
      }
      const firstCell = 2 * Math.floor(age / 51);
      return { ...entry, page, quote, ageLabel: printed.replace("*", ""), renewalOnly: age > 80,
        selection: { firstCell, cellCount: 2 }, rates: [symbol + columns[firstCell]] };
    }
    if (columns.length !== (forms ? 5 : 3) || columns[ageCell] !== printed) return null;
    const amounts = columns.filter((_, i) => i !== ageCell);
    if (amounts.some(amount => !/^[1-9]\d{0,2}(?:,\d{3})*\.\d{2}$/.test(amount))) return null;
    // Printed columns: male basic, male rider, female basic, female rider.
    const ordered = forms ? [amounts[0], amounts[2], amounts[1], amounts[3]] : amounts;
    return { ...entry, page, quote, ageLabel: printed.replace("*", ""), bySex: true,
      basicRenewalOnly: flex, renewalOnly: age > 80, rates: ordered.map(v => symbol + v) };
  }
  if (entry.format === "next-birthday-sex" || entry.format === "next-birthday-unisex") {
    // FWD prints ages 1–100 for attained ages 0–99. Match both halves of the
    // physical line: pairs can repeat, and annual and monthly may share a page.
    const bySex = entry.format === "next-birthday-sex";
    const samePage = /^(F00069|F00070)-/.test(cert);
    const valid = bySex ? /^(S00036|F00015|F00032|F00051|F00072)-/.test(cert)
      : samePage || /^(F00045|F00067)-/.test(cert);
    const expectedPage = monthly ? (samePage ? 1 : bySex && !cert.startsWith("F00072-") ? 3 : 2) : 1;
    if (!valid || index || issuer || entry.nearestBirthday || proof.period !== "annual" ||
        entry.currency !== "HKD" || page !== expectedPage || entry.lastApplicationAge !== 80 ||
        entry.start !== 0 || entry.rows.length !== 100 || entry.rows[(age + 50) % 100]?.[1] !== quote ||
        columns.length !== (bySex ? 6 : monthly && !samePage ? 4 : 8)) return null;
    const left = age % 50 + 1;
    const right = String(left + 50) + (left + 50 > 81 ? "*" : "");
    const labels = bySex ? [1, 3] : columns.length === 4 ? [1, 3] : [1, 3, 5, 7];
    if (!columns.every((cell, i) => {
      const pos = labels.indexOf(i);
      return pos < 0 ? /^[1-9]\d{0,2}(?:,\d{3})*\.\d{2}$/.test(cell) : cell === (pos % 2 ? right : String(left));
    })) return null;
    const cellCount = bySex ? 3 : 2;
    const firstCell = (monthly && samePage ? 4 : 0) + (age < 50 ? 0 : cellCount);
    const rates = columns.slice(firstCell, firstCell + cellCount).filter(v => v.includes("."));
    return { ...entry, bySex, page, quote, ageLabel: String(age + 1),
      renewalOnly: age > 80, selection: { firstCell, cellCount }, rates: rates.map(v => symbol + v) };
  }
  if (entry.format === "age-sex-smoking-panels") {
    // Both panels repeat the attained age. The right (smoker) prices are blank
    // before 18, but its age column is still printed. Never shift cells left.
    const [left, male, female, right, maleSmoker, femaleSmoker] = columns;
    const label = String(age) + (age > 80 ? "*" : "");
    if (entry.period !== "annual" || entry.currency !== "HKD" ||
        entry.start !== 0 || entry.lastApplicationAge !== 80 || entry.rows.length !== 100 ||
        age > 99 || page !== (age <= 35 ? 1 : age <= 70 ? 2 : 3) ||
        columns.length !== (age < 18 ? 4 : 6) || left !== label || right !== label ||
        !columns.every((value, i) => i === 0 || i === 3 || /^[1-9]\d{0,2}(?:,\d{3})*$/.test(value))) return null;
    return { ...entry, page, quote, bySex: true, ageLabel: String(age), renewalOnly: age > 80,
      rates: [symbol + male, symbol + female],
      smokerRates: age < 18 ? null : [symbol + maleSmoker, symbol + femaleSmoker] };
  }
  if (entry.format === "attained-smoking-periods") {
    // Cigna: each physical row contains two ages. PDF text order is
    // non-smoker / age / smoker on the left, age / non-smoker / smoker on the right.
    // The insurer prints a dash for under-18 smokers; the government repeats the
    // non-smoker amount. Do not turn the duplicate into another quote.
    if (!/^(S00031|F00012|F00016)-/.test(cert) || index || entry.nearestBirthday ||
        entry.currency !== "HKD" || entry.start !== 0 || entry.rows.length !== 100 ||
        proof.period !== "annual" || entry.lastApplicationAge !== 80 || page !== (monthly ? 2 : 1) ||
        columns.length !== 6 || entry.rows[(age + 50) % 100]?.[1] !== quote) return null;
    const left = age % 50, right = left + 50;
    const [non, first, smoker, second, otherNon, otherSmoker] = columns;
    if (first !== String(left) || second !== String(right) + (right > 80 ? "*" : "") ||
        ![non, smoker, otherNon, otherSmoker].every(v => /^[1-9]\d{0,2}(?:,\d{3})*\.\d{2}$/.test(v)) ||
        (non === smoker) !== (left < 18)) return null;
    const rates = age < 18 ? [non] : age < 50 ? [non, smoker] : [otherNon, otherSmoker];
    return { ...entry, page, quote, bySmoking: true, ageLabel: String(age), renewalOnly: age > 80,
      selection: { firstCell: age < 50 ? 0 : 3, cellCount: age < 18 ? 2 : 3 },
      rates: rates.map(v => symbol + v) };
  }
  if (entry.format === "nearest-birthday-sex" || entry.format === "nearest-birthday-smoking") {
    // Both panels look like age / two amounts. The text layer stores the age
    // between the amounts at left and on page two, but first at right.
    const bySex = entry.format === "nearest-birthday-sex";
    const right = age >= 51 && age <= 101;
    const first = cert.startsWith("F00019-");
    const expected = first ? 122 : bySex ? 101 : 128;
    if (index || !entry.nearestBirthday || entry.period !== "annual" || entry.start !== 0 ||
        entry.rows.length !== expected || page !== (age < 102 ? 1 : 2) ||
        entry.lastApplicationAge !== 80 || columns.length !== 3 ||
        !(bySex ? /^(S00034|S00044|F00019|F00027)-/ : /^(F00075|F00082)-/).test(cert)) return null;
    const [label] = columns.splice(right ? 0 : 1, 1);
    const openEnd = first && age === 121;
    if (label !== String(age) + (openEnd ? "+*" : age > 81 ? "*" : "") ||
        !columns.every(v => /^[1-9]\d{0,2}(?:,\d{3})*\.\d{2}$/.test(v))) return null;
    // Tariff row 81 is possible for an 80-year-old applicant. Actual age 81
    // is renewal only. The caller knows whether an attained age was supplied.
    return { ...entry, bySex, bySmoking: !bySex, page, quote, ageLabel: String(age) + (openEnd ? "+" : ""),
      rates: columns.map(v => symbol + v), renewalOnly: age > 81 };
  }
  if (entry.format === "renewal-smoking-pages") {
    if (!/^F0005[56]-/.test(cert) || index || page !== 1 || entry.period !== "annual" ||
        entry.currency !== "HKD" || !entry.renewalOnly || entry.start !== 0 || entry.rows.length !== 100 ||
        entry.smoker?.start !== 18 || entry.smoker.rows.length !== 82) return null;
    const amounts = (cells: string[], expected = age) => cells.length === 3 && cells[0] === String(expected) &&
      cells.slice(1).every(v => /^[1-9]\d{0,2}(?:,\d{3})*$/.test(v));
    if (columns.length !== 6 || !amounts(columns.slice(0, 3), age % 50) ||
        !amounts(columns.slice(3), age % 50 + 50)) return null;
    const firstCell = age < 50 ? 0 : 3;
    const standard = { ...entry, page, quote, ageLabel: String(age), rates: [symbol + columns[firstCell + 1]],
      selection: { firstCell, cellCount: 3 }, monthlyRate: symbol + columns[firstCell + 2], smokingClass: "non-smoker" as const };
    if (age < 18) return standard;
    const smoker = entry.smoker.rows[age - 18];
    if (!smoker || smoker[0] !== 2) return null;
    const cells = smoker[1].trim().split(/\s+/);
    if (!amounts(cells)) return null;
    return { ...standard, smokerAnchor: { ...entry, page: smoker[0], quote: smoker[1],
      ageLabel: String(age), rates: [symbol + cells[1]], monthlyRate: symbol + cells[2], smokingClass: "smoker" } };
  }
  if (entry.format === "entry-forms-age-last") {
    // CTF Life prints basic M/F, rider M/F, then age. Older entry cohorts are
    // separate pages; the same attained age can be printed up to four times.
    const bands = entryGroups(entry);
    const end = entry.rows.length - 1;
    const closed = !!entry.renewalOnly;
    const withBands = bands.length > 0;
    if (entry.period !== "annual" || entry.start !== 0 || ![99, 127].includes(end) ||
        (withBands && (bands.length !== 3 || bands.some((b, i) =>
          b.start !== [65,71,76][i] || b.lastEntry !== [70,75,80][i] || b.rows.length !== end - b.start + 1))) ||
        (closed ? end !== 99 || !withBands : entry.lastApplicationAge !== 80)) return null;
    const pageStart = end === 99 ? [1, 3, 4, 5] : [1, 4, 6, 8];
    const last = index ? bands[index - 1].lastEntry : withBands ? 64 : 80;
    const label = columns.pop();
    if (page !== pageStart[index] + Math.floor((age - cohort.start) / 51) ||
        label !== String(age) + (!closed && age > last ? "*" : "") ||
        columns.length !== 4 || !columns.every(v => /^\d{1,3}(?:,\d{3})*\.\d{2}$/.test(v))) return null;
    return { ...entry, page, quote, ageLabel: String(age), renewalOnly: closed || (!withBands && age > last),
      rates: columns.map(v => symbol + v) };
  }
  if (entry.format === "annual-triples-age-last" || entry.format === "nearest-triples-age-last") {
    // Three pairs per physical row. The last panel ends at 127 (attained)
    // or 121+ (nearest birthday); row 81 can represent an 80-year-old.
    const nearest = entry.format === "nearest-triples-age-last";
    const left = age % 51, firstCell = 2 * Math.floor(age / 51);
    const last = nearest ? 121 : 127;
    const labelAt = (n: number) => String(n) + (nearest && n === last ? "+" : "");
    if (nearest !== !!entry.nearestBirthday || (nearest && !/^(F00041|F00071)-/.test(cert)) ||
        page !== 1 || entry.start !== 0 || entry.rows.length !== last + 1 || entry.period !== "annual" ||
        entry.lastApplicationAge !== 80 || index || columns.length !== (left + 102 <= last ? 6 : 4)) return null;
    for (let i = 0; i < columns.length; i += 2) {
      const label = left + i / 2 * 51;
      if (columns[i + 1] !== labelAt(label) + (label > (nearest ? 81 : 80) ? "*" : "") ||
          !/^\d{1,3}(?:,\d{3})*\.\d{2}$/.test(columns[i])) return null;
    }
    return { ...entry, page, quote, ageLabel: labelAt(age), renewalOnly: age > (nearest ? 81 : 80),
      rates: [symbol + columns[firstCell]], selection: { firstCell, cellCount: 2 } };
  }
  if (entry.format === "paired-sex-form-pages" || entry.format === "paired-forms") {
    // Two ages occupy the same row twice. For some sheets the two blocks
    // mean male/female, for others basic/rider. Do not infer it from amounts.
    const bySex = entry.format === "paired-sex-form-pages";
    if (index || monthly || entry.period !== "annual" || age > 99 || entry.start !== 0 ||
        entry.lastApplicationAge !== 80 || page !== 1 || entry.rows.length !== 100 ||
        (bySex ? entry.rider?.start !== 0 || entry.rider.rows.length !== 100 : !!entry.rider)) return null;
    const firstCell = age < 50 ? 0 : 2;
    const secondPair = firstCell + 4;
    const price = bySex ? /^[1-9]\d{0,2}(?:,\d{3})*\.\d\d$/ : /^[1-9]\d{0,2}(?:,\d{3})*$/;
    function values(line: string[]) {
      if (line.length !== 8) return null;
      for (const i of [0, 2, 4, 6]) {
        const label = age % 50 + (i % 4 === 0 ? 0 : 50);
        if (line[i] !== String(label) + (label > 80 ? "*" : "") || !price.test(line[i + 1])) return null;
      }
      return [symbol + line[firstCell + 1], symbol + line[secondPair + 1]];
    }
    const rates = values(columns);
    if (!rates) return null;
    const common = { ...entry, ageLabel: String(age), renewalOnly: age > 80, bySex,
      selection: { firstCell, cellCount: 4, secondPair } };
    if (!bySex) return { ...common, page, quote, rates };
    const rider = entry.rider?.rows[age];
    if (!rider || rider[0] !== 2) return null;
    const riderRates = values(rider[1].trim().split(/\s+/));
    if (!riderRates) return null;
    return { ...common, page, quote, rates, policyForm: "basic" as const,
      riderAnchor: { ...common, page: rider[0], quote: rider[1], rates: riderRates, policyForm: "rider" as const } };
  }
  if (entry.format === "sex-age-pair-panels") {
    // China Life: three age/price pairs for men, then the same ages for women.
    // The last two lines have no third age, so the female offset changes.
    const left = age % 34;
    const half = left < 32 ? 6 : 4;
    const firstCell = 2 * Math.floor(age / 34);
    const secondPair = firstCell + half;
    const amount = monthly ? /^[1-9]\d{0,3}(,\d{3})*(?:\.\d{1,2})?$/ : /^[1-9]\d{0,2}(,\d{3})*$/;
    if (proof.period !== "annual" || age > 99 || index || entry.lastApplicationAge !== 80 ||
        page !== (issuer ? issuerMonthPages[cert] : monthly ? 2 : 1) || columns.length !== half * 2) return null;
    for (let i = 0; i < half; i += 2) {
      const label = left + 34 * (i / 2);
      if (columns[i] !== String(label) + (label > 80 ? "*" : "") || columns[i + half] !== columns[i] ||
          !amount.test(columns[i + 1]) || !amount.test(columns[i + half + 1])) return null;
    }
    return { ...entry, page, quote, ageLabel: String(age), bySex: true, renewalOnly: age > 80,
      selection: { firstCell, cellCount: 4, secondPair },
      rates: [symbol + columns[firstCell + 1], symbol + columns[secondPair + 1]] };
  }
  if (pairedPeriods) {
    // Bupa prints two ages side-by-side for each payment period. PDF.js reads
    // amount before age. Keep the complete line for disambiguating repeated rates.
    const bands = entryGroups(proof);
    const last = index ? bands[index - 1]?.lastEntry : bands.length ? bands[0].start - 1 :
      proof.renewalOnly ? Infinity : proof.lastApplicationAge;
    const right = cohort.rightFrom;
    if (proof.period !== "annual" || last == null || (!proof.renewalOnly && !Number.isInteger(last)) || !right || right <= cohort.start ||
        page !== index + 1) return null;
    const gap = right - cohort.start;
    const leftAge = rowAge >= right ? rowAge - gap : rowAge;
    if (leftAge < cohort.start || leftAge >= right) return null;
    // An odd number of ages leaves the last left-hand entry on its own.
    const end = cohort.finalAgePlus;
    if (end != null && end !== cohort.start + cohort.rows.length - 1) return null;
    const single = end === right + gap - 2 && leftAge === right - 1;
    const width = single ? 2 : 4;
    if (columns.length !== width * 2) return null;
    for (let i = 0; i < columns.length; i += 2) {
      const expected = leftAge + (i % width ? gap : 0);
      if (!/^\d{1,3}(?:,\d{3})*\.\d{2}$/.test(columns[i]) ||
          columns[i + 1] !== String(expected) + (expected === end ? "+" : "") + (expected > last ? "*" : "")) return null;
    }
    const firstCell = (monthly ? width : 0) + (rowAge >= right ? 2 : 0);
    return { ...entry, page, quote, ageLabel: String(rowAge) + (rowAge === end ? "+" : ""),
      renewalOnly: proof.renewalOnly || (!bands.length && age > last), rates: [symbol + columns[firstCell]],
      selection: { firstCell, cellCount: 2 } };
  }
  if (entry.format === "attained-sex-annual-monthly") {
    // Well Link: one row per attained age, grouped by frequency first.
    // The last two cells are monthly premiums, NOT rider premiums.
    const standard = cert === "S00040-01-000-02";
    if ((!standard && !/^F00042-0[123]-000-02$/.test(cert)) || index || monthly ||
        entry.period !== "annual" || entry.currency !== "HKD" || entry.start !== 0 ||
        entry.rows.length !== 100 || entry.lastApplicationAge !== 80 || entry.policyForm !== "basic" ||
        entry.effectiveDate !== (standard ? "2019-10-31" : "2020-02") || page !== (age <= 60 ? 1 : 2) ||
        columns.length !== 5 || columns[0] !== String(age) + (age > 80 ? "*" : "") ||
        !columns.slice(1).every(s => /^\d{1,3}(,\d{3})*\.\d{2}$/.test(s))) return null;
    return { ...entry, page, quote, ageLabel: String(age), bySex: true, renewalOnly: age > 80,
      rates: [symbol + columns[1], symbol + columns[2]], monthlyRates: [symbol + columns[3], symbol + columns[4]] };
  }
  if (entry.format === "age-annual-monthly-by-sex") {
    // S00012 prints male annual/monthly, THEN female annual/monthly.
    // The infant footnote is a separate PDF text object.
    const label = columns.splice(0, age === 0 ? 2 : 1).join("");
    if (cert !== "S00012-01-000-03" || entry.lastApplicationAge !== 80 || entry.period !== "annual" || label !== (age === 0 ? "0#" : String(age) + (age > 80 ? "*" : "")) ||
        columns.length !== 4 || !columns.every(s => /^\d{1,3}(?:,\d{3})*$/.test(s))) return null;
    // Age 4 is also a suffix of 14 with identical amounts. Match the adjacent
    // half-row on the same baseline, selecting only the intended five cells.
    const right = age > 0 && age < 50 ? cohort?.rows[age + 50 - cohort.start] : undefined;
    if (age > 0 && age < 50 && (!right || right[0] !== page || parseInt(right[1], 10) !== age + 50)) return null;
    return { ...entry, page, quote: right ? quote + " " + right[1] : quote, ageLabel: String(age),
      selection: right ? { firstCell: 0, cellCount: 5 } : undefined, bySex: true, renewalOnly: age > 80,
      rates: [symbol + columns[0], symbol + columns[2]], monthlyRates: [symbol + columns[1], symbol + columns[3]] };
  }
  if (entry.format === "attained-annual-monthly") {
    // The three cells share a row. The first age label is "15日" (not age 15).
    const [label, annual, instalment] = columns;
    if (entry.period !== "annual" || index !== 0 || age > 99 || entry.start !== 0 ||
        entry.lastApplicationAge !== 80 || columns.length !== 3 ||
        label !== (age === 0 ? "15日" : String(age) + (age > 80 ? "*" : "")) ||
        ![annual, instalment].every(s => /^[1-9]\d{0,2}(?:,\d{3})*$/.test(s))) return null;
    // A search for 7 and its two rates also matches the suffix of the age-17
    // row. Disambiguate with the next age, highlighting only the requested row.
    const next = age === 7 ? entry.rows[age + 1] : undefined;
    if (age === 7 && (!next || next[0] !== page || next[1] !== "8 " + annual + " " + instalment)) return null;
    return { ...entry, page, quote: next ? quote + " " + next[1] : quote,
      ageLabel: String(age), renewalOnly: age > 80, rates: [symbol + annual], monthlyRate: symbol + instalment,
      selection: next ? { firstCell: 0, cellCount: 3 } : undefined };
  }
  if (entry.format === "entry-age-annual-monthly") {
    const [label, annual, monthly] = columns;
    const groups = entryGroups(entry);
    const lastEntry = index ? groups[index - 1]?.lastEntry : groups[0]?.start - 1;
    if (columns.length !== 3 || entry.period !== "annual" || !Number.isInteger(lastEntry) ||
        ![annual, monthly].every(s => /^(?:\d{1,3}(?:,\d{3})*|\d+)\.\d{2}$/.test(s))) return null;
    const ageLabel = age === 99 ? "99+" : String(age);
    const expected = age === 0 ? "0(15daysafterbirth出生後15日)" : ageLabel + (age > lastEntry ? "*" : "");
    if (label !== expected) return null;
    return { ...entry, page, quote, ageLabel, rates: [symbol + annual], monthlyRate: symbol + monthly,
      selection: undefined };
  }
  if (entry.format === "bilingual-age-male-female") {
    // The two halves repeat the same age and amounts in English and Chinese.
    // Match the complete row, not an arbitrary occurrence of one translation.
    if (entry.period !== "annual") return null;
    const amount = "(\\d{1,3}(?:,\\d{3})*|\\d+)";
    if (age <= 1) {
      const infant = new RegExp("^15天-1歲 " + amount + " " + amount + "$").exec(columns.join(" "));
      if (!infant) return null;
      return { ...entry, page, quote, ageLabel: String(age), selection: undefined, bySex: true,
        rates: [symbol + infant[1], symbol + infant[2]] };
    }
    const [label, male, female] = columns;
    if (columns.length !== 6 || !/^\d+\*?$/.test(label) || parseInt(label, 10) !== age ||
      !columns.slice(0, 3).every((value, i) => value === columns[i + 3]) ||
      ![male, female].every(value => new RegExp("^" + amount + "$").test(value))) return null;
    return { ...entry, page, quote, ageLabel: String(age), selection: { firstCell: 3, cellCount: 3 },
      renewalOnly: entry.renewalOnly || (entry.lastApplicationAge != null && age > entry.lastApplicationAge),
      bySex: true, rates: [symbol + male, symbol + female] };
  }
  if (cert === "S00022-01-000-02" && (entry.format !== "age-smoking-by-period" ||
      entry.lastApplicationAge !== 80 || entry.renewalOnly || age > 99)) return null;
  if (entry.format === "age-smoking-by-period" && age < 18) {
    const [label, male, female] = columns;
    if (entry.period !== "annual" || columns.length !== 9 ||
        label !== (age === 0 ? "0(15daysafterbirth出生後15日)" : String(age)) ||
        !columns.slice(1).every(value => /^(?:\d{1,3}(?:,\d{3})*|\d+)\.\d{2}$/.test(value))) return null;
    return { ...entry, page, quote, ageLabel: String(age), bySex: true,
      selection: { firstCell: 0, cellCount: 3, visualRow: true as const }, rates: [symbol + male, symbol + female] };
  }
  if (entry.format === "monthly-smoking-age-last") {
    // The visual age is on the left; the PDF text stream puts it after all four prices.
    const [male, maleSmoker, female, femaleSmoker, label] = columns;
    if (entry.period !== "monthly" || columns.length !== 5 || label !== String(age) + (age === 120 ? "+*" : age >= 81 ? "*" : "") ||
        !columns.slice(0, 4).every(value => /^(?:\d{1,3}(?:,\d{3})*|\d+)\.\d{2}$/.test(value))) return null;
    return { ...entry, page, quote, ageLabel: label.replace("*", ""), selection: undefined, bySex: true,
      renewalOnly: age > 80, rates: [symbol + male, symbol + female], smokerRates: [symbol + maleSmoker, symbol + femaleSmoker] };
  }
  if (entry.format === "age-male-ns-s-female-ns-s" || entry.format === "age-smoking-by-period") {
    if (entry.format === "age-smoking-by-period" && (entry.period !== "annual" ||
        columns[0].endsWith("*") !== (age >= 81))) return null;
    // Four columns, not two plans. A dash in the smoker columns is not a free rate.
    const [label, male, maleSmoker, female, femaleSmoker] = columns;
    const amount = (s: string) => /^(?:\d{1,3}(?:,\d{3})*|\d+)(?:\.\d{1,2})?$/.test(s);
    // S00016 labels the 15-day infant band with a caret and marks only renewals with an asterisk.
    // The asterisk on Avo's third page also controls renewal-only eligibility.
    // An earlier snapshot had the explanatory scope but no machine-readable age.
    if (cert === "S00043-01-000-01" && (entry.format !== "age-male-ns-s-female-ns-s" ||
        entry.period !== "annual" || entry.currency !== "HKD" || entry.lastApplicationAge !== 80 ||
        label !== String(age) + (age > 80 ? "*" : "") ||
        (maleSmoker === "-") !== (age < 18) || (femaleSmoker === "-") !== (age < 18))) return null;
    const markedSchedule = cert === "S00016-01-000-02";
    const ageMatches = markedSchedule
      ? label === (age === 0 ? "0^" : String(age) + (age >= 81 ? "*" : ""))
      : /^\d+\*?$/.test(label) && parseInt(label, 10) === age;
    if (columns.length !== 5 || !ageMatches ||
        !amount(male) || !amount(female) ||
        !(maleSmoker === "-" && femaleSmoker === "-" || amount(maleSmoker) && amount(femaleSmoker))) return null;
    return { ...entry, page, quote, ageLabel: String(age), selection: undefined, bySex: true,
      renewalOnly: !!proof.renewalOnly || (proof.lastApplicationAge !== undefined && age > proof.lastApplicationAge),
      rates: [symbol + male, symbol + female],
      smokerRates: maleSmoker === "-" ? null : [symbol + maleSmoker, symbol + femaleSmoker] };
  }
  if (entry.format === "age-male-female" || entry.format === "male-age-female-left") {
    if (entry.format === "age-male-female" && age <= 1 && entry.period === "annual" &&
        columns.length === 9 && columns.slice(0, 7).join(" ") === "15 天 days - 1 歲 aged") {
      // One shared infant row in F00028, not a numeric age of 15.
      columns.splice(0, 7, String(age));
    }
    // Visual columns are age / male / female. On the left half of certain
    // tables the PDF text objects are stored in male / age / female order.
    const [label] = columns.splice(entry.format === "male-age-female-left" && age < (cohort?.rightFrom ?? 50) ? 1 : 0, 1);
    const values = columns;
    if (!/^\d+\+?\*?$/.test(label) || parseInt(label, 10) !== age || values.length !== 2 ||
        !values.every(s => /^(?:\d{1,3}(?:,\d{3})*|\d+)(?:\.\d{1,2})?$/.test(s))) return null;
    // Short child rows such as “0 838 737” cannot safely anchor a page by
    // themselves. Bind the immediately following printed row on that page
    // as context only. Never quote its rates or weaken the matcher threshold.
    const rate = { ...entry, page, quote, ageLabel: label.replace("*", ""), bySex: true,
      renewalOnly: entry.renewalOnly || (entry.lastApplicationAge != null && age > entry.lastApplicationAge),
      rates: values.map(s => symbol + s) };
    if (monthly && entry.format === "age-male-female" && quote.replace(/\s+/g, "").length < 8) {
      // A two-panel sheet can print 0 and 50 on the same line. Only
      // use that right-hand context when the reviewed monthly table
      // explicitly declares its split. Never assume it from the price.
      const split = proof.monthly?.rightFrom;
      if (split != null && (!Number.isInteger(split) || split <= entry.start || age >= split)) return null;
      const adjacent = split != null ? age - entry.start + split : age + 1;
      const next = cohort?.rows[adjacent - cohort.start];
      if (!next || next[0] !== page || !next[1]) return null;
      const context = next[1].trim().split(/\s+/);
      if (context.length !== 3 || context[0] !== String(adjacent) ||
          !context.slice(1).every(n => /^\d{1,3}(?:,\d{3})*$/.test(n))) return null;
      return { ...rate, quote: quote + " " + next[1], selection: { firstCell: 0, cellCount: 3 } };
    }
    return { ...rate, selection: undefined };
  }
  if (entry.format === "age-annual-semiannual-quarterly-monthly") {
    const [label, annual] = columns;
    if (entry.period !== "annual" || columns.length !== 5 ||
        !/^\d+\+?\*?$/.test(label) || parseInt(label, 10) !== age ||
        !columns.slice(1).every(value => /^(?:\d{1,3}(?:,\d{3})*|\d+)(?:\.\d\d)?$/.test(value))) return null;
    return { ...entry, page, quote, ageLabel: label.replace("*", ""), rates: [symbol + annual],
      selection: { firstCell: 0, cellCount: 2 } };
  }
  if (entry.format === "monthly-pairs-age-last") {
    // Pink: three side-by-side age bands starting at 0, 51 and 102.
    // Only ages 0–18 share their line with the 102–120+ column.
    const left = age % 51;
    const firstCell = 2 * Math.floor(age / 51);
    const expected = left <= 18 ? [left, left + 51, left + 102] : [left, left + 51];
    if (entry.period !== "monthly" || age > 120 || columns.length !== expected.length * 2 ||
        expected.some((a, i) => columns[2*i+1] !== String(a) + (a === 120 ? "+*" : a >= 81 ? "*" : "") ||
          !/^\d{1,3}(?:,\d{3})*\.\d{2}$/.test(columns[2*i]))) return null;
    return { ...entry, page, quote, ageLabel: columns[firstCell+1].replace("*", ""),
      renewalOnly: age > 80, rates: [symbol + columns[firstCell]], selection: { firstCell, cellCount: 2 } };
  }
  if (entry.format === "two-ages-one-rate") {
    // Two age/price pairs printed on the same line, not male/female or
    // basic/rider columns. Require both ages and highlight only one pair.
    const firstCell = age < 50 ? 0 : 2;
    const last = entry.lastApplicationAge;
    const secondAge = age % 50 + 50;
    if (entry.period !== "annual" || columns.length !== 4 || last == null || age > 99 ||
        columns[0] !== String(age % 50) || columns[2] !== String(secondAge) + (secondAge > last ? "*" : "") ||
        ![columns[1], columns[3]].every(value => /^(?:\d{1,3}(?:,\d{3})*|\d+)(?:\.\d{1,2})?$/.test(value))) return null;
    return { ...entry, page, quote, ageLabel: columns[firstCell].replace("*", ""), renewalOnly: !!entry.renewalOnly || age > last,
      rates: [symbol + columns[firstCell + 1]], selection: { firstCell, cellCount: 2 } };
  }
  if (entry.format === "aia-renewal" || entry.format === "annual-semiannual-pairs") {
    // First half annual; second half semi-annual. The last line of an odd
    // cohort can consist of just one age repeated for both frequencies.
    const start = cohort?.start ?? entry.start;
    const split = cohort?.rightFrom ?? 50;
    const firstCell = age < split ? 0 : 2;
    const ageLabel = columns[firstCell + 1];
    const lastLeft = entry.format === "annual-semiannual-pairs" && age === split - 1 &&
      (cohort?.rows.length ?? 0) === 2 * (split - start) - 1;
    const expected = lastLeft ? [age] : [age < split ? age : age - split + start, age < split ? age + split - start : age];
    if (entry.period !== "annual" || columns.length !== 4 * expected.length ||
        !columns.every((value, i) => i % 2 === 0
          ? /^\d{1,3}(?:,\d{3})*\.\d\d$/.test(value)
          : /^\d+\+?\*?$/.test(value) && parseInt(value, 10) === expected[Math.floor(i / 2) % expected.length])) return null;
    return { ...entry, page, quote, ageLabel: ageLabel.replace("*", ""),
      rates: [symbol + columns[firstCell]], selection: { firstCell, cellCount: 2 } };
  }
  const ageIndex = entry.format === "aia-basic-rider" || entry.format === "basic-rider-age-last" ? 4
    : entry.format === "age-basic-rider" ? 0
    : entry.format === "aia-pair" ? (age < 50 ? 1 : 0) : -1;
  let rates: string[] | null = null;
  let ageLabel = String(age);
  if (ageIndex !== -1) {
    const [label] = columns.splice(ageIndex, 1);
    if (!/^\d+\+?\*?$/.test(label) || parseInt(label, 10) !== age ||
        columns.length !== (entry.format === "aia-pair" ? 2 : 4) ||
        !columns.every(s => /^\d{1,3}(?:,\d{3})*\.\d\d$/.test(s))) return null;
    rates = columns.map(s => symbol + s);
    ageLabel = label.replace("*", "");
  }
  return { ...entry, page, quote, rates, ageLabel, selection: undefined,
    renewalOnly: entry.renewalOnly || (entry.lastApplicationAge != null && age > entry.lastApplicationAge) };
}
