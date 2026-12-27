import type { Product } from "../types/insurance.ts";
import { parseProductPlanTiers } from "../components/product/plan-parser.ts";

type TierRow = { label: string; value: string; detail?: string };
type TierResult = { rows: TierRow[]; notes: string[]; independent?: true };
type PlanName = { alias: string; label: string };
type NamedValue = { label: string; value: string };

const scopeOnly = /^(?:自選|附加|額外保障|認可產品|可加購|家庭|單次|多次|全年|個人投保)/;
const optionClause = /^(?:自選|附加)(?:計劃|保障)/;
const explicitPlanCode = /^(?:計劃\s*[A-Z0-9一二三四]|Plan\s+[A-Z0-9])/i;
const regionOnly = /^(?:亞洲(?:及指定島嶼)?|全球|環球|大灣區|香港|中國內地|Worldwide|Asia)(?:保障|計劃)?$/i;
const clauseContext = /^(?:單次旅程|全年旅程|每保單年度|每年|每程|每日|每部|每次|每宗事故)$/;
const ageBand = /^\d+(?:日|歲)?\s*(?:至|–|—|-)\s*\d+歲$/;
const currency = "(?:HK\\$|HKD|USD|US\\$|港幣|港元|澳門幣|MOP|RMB|CNY|人民幣)";
const currencyAtStart = new RegExp(`^${currency}\\s*\\d`, "i");
const amount = "(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?(?:[萬億])?";
// A named tier may quote two complete age bands in the same sentence.
// Require both labels and currencies; never split a general condition at a comma.
const twoAgeBands = new RegExp(
  String.raw`^(\d+(?:日|歲)?至\d+歲)\s*(${currency}${amount})，\s*(\d+(?:日|歲)?至\d+歲)\s*(${currency}${amount})$`,
  "i",
);
const exclusion = "不適用|不承保|不保|不包括|無保障";
const amountAtStart = new RegExp(`^(${currency}\\s*)?(${amount}(?:%|元)?|${exclusion})(?!\\d|[.,]\\d)`, "i");
const moneyAtStart = new RegExp(`^(?:屬|每(?:保單年度|保險期|宗事故|[年日天週次宗程台部人]|[0-9]+小時)|最高|上限|總額|合計|各|均|為)*\\s*${currency}\\s*\\d`, "i");
const wordingAtStart = /^(?:不適用|不承保|不保(?=$|[，,（(：:]|這)|不包括|無保障|無上限|不設(?:終身)?限額|全數(?:保障|支付|賠償)|實際費用)/;
const vectorPrefix = /^(?:(?:每(?:保單年度|年|日|次|宗|程|台|部|人)|最高|上限|總額|合計|各|均|分別為)\s*)+$/;
const vectorSuffix = /^[，,（(]/;
const slash = "／/";
const normalize = (text: string) => text.normalize("NFKC").trim().toLowerCase();

function outsideParts(text: string, delimiters: string): { text: string; separator: string }[] {
  let depth = 0;
  let start = 0;
  const parts: { text: string; separator: string }[] = [];
  for (let i = 0; i < text.length; i++) {
    const character = text[i];
    if ("（(［[「『".includes(character)) depth++;
    if ("）)］]」』".includes(character)) depth = Math.max(0, depth - 1);
    if (depth === 0 && delimiters.includes(character)) {
      parts.push({ text: text.slice(start, i), separator: character });
      start = i + 1;
    }
  }
  parts.push({ text: text.slice(start), separator: "" });
  return parts;
}

function knownNames(product: Product): PlanName[] {
  const declared = (product.plan_tiers ?? []).flatMap(tier => {
    const scoped = tier.match(/^(?:單次|全年)旅程[:：]\s*(.+)$/);
    const names = scoped?.[1].split(/[／/]/).map(name => name.split(/[（(]/, 1)[0].trim());
    return names?.length && names.every(name => /^[\p{Script=Han}A-Za-z0-9 ]+計劃$/u.test(name)) ? names : [tier];
  });
  const owners = new Map<string, { label: string; index: number } | null>();
  for (const tier of parseProductPlanTiers({ ...product, plan_tiers: [...new Set(declared)] })) {
    const main = tier.fullName.split(/[（(]/, 1)[0].trim();
    if (!main || scopeOnly.test(main) || /[／/、；;：:]/.test(main) || regionOnly.test(main)) continue;

    const label = tier.name.match(/^(\p{Script=Han}+)\s+[A-Z]/u)?.[1] ?? tier.name.trim();
    const english = tier.fullName.match(/[（(]([A-Za-z][A-Za-z +'-]+)[）)]/)?.[1];
    const planCode = main.match(/^(?:計劃|plan)\s*([A-Z]|[0-9]{1,2})$/i)?.[1];
    const variants = [main, tier.name, label, label.split(/[（(]/, 1)[0].trim(), tier.code, english];
    if (planCode) variants.push(`計劃${planCode}`, `計劃 ${planCode}`, `Plan ${planCode}`);
    for (const variant of variants.filter((name): name is string => !!name)) {
      const bare = variant.replace(/計劃$/, "");
      const aliases = bare !== variant && !regionOnly.test(bare) ? [variant, bare] : [variant];
      for (const alias of aliases.map(normalize)) {
        if (!alias || regionOnly.test(alias)) continue;
        const previous = owners.get(alias);
        owners.set(alias, !owners.has(alias) || previous?.index === tier.index ? { label, index: tier.index } : null);
      }
    }
  }
  return [...owners.entries()].flatMap(([alias, plan]) => plan ? [{ alias, label: plan.label }] : [])
    .sort((a, b) => b.alias.length - a.alias.length);
}

function readName(text: string, names: readonly PlanName[]) {
  const normalized = text.normalize("NFKC").toLowerCase();
  const plan = names.find(({ alias }) => {
    if (!normalized.startsWith(alias)) return false;
    const tail = normalized.slice(alias.length);
    return !(/[a-z0-9]$/i.test(alias) && /^[a-z0-9]/i.test(tail)) || currencyAtStart.test(tail);
  });
  return plan ? { label: plan.label, tail: text.slice(plan.alias.length).trimStart() } : null;
}

function namedValue(text: string, names: readonly PlanName[]): NamedValue | null {
  const name = readName(text, names);
  if (!name) return null;
  const colon = /^[:：]/.test(name.tail);
  const value = (colon ? name.tail.slice(1) : name.tail).trimStart();
  if (!value || readName(value, names)) return null;
  if (colon || moneyAtStart.test(value) || wordingAtStart.test(value)) {
    return { label: name.label, value };
  }
  return null;
}

function namedParts(text: string, names: readonly PlanName[]) {
  const pieces = outsideParts(text, slash + "、，,");
  const first = namedValue(pieces[0].text.trim(), names);
  if (!first) return null;
  const rows = [first];
  const notes: string[] = [];
  let note: string | undefined;
  for (let i = 1; i < pieces.length; i++) {
    const part = pieces[i];
    const boundary = pieces[i - 1].separator;
    const next = namedValue(part.text.trimStart(), names);
    if (next) {
      if (note) notes.push(note);
      note = undefined;
      rows.push(next);
      continue;
    }
    if (note) {
      note += boundary + part.text;
      continue;
    }
    const piece = part.text.trimStart();
    if ((slash.includes(boundary) && (optionClause.test(piece) || explicitPlanCode.test(piece))) || /^(?:均為|各計劃均|兩個計劃均)/.test(piece)) {
      note = piece;
      continue;
    }
    const row = rows[rows.length - 1];
    row.value += boundary + part.text;
  }
  if (note) notes.push(note);
  if (rows.some(row => readName(row.value, names))) return null;
  return { rows: rows.map(row => ({ ...row, value: row.value.trimEnd() })), notes };
}

function orderedNames(text: string, names: readonly PlanName[]) {
  const labels: string[] = [];
  let tail = text;
  for (;;) {
    const result = readName(tail, names);
    if (!result || labels.includes(result.label)) return null;
    labels.push(result.label);
    tail = result.tail;
    if (!tail || !slash.includes(tail[0])) break;
    tail = tail.slice(1).trimStart();
  }
  const colon = /^[:：]/.test(tail);
  return labels.length > 1 ? { labels, tail: tail.replace(/^[:：]\s*/, ""), colon } : null;
}

function vectorValues(text: string, labels: readonly string[], shared: "inline" | "explicit" | "never") {
  const lead = text.match(new RegExp(currency, "i"));
  if (lead?.index === undefined) return null;
  const prefix = text.slice(0, lead.index).trim();
  if (prefix && !vectorPrefix.test(prefix) && !ageBand.test(prefix)) return null;

  const slots = outsideParts(text.slice(lead.index), slash).map(part => part.text.trim());
  // A single explicit amount is safely shared only with an explicit each/both marker.
  if (slots.length === 1 && (shared === "inline" || (shared === "explicit" && /[各均]/.test(prefix)))) {
    const value = slots[0].match(amountAtStart);
    const suffix = value && slots[0].slice(value[0].length).trim();
    if (value && (suffix === "" || (suffix && vectorSuffix.test(suffix)))) {
      return { values: labels.map(label => ({ label, value: text })), suffix: "" };
    }
  }
  if (slots.length !== labels.length) return null;

  const values: NamedValue[] = [];
  let suffix = "";
  let inheritsCurrency = false;
  const currencies = new Set<string>();
  for (const [i, slot] of slots.entries()) {
    const match = slot.match(amountAtStart);
    if (!match) return null;
    const rest = slot.slice(match[0].length).trim();
    if (rest && (i !== slots.length - 1 || !vectorSuffix.test(rest))) return null;
    if (rest) suffix = rest.replace(/^[，,]\s*/, "");
    const numeric = /^\d/.test(match[2]);
    if (numeric && match[2].endsWith("%")) return null;
    if (match[1]) currencies.add(normalize(match[1]));
    else if (numeric) inheritsCurrency = true;
    const value = numeric ? `${match[1] || lead[0]}${match[2]}` : match[2];
    values.push({ label: labels[i], value: prefix ? `${prefix} ${value}` : value });
  }
  if (inheritsCurrency && currencies.size > 1) return null;
  return { values, suffix };
}

/** Render explicit plan-value associations only. A null result keeps the entire unmodified summary in the comparison. */
export function explicitBenefitTiers(product: Product, text: string): TierResult | null {
  const optional = outpatientBenefitTiers(product, text);
  if (optional) return optional;
  const names = knownNames(product);
  if (new Set(names.map(name => name.label)).size < 2 || !text?.trim()) return null;
  const rows = new Map<string, TierRow>();
  const notes: string[] = [];
  let previousLegend: string[] | undefined;
  let tripScope = "";
  for (const part of outsideParts(text, "；;。\n")) {
    const chunk = part.text.trim();
    if (!chunk) continue;
    const context = chunk.match(/^([^：:]+)[：:]\s*(.+)$/);
    const scoped = context && clauseContext.test(context[1]);
    const inlineTrip = !scoped && chunk.match(/^(單次|全年)(?:旅程)?\s*(.+)$/);
    const inlineScope = inlineTrip && readName(inlineTrip[2], names);
    const content = scoped ? context[2] : inlineScope ? inlineTrip[2] : chunk;
    const heading = scoped ? context[1] : inlineScope ? `${inlineTrip[1]}旅程` : tripScope;
    const nextTripScope = part.separator === "。" ? "" : (/^(單次|全年)旅程$/.test(heading) ? heading : tripScope);
    const legend = orderedNames(content, names);
    const continuedAge = previousLegend && /^\d+(?:日|歲)?\s*(?:至|–|—|-)\s*\d+歲/.test(content);
    const expected = legend?.labels ?? (continuedAge ? previousLegend : undefined);
    const shared = legend ? (legend.colon ? "explicit" : "inline") : "never";
    const vector = expected ? vectorValues(legend?.tail ?? content, expected, shared) : null;

    // An explicit but misaligned list is kept whole rather than guessing a column order.
    if (expected && !vector) return null;
    previousLegend = vector ? expected : undefined;
    const named = !vector ? namedParts(content, names) : null;
    const values = vector?.values ?? named?.rows;
    tripScope = nextTripScope;
    if (!values) {
      notes.push(chunk);
      continue;
    }
    if (vector?.suffix) notes.push(vector.suffix);
    if (named) notes.push(...named.notes);
    for (const { label, value } of values) {
      const qualified = heading ? `${heading}：${value}` : value;
      const row = rows.get(label);
      if (!row) {
        const bands = qualified.match(twoAgeBands);
        rows.set(label, bands ? {
          label, value: `${bands[1]} ${bands[2]}`, detail: `${bands[3]} ${bands[4]}`,
        } : { label, value: qualified });
      } else if (continuedAge) {
        row.detail = row.detail ? `${row.detail}；${qualified}` : qualified;
      } else {
        // Without an explicit continuation context, two values for one plan may be different benefits.
        return null;
      }
    }
  }
  return rows.size >= 2 ? { rows: [...rows.values()], notes } : null;
}

// A member can choose the optional outpatient level independently of the
// inpatient room. Never infer the outpatient amount from the selected room.
export function outpatientBenefitTiers(product: Product, text: string): TierResult | null {
  if (product.id !== "topup-aia-extra-medic" || !text) return null;
  const list = text.normalize("NFKC").match(
    /^所有計劃均適用:只限另選門診,按門診級別一至四依次最高 ([\dHK$,/]+),賠償比率80%。(.+)$/u,
  );
  if (!list) return null;
  const values = list[1].split("/");
  if (values.length !== 4 || !values.every(v => /^HK\$[1-9]\d{0,2}(,\d{3})*$/.test(v))) return null;
  return {
    independent: true,
    rows: ["一", "二", "三", "四"].map((n, i) => ({ label: "附加門診" + n, value: values[i] })),
    notes: ["以上係另選門診嘅各級上限，賠償比率80%。" + list[2].replace(/,(?!\d{3})/g, "，")],
  };
}

/** Split only when the original text can be reconstructed. This keeps every
 * shared restriction alongside the corresponding amounts, even after scoping. */
export function plainBenefitTiers(product: Product, text: string, selected = false): TierResult | null {
  const levels = selected ? outpatientBenefitTiers(product, text) : explicitBenefitTiers(product, text);
  if (!levels || levels.independent) return levels;
  if (levels.rows.some(row => row.detail)) return null;
  const exact = [" ", "："].some(separator => [
    ...levels.rows.map(row => row.label.split(/[（(]/, 1)[0] + separator + row.value),
    ...levels.notes,
  ].join("；") === text.replace(/。$/u, ""));
  if (!exact) return null;
  if (!text.endsWith("。") || !levels.notes.length) return levels;
  return { ...levels, notes: levels.notes.map((n, i) => i + 1 === levels.notes.length ? n + "。" : n) };
}

/** A compact row per level, never a positional join of differently named plans.
 * Retain the notes and evidence link for each separate column. */
export function alignedBenefitAmounts(
  product: Product,
  points: readonly { label: string; text: string; evidenceLink?: string }[],
  selected?: string,
) {
  const labels = product.plan_tiers ?? [];
  if (points.length < 2 || labels.length < 2 || new Set(labels).size !== labels.length) return null;
  const columns: { label: string; href: string; notes: string[]; tiers: TierRow[] }[] = [];
  for (const point of points) {
    if (!point.evidenceLink) return null;
    const levels = plainBenefitTiers(product, point.text);
    if (!levels || levels.independent || levels.rows.length !== labels.length ||
      levels.rows.some((r, i) => r.label !== labels[i] || !/^HK\$\d{1,3}(?:,\d{3})*$/.test(r.value))) return null;
    columns.push({ label: point.label, href: point.evidenceLink, notes: levels.notes, tiers: levels.rows });
  }
  const rows = labels.flatMap((label, i) => selected && label !== selected
    ? [] : [{ label, amounts: columns.map(c => c.tiers[i].value) }]);
  return rows.length ? { columns, rows } : null;
}
