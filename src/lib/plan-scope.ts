import { parseProductPlanTiers, type PlanHeadings, type PlanTierItem } from "../components/product/plan-parser.ts";

export type ScopedPlanText = { kind: "tier" | "shared"; text: string };
type Field = "coverage" | "premium" | "premium-note" | "term";

const contextOnly = /^(?:自選|另設|同系列另有|同系列其他|其他(?:相關|危疾)|附加保障|官方名單|職業類別\d+[:：]|計劃\s*[A-Z\d]+(?:及|或)\s*[A-Z\d]+可加購)/i;

/** Entries representing a plan rather than channel, route, optional add-on or registry context. */
export function comparableTiers(product: PlanHeadings): PlanTierItem[] {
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
const excludedTierValue = /^(?:不適用|不保|不承保|不包括)$/;
const uncovered = "不適用|不承保|不保|未核實|待核實";
const valueLead = new RegExp(`^(?:${currency}\\s*\\d|\\d{1,3}[日天]\\s*${currency}|${amount}(?=\\s|$|[萬億元%/])|${uncovered}|無上限|不設限額|全數賠償|實際費用|按實際|只供|(?:每|最高|每日|每年|每宗|每次|每程|年繳|月繳|約|低至|自負額|不設)\\S)`, "i");
const amountToken = new RegExp(`^(${currency}\\s*)?(${amount}(?:%|元)?|不適用|不承保|不保)(?=\\s|$|\\(|起|[,.，。])`, "i");
const commonEnding = /^(?:受(?:保單|分項|條款|總限額|個別)|以(?:保單|官方|實際)|須|附加契約未計基本保單保費|金額未包|保費(?:不含|未包)|[\d]+歲(?:或)?(?:以下|以上)(?:為相應|最高賠償額為所選)|隨行兒童一般為上述保障額|住院房間及膳食每日|適用住院或意外強制隔離條件|實際(?:保費|價格)|詳見|等候期)|^[(].*[)]$/;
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
    // Different issuers can share a VHIS name; only bind the exact name + base
    // from a registered tier, never a foreign or unqualified duplicate name.
    if (tier.isVhis && tier.code) {
      const officialName = tier.fullName.split(/[：:]/, 1)[0].trim();
      if (officialName) {
        names.push(`${officialName} ${tier.code}`);
        // The directory can append renewal status to a registered title.
        // A clause without that badge must still name the same certificate.
        const title = normalize(officialName)
          .replace(/\(只供現有保單續保\)$/, "")
          .replace(/\(認可編號\s*([SF]\d{5})\)$/, (suffix, code: string) => code === tier.code ? "" : suffix)
          .trim();
        if (title && title !== normalize(officialName)) names.push(`${title} ${tier.code}`);
      }
    }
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

// A semicolon need not end the preceding eligibility condition. Recognize
// explicit limits, mutually exclusive options and threshold qualifications;
// a new label or standalone amount still starts a separate clause.
const restrictionLead = /^(?:不保|不包括|不承保|自負|除外|須|必須|逾期|該(?:較低|分項|每年)?限額|同一(?:事故|原因|事件)|剛好\d+小時|與[^:;。]{1,20}二選一)/;

// A full stop inside a labelled paragraph can introduce a sublimit or an
// exclusion. Keep that qualification with the paragraph, but never inherit
// a price, a new tier, or an amount on its own from a previous sentence.
function scopeClauses(text: string, labels: ReadonlyMap<string, string | null>, field: Field) {
  const chunks: string[] = [];
  const normalized = text.normalize("NFKC");
  // A fully qualified VHIS paragraph may use semicolons for renewal rules,
  // sublimits and exclusions. Apply the same continuation checks as after
  // a full stop, but never carry across a new certificate, tier or amount.
  const certificate = field !== "premium" && normalized.includes(";")
    ? normalized.match(/^[^:;\n]+ ([SF]\d{5}):/) : null;
  const id = certificate && labels.get(certificate[1].toLowerCase());
  const qualified = id && labels.get(certificate[0].slice(0, -1).toLowerCase()) === id;
  for (const block of splitOutsideParentheses(normalized, qualified ? "\n" : ";\n")) {
    let paragraph = false;
    for (const sentence of splitOutsideParentheses(block, qualified ? "。;" : "。").map(normalize).filter(Boolean)) {
      const named = namedClause(sentence, labels);
      const heading = sentence.includes(":") &&
        (allPlans.test(sentence) || sentence.startsWith("適用條件:") || !!named?.id);
      // A count of covered diseases is a qualifier, not a price or a bare benefit.
      const diseaseCount = /^\d{1,3}種(?:兒童)?疾病/.test(sentence);
      // A shared age-boundary warning can start with digits. Accept only
      // the definition pointer, never a new age-band payout or a free price.
      const ageBoundaryNote = field === "coverage" && /^適用條件:/.test(chunks.at(-1) ?? "") &&
        /^\d{1,3}(?:及|與)\d{1,3}歲分界見年齡定義(?:,須核對[中英]文保單)?$/.test(sentence);
      // Another cause under an explicit eligibility heading still qualifies
      // the same loss. Never promote an unrelated "另一計劃" or a new payout.
      const alternativeCause = field === "coverage" && /^適用條件:/.test(chunks.at(-1) ?? "") &&
        /^另一原因為/.test(sentence) && !/[$\d]|港[幣元]|計劃|級別|自選|另購|[金限]額/.test(sentence);
      const renewalAges = /^\d{1,3}(?:至|–|-)\d{1,3}歲只供續保/.test(sentence) ||
        // An age-based request window qualifies the preceding deductible
        // rule. Do not generalise this to arbitrary number-leading amounts.
        (field === "term" && /^\d{1,3}歲及其後每隔\d{1,2}歲,於該生日當日或緊接其後的續保日/.test(sentence));
      // In a VHIS restriction, “按標準計劃處理” names the basis of payment,
      // not a new plan. Mask only that phrase for the alias test, never in
      // the rendered clause. Any other named tier still breaks continuation.
      const labelText = field === "coverage" && sentence.startsWith("地域外非急症")
        ? sentence.replace("按標準計劃處理", "按此處理") : sentence;
      if (paragraph && !heading && !named &&
          !(qualified && (/[SF]\d{5}|計劃\s*[\dA-Z]/i.test(sentence) || valueLead.test(sentence))) &&
          (diseaseCount || renewalAges || ageBoundaryNote || alternativeCause || !/^(?:HK\$|US\$|HKD|USD|[$\d]|港[幣元]|另(?:一|有)|其他(?:計劃|級別)|自選(?:計劃|保障))/i.test(sentence)) &&
          !(/^只(?:限|適用)/.test(sentence) && [...labels.keys()].some(label =>
            label.length > 1 && sentence.toLowerCase().includes(label))) &&
          !sentence.includes(":") && !legendAtStart(sentence, labels, field) &&
          ![...labels.keys()].some(label => label.length > 1 && labelText.toLowerCase().includes(label))) {
        chunks[chunks.length - 1] += "。" + sentence;
      } else {
        chunks.push(sentence);
        paragraph = field !== "premium" && !excludedTierValue.test(named?.value ?? "") &&
          (heading || (restrictionLead.test(sentence) && /^適用條件:/.test(chunks.at(-2) ?? "")));
      }
    }
  }
  return chunks;
}

/** Scope only explicitly associated values; unlabelled amounts stay in the overview. */
export function scopePlanText(text: string, tier: PlanTierItem, tiers: readonly PlanTierItem[], field: Field = "coverage"): ScopedPlanText | null {
  if (!text?.trim() || /^\s*(?:未核實|待核實|未收錄|未提供)/.test(text)) return null;
  if (field === "premium-note") {
    // Explicitly labelled conditions may apply to a family of plans, but not a
    // separate buildings-only policy. Never treat these notes as sortable prices.
    const notes = splitOutsideParentheses(normalize(text), "。;").map(normalize).filter(Boolean);
    const noteLabels = new Map([...labelMap(tiers)].sort(([a], [b]) => b.length - a.length));
    if (notes.length && notes.every(note => /^(?:所有計劃均適用|計劃 ?[A-Z\d]+(?:、[A-Z\d]+)+):/.test(note) ||
        !!namedClause(note, noteLabels)?.id)) {
      const own = notes.flatMap(note => scopePlanText(note, tier, tiers, "term") ?? []);
      return own.length ? { kind: own.some(x => x.kind === "tier") ? "tier" : "shared",
        text: own.map(x => x.text).join("；") } : null;
    }
    return scopePlanText(text, tier, tiers, "premium");
  }
  const labels = new Map([...labelMap(tiers)].sort(([a], [b]) => b.length - a.length));
  // A role named in the body can be the *other party* to a lease. In a
  // single explicitly labelled household paragraph, e.g. "租客按金" must
  // not cut the landlord's conditions off or create a tenant benefit.
  if (field !== "premium" && tiers.length === 3 &&
      tiers.every(t => ["自住計劃", "租客計劃", "出租業主計劃"].includes(t.name)) &&
      ["自住計劃", "租客計劃", "出租業主計劃"].every(name => labels.get(name))) {
    const paragraph = text.match(/^(自住計劃|租客計劃|出租業主計劃|所有計劃均適用)[：:]([^：:\n]+)$/u);
    if (paragraph) {
      const [, role, body] = paragraph;
      const withoutParties = body.replace(/租客(?=責任|按金|一般不適用|身故|謀殺|欠租|一般不保|均死於|逾期利息|執行警察)|業主(?=直接收款)/gu, "");
      const mixed = /計劃|級別|自住|租客|業主|出租|租戶|方案/iu.test(withoutParties);
      const standalone = splitOutsideParentheses(normalize(body), "。;").slice(1)
        .some(part => valueLead.test(part.trim()) || /^(?:HKD?|USD?|[$\d]|港[幣元])/iu.test(part.trim()));
      if (!mixed && !standalone && !unknown.test(body)) {
        if (role === "所有計劃均適用") return { kind: "shared", text };
        return labels.get(role) === tier.id ? { kind: "tier", text: body } : null;
      }
    }
  }
  // In the featured single-trip row the trip type prefixes both named
  // amounts; the sentence after them is a condition, not a third amount.
  if (field === "coverage" && text.startsWith("單次旅程：")) {
    const single = text.match(/^單次旅程：標準計劃 (HK\$[\d,]+)；基本計劃 (HK\$[\d,]+)。(海外住院[^；。$]+。)$/);
    if (single && labels.get("標準計劃") && labels.get("基本計劃") &&
        labels.get("標準計劃") !== labels.get("基本計劃") && !/標準計劃|基本計劃/.test(single[3])) {
      const amount = labels.get("標準計劃") === tier.id ? single[1] : labels.get("基本計劃") === tier.id ? single[2] : null;
      return amount ? { kind: "tier", text: "單次旅程：" + amount + "。" + single[3] } : null;
    }
  }
  // One contract can explicitly cover several named plans. Never infer
  // membership from a range, or apply a series price to all those plans.
  if (field === "term" || field === "coverage") {
    const joint = normalize(text).match(/^共同條款\(([^():;]+)\):\s*([^;。]+)。?$/);
    if (joint) {
      const ids = joint[1].split("、").map(name => labels.get(name.trim().toLowerCase()));
      return ids.length > 1 && ids.every(Boolean) && new Set(ids).size === ids.length &&
        ids.includes(tier.id) && !unknown.test(joint[2]) && !/\/\s*(?:HK\$|US\$|\$)/i.test(joint[2]) &&
        !joint[2].split(/[,、/]/).some(part => namedClause(part.trim(), labels))
        ? { kind: "tier", text: joint[2] } : null;
    }
    // A malformed contract group must not fall through to individual clauses.
    if (normalize(text).startsWith("共同條款(")) return null;
  }
  // A condition can name a subset within a family, e.g. "系列+ 計劃 1、2、3".
  // Only accept an explicit, fully resolved list; never infer a range, or
  // spread an amount across plans in the premium or benefit tables.
  if (field === "term") {
    const group = normalize(text).match(/^((?:[^:;、]+ )?計劃 ?)([A-Z\d]+(?:、[A-Z\d]+)+):\s*([^;]+)$/);
    if (group) {
      const ids = group[2].split("、").map(code => labels.get((group[1] + code).toLowerCase()));
      return ids.every(Boolean) && new Set(ids).size === ids.length && ids.includes(tier.id) &&
        !unknown.test(group[3]) ? { kind: "tier", text: group[3] } : null;
    }
  }
  const chunks = scopeClauses(text, labels, field);
  const parts: string[] = [];
  const shared: string[] = [];
  let inherited: string[] | undefined;
  let last: "tier" | "shared" | undefined;
  let conditionContinuation = false;
  for (const chunk of chunks) {
    const context = chunk.match(/^([^:]+):\s*(.*)$/);
    const contextRule = field === "premium" ? premiumContext : coverageContext;
    // A full tier name such as 全年保障 is not a generic trip-type prefix.
    const namedPeriod = field === "premium" && context && tiers.some(t => normalize(t.name) === context[1]);
    const prefixed = context && !namedPeriod && contextRule.test(context[1]);
    const inlineTrip = field === "premium" && !prefixed && !namedPeriod && chunk.match(/^(單次|全年)\s*(.*)$/);
    const prefix = prefixed ? context[1] : inlineTrip ? inlineTrip[1] : "";
    const value = prefixed ? context[2] : inlineTrip ? inlineTrip[2] : chunk;
    const legend = legendAtStart(value, labels, field);
    if (legend) inherited = legend.ids;
    const ageSubrow = value.includes("/") && /^(?:年齡|年屆|\d+\s*(?:歲|歲至|至|日))/.test(value);
    if (inherited && (legend || ageSubrow)) {
      conditionContinuation = false;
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
      conditionContinuation = false;
      last = undefined;
      inherited = undefined;
      for (const clause of named) {
        if (clause.id !== tier.id || !clause.value || unknown.test(clause.value)) continue;
        const comma = [...clause.value.matchAll(/[,，]/g)].find(match =>
          anotherPlanStarts(clause.value.slice(match.index + 1), tier.id, labels));
        const own = (comma ? clause.value.slice(0, comma.index) : clause.value).trim();
        if (own.split(/[(]/).slice(1).some(part => anotherPlanStarts(part, tier.id, labels))) continue;
        parts.push(prefix && !excludedTierValue.test(own) ? `${prefix}：${own}` : own);
        last = "tier";
      }
      continue;
    }
    const foreignQualifier = chunk.split(/[(,，]/).slice(1).some(part => anotherPlanStarts(part, tier.id, labels));
    const explicitlyShared = allPlans.test(chunk) || (tiers.length === 2 && /兩個計劃均適用/.test(chunk));
    // A separately labelled qualification belongs to the preceding set of
    // amounts or terms. Don't attach it to a missing or excluded tier.
    if ((field === "coverage" || field === "term") && /^適用條件:/.test(chunk) && parts.length && !foreignQualifier &&
        !excludedTierValue.test(parts[parts.length - 1])) {
      parts.push(chunk);
      last = "tier";
      conditionContinuation = true;
      inherited = undefined;
      continue;
    }
    // Preserve an immediately following, explicitly worded restriction. Do
    // not infer a new plan, free-standing amount or optional product from it.
    // A named exclusion can explain whose warranty takes precedence
    // after a semicolon. It must qualify that same tier, not a new benefit.
    const warrantyExclusion = field === "term" && /不替代現有保養$/.test(parts.at(-1) ?? "") &&
      /保修優先.*保修期內不納入此項$/.test(chunk) && !/[$\d]|港[幣元]|計劃|級別/.test(chunk);
    if (last === "tier" && !foreignQualifier &&
        ((conditionContinuation && restrictionLead.test(chunk)) || warrantyExclusion) &&
        !chunk.includes(":") && !/(?:其他|另(?:有|設|購)|自選)(?:計劃|級別|保障)/.test(chunk) &&
        ![...labels.keys()].some(label => label.length > 1 && chunk.toLowerCase().includes(label))) {
      parts.push(chunk);
      inherited = undefined;
      continue;
    }
    conditionContinuation = false;
    if (field !== "premium" && explicitlyShared && !unknown.test(chunk) && !foreignQualifier) {
      shared.push(chunk);
      last = "shared";
    } else if (last === "shared" && !foreignQualifier &&
        !/^(?:HK\$|US\$|HKD|USD|[$\d]|港[幣元]|部分計劃|其他計劃|只限(?:部分|指定|特定)計劃|自選|另(?:有|設|購))/i.test(chunk) &&
        ![...labels.keys()].some(label => label.length > 1 && chunk.toLowerCase().includes(label))) {
      // Semicolons can continue an explicitly all-plan condition; keep the
      // qualification but never carry a new tier or standalone amount across.
      shared.push(chunk);
    } else if (!foreignQualifier && (last && commonEnding.test(chunk) || parts.length && rowCondition.test(chunk))) {
      (last === "shared" ? shared : parts).push(chunk);
    } else {
      last = undefined;
    }
    inherited = undefined;
  }
  // Unlike a labelled benefit row, a standalone term has no item heading:
  // a bare “不適用” would be a list entry with no identifiable subject.
  if (field === "term" && !shared.length && parts.every(part => excludedTierValue.test(part))) return null;
  if (parts.length) return { kind: "tier", text: [...new Set([...parts, ...shared])].join("；") };
  return shared.length ? { kind: "shared", text: [...new Set(shared)].join("；") } : null;
}

/** Whether a selected-tier summary can hide part of an explicitly shared or
 * mixed-tier statement. This is only a disclosure cue, never a price or claim. */
export function needsCrossTierOriginal(text: string, scoped: string | null | undefined, tiers: readonly PlanTierItem[], field: Field): boolean {
  if (!text?.trim() || tiers.length < 2) return false;
  const labels = new Map([...labelMap(tiers)].sort(([a], [b]) => b.length - a.length));
  const pieces = splitOutsideParentheses(normalize(text), ";。\n").map(normalize).filter(Boolean);
  const compact = (value: string) => normalize(value).toLowerCase().replace(/[\s;；。,:：()（）]/g, "");
  const visible = compact(scoped ?? "");
  if (field === "premium-note") {
    const named = pieces.map(piece => namedClause(piece, labels)?.id).filter(Boolean);
    if (new Set(named).size > 1 && pieces.some(piece => !namedClause(piece, labels) && !visible.includes(compact(piece)))) return true;
  }
  let shared = false;
  for (const piece of pieces) {
    if (allPlans.test(piece) || (tiers.length === 2 && /兩個計劃均適用/.test(piece)) ||
        ((field === "coverage" || field === "term") && /^適用條件:/.test(piece) &&
          !!scoped && !excludedTierValue.test(normalize(scoped)))) {
      shared = true;
      if (!visible.includes(compact(piece))) return true;
    } else if (namedClause(piece, labels)) {
      shared = false;
    } else if (shared && compact(piece).length >= 7 && !visible.includes(compact(piece))) {
      return true;
    }
  }
  return false;
}
