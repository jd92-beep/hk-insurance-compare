import type { Product } from "../types/insurance";
import { parseProductPlanTiers, type PlanTierItem } from "../components/product/plan-parser.ts";

export type ScopedPlanText = { kind: "tier" | "shared"; text: string };
type Field = "coverage" | "premium" | "term";

const contextOnly = /^(?:自選|另設|同系列另有|同系列其他|其他(?:相關|危疾)|附加保障|官方名單|職業類別\d+[:：]|計劃\s*[A-Z\d]+(?:及|或)\s*[A-Z\d]+可加購)/i;

/** Entries representing a plan rather than channel, route, optional add-on or registry context. */
export function comparableTiers(product: Product): PlanTierItem[] {
  return parseProductPlanTiers(product).filter(tier => {
    const main = tier.fullName.split(/[（(]/, 1)[0].trim();
    return !!main && !contextOnly.test(main) && !/[\uFF0F/、；;]/.test(main);
  });
}

const normalize = (text: string) => text.normalize("NFKC").trim().replace(/\s+/g, " ");
function splitOutsideParentheses(text: string, delimiters: string): string[] {
  const parts: string[] = [];
  let current = "";
  let depth = 0;
  for (const character of text) {
    if (character === "(") depth++;
    if (character === ")") depth = Math.max(0, depth - 1);
    if (!depth && delimiters.includes(character)) {
      parts.push(current);
      current = "";
    } else {
      current += character;
    }
  }
  return [...parts, current];
}
const currency = "(?:HK\\$|HKD|US\\$|USD|CNY|RMB|港幣|港元|\\$)";
const amount = "(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?(?:[萬億])?";
const uncovered = "不適用|不承保|不保|未核實|待核實";
const valueLead = new RegExp(`^(?:${currency}\\s*\\d|\\d{1,3}[日天]\\s*${currency}|${amount}(?=\\s|$|[萬億元%/])|${uncovered}|無上限|不設限額|全數賠償|實際費用|按實際|只供|(?:每|最高|每日|每年|每宗|每次|每程|年繳|月繳|約|低至|自負額|不設)\\S)`, "i");
const amountToken = new RegExp(`^(${currency}\\s*)?(${amount}(?:%|元)?|不適用|不承保|不保)(?=\\s|$|\\(|起|[,.，。])`, "i");
const commonEnding = /^(?:受(?:保單|分項|條款|總限額|個別)|以(?:保單|官方|實際)|須|金額未包|保費(?:不含|未包)|[\d]+歲(?:或)?(?:以下|以上)(?:為相應|最高賠償額為所選)|隨行兒童一般為上述保障額|住院房間及膳食每日|適用住院或意外強制隔離條件|實際(?:保費|價格)|詳見|等候期)|^[(].*[)]$/;
const rowCondition = /^(?:受(?:保單|分項|條款|總限額)|[\d]+歲(?:或)?(?:以下|以上)(?:為相應|最高賠償額為所選)|隨行兒童一般為上述保障額|適用住院或意外強制隔離條件|實際保費及優惠以官方報價為準)/;
const allPlans = /(?:^(?:所有|全部|各個?|任何)\s*(?:計劃|級別)(?:均|皆|同樣|通用|\s*[:：])|(?:所有|全部)\s*(?:計劃|級別)(?:適用|相同|共用|\s*\))$)/;
const unknown = /未核實|待核實|未收錄|未提供|保費待查|請向保險公司|實時報價|即時報價/;
const premiumContext = /^(?:官方單張所列)?(?:個人)?(?:單次|全年)[^:/、HK$]{0,26}$/;
const coverageContext = /^(?:每年|每程|每宗事故|每保單年度|每日|每次|每宗|按年|按月|按日)$/;

function labelMap(tiers: readonly PlanTierItem[]) {
  const labels = new Map<string, string | null>();
  for (const tier of tiers) {
    const short = tier.name.split(/\s+(?=[A-Za-z])|[(（]/, 1)[0];
    const names = [tier.name, short, tier.fullName.split(/[（(]/, 1)[0], tier.code ?? ""];
    const alias = tier.name.match(/^(?:Plan\s*|計劃\s*)([A-Z]|\d{1,2})\b/i);
    if (alias) {
      names.push(`計劃 ${alias[1]}`, `計劃${alias[1]}`, `Plan ${alias[1]}`);
      if (/^[A-Z]$/i.test(alias[1])) names.push(alias[1]);
    }
    for (const name of [...names]) {
      const bare = name.trim().replace(/(?:計劃|保單|保險|保障)$/, "");
      if (bare !== name && /^[\u3400-\u9FFF]{2,}$/.test(bare)) names.push(bare);
    }
    for (const name of names) {
      const key = normalize(name).toLowerCase();
      if (!key) continue;
      labels.set(key, labels.has(key) && labels.get(key) !== tier.id ? null : tier.id);
    }
  }
  return labels;
}

function namedClause(text: string, labels: ReadonlyMap<string, string | null>) {
  const clause = text.replace(/^(?:(?:只|僅)(?:適用於|適用|限於|限)|自願醫保)\s*/, "");
  for (const [label, id] of labels) {
    if (!clause.toLowerCase().startsWith(label)) continue;
    let rest = clause.slice(label.length).trimStart();
    const cert = rest.match(/^([SF]\d{5})\s*:/i);
    if (cert && id && labels.get(cert[1].toLowerCase()) === id) rest = rest.slice(cert[1].length).trimStart();
    if (rest.startsWith(":") || valueLead.test(rest)) return { id, value: rest.replace(/^:\s*/, "") };
  }
  return null;
}

function labelledClauses(text: string, labels: ReadonlyMap<string, string | null>) {
  const pieces = splitOutsideParentheses(text, "/、").map(part => part.trim());
  const named = pieces.map(part => namedClause(part, labels));
  if (pieces.length > 1 && named.every(piece => piece !== null)) return named;
  const first = namedClause(text, labels);
  if (!first || pieces.slice(1).some(part => namedClause(part, labels))) return [];
  return [first];
}

function anotherPlanStarts(text: string, tierId: string, labels: ReadonlyMap<string, string | null>) {
  const clause = text.trim().replace(/^(?:只適用於|只限|不包括|除|另按)\s*/, "").toLowerCase();
  for (const [label, id] of labels) {
    if (id === tierId || !clause.startsWith(label)) continue;
    const rest = clause.slice(label.length).trimStart();
    if (!rest || /^[:及或與和]/.test(rest) || valueLead.test(rest)) return true;
  }
  return false;
}

function legendAtStart(text: string, labels: ReadonlyMap<string, string | null>, field: Field) {
  // Accept only an explicit, unique list of plan names and a following amount.
  // A slash anywhere else can be a trip type, date, unit or separate condition.
  const separator = text.indexOf(":");
  const money = text.search(new RegExp(`${currency}\\s*\\d`, "i"));
  const boundary = separator < 0 ? money : money >= 0 ? Math.min(separator, money) : separator;
  if (boundary <= 0) return null;
  const names = text.slice(0, boundary).split("/").map(name => name.trim().toLowerCase());
  if (names.length < 2) return null;
  let prefix: string | undefined;
  if (field === "premium" && !labels.has(names[0])) {
    for (const [label] of labels) {
      if (!names[0].endsWith(label)) continue;
      const context = names[0].slice(0, -label.length).trim();
      if (!premiumContext.test(context)) continue;
      prefix = context;
      names[0] = label;
      break;
    }
  }
  const ids = names.map(name => labels.get(name));
  return ids.every((id): id is string => !!id) && new Set(ids).size === ids.length
    ? { ids, tail: text.slice(boundary + Number(text[boundary] === ":")).trim(), prefix } : null;
}

function listValue(text: string, index: number, count: number) {
  const values = splitOutsideParentheses(text, "/").map(part => part.trim());
  if (values.length !== count) return null;
  const firstCurrency = new RegExp(currency, "i").exec(values[0]);
  const prefix = firstCurrency ? values[0].slice(0, firstCurrency.index).trim() : "";
  const first = firstCurrency ? values[0].slice(firstCurrency.index) : values[0];
  const tokens = [first, ...values.slice(1)].map(part => amountToken.exec(part));
  if (!tokens.every(token => token)) return null;
  const extras = [first, ...values.slice(1)].map((part, i) => part.slice(tokens[i]![0].length).trim());
  if (extras.slice(0, -1).some(Boolean)) return null;
  const suffix = extras[extras.length - 1];
  if (suffix && !/^(?:起(?:\s|$)|[(]|[,，.。])/.test(suffix)) return null;
  const value = tokens[index]!;
  const explicitCurrency = value[1] || tokens[0]![1] || "";
  const money = /^\d/.test(value[2]) ? explicitCurrency + value[2] : value[2];
  return [prefix, money, suffix].filter(Boolean).join(" ");
}

/** Scope only explicitly associated values; unlabelled amounts stay in the overview. */
export function scopePlanText(text: string, tier: PlanTierItem, tiers: readonly PlanTierItem[], field: Field = "coverage"): ScopedPlanText | null {
  if (!text?.trim() || /^\s*(?:未核實|待核實|未收錄|未提供)/.test(text)) return null;
  const labels = new Map([...labelMap(tiers)].sort(([a], [b]) => b.length - a.length));
  const chunks = splitOutsideParentheses(text.normalize("NFKC"), ";。\n").map(normalize).filter(Boolean);
  const parts: string[] = [];
  const shared: string[] = [];
  let inherited: string[] | undefined;
  let last: "tier" | "shared" | undefined;
  for (const chunk of chunks) {
    const context = chunk.match(/^([^:]+):\s*(.*)$/);
    const contextRule = field === "premium" ? premiumContext : coverageContext;
    const prefixed = context && contextRule.test(context[1]);
    const inlineTrip = field === "premium" && !prefixed && chunk.match(/^(單次|全年)\s*(.*)$/);
    const prefix = prefixed ? context[1] : inlineTrip ? inlineTrip[1] : "";
    const value = prefixed ? context[2] : inlineTrip ? inlineTrip[2] : chunk;
    const legend = legendAtStart(value, labels, field);
    if (legend) inherited = legend.ids;
    const ageSubrow = value.includes("/") && /^(?:年齡|年屆|\d+\s*(?:歲|歲至|至|日))/.test(value);
    if (inherited && (legend || ageSubrow)) {
      const position = inherited.indexOf(tier.id);
      const list = legend?.tail ?? value;
      const sameValue = legend && field !== "premium" && !list.includes("/") && valueLead.test(list) ? list : null;
      const scoped = position >= 0 ? sameValue ?? listValue(list, position, inherited.length) : null;
      if (scoped) {
        parts.push([prefix || legend?.prefix, scoped].filter(Boolean).join("："));
        last = "tier";
        continue;
      }
      last = undefined;
      inherited = undefined;
      if (legend) continue;
    }
    const named = labelledClauses(value, labels);
    if (named.length) {
      last = undefined;
      inherited = undefined;
      for (const clause of named) {
        if (clause.id !== tier.id || !clause.value || unknown.test(clause.value)) continue;
        const comma = [...clause.value.matchAll(/[,，]/g)].find(match =>
          anotherPlanStarts(clause.value.slice(match.index + 1), tier.id, labels));
        const own = (comma ? clause.value.slice(0, comma.index) : clause.value).trim();
        if (own.split(/[(]/).slice(1).some(part => anotherPlanStarts(part, tier.id, labels))) continue;
        parts.push(prefix && !/^(?:不適用|不保|不承保)$/.test(own) ? `${prefix}：${own}` : own);
        last = "tier";
      }
      continue;
    }
    const foreignQualifier = chunk.split(/[(,，]/).slice(1).some(part => anotherPlanStarts(part, tier.id, labels));
    const explicitlyShared = allPlans.test(chunk) || (tiers.length === 2 && /兩個計劃均適用/.test(chunk));
    if (field !== "premium" && explicitlyShared && !unknown.test(chunk) && !foreignQualifier) {
      shared.push(chunk);
      last = "shared";
    } else if (!foreignQualifier && (last && commonEnding.test(chunk) || parts.length && rowCondition.test(chunk))) {
      (last === "shared" ? shared : parts).push(chunk);
    } else {
      last = undefined;
    }
    inherited = undefined;
  }
  if (parts.length) return { kind: "tier", text: [...new Set([...parts, ...shared])].join("；") };
  return shared.length ? { kind: "shared", text: [...new Set(shared)].join("；") } : null;
}
