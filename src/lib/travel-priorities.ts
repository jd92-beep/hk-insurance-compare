import type { Product } from "../types/insurance";

export const tripLabels = { all: "未決定", single: "單次旅程", annual: "全年多次旅程" };
export const regionLabels = { all: "全部地區", asia: "亞洲", worldwide: "全球", gba: "大灣區" };

export const travelTopics = [
  { id: "medical", label: "海外醫療", concern: "外地病咗，要睇醫生", words: ["海外醫療", "醫療費用", "醫療及相關費用"], question: "海外睇急症要先墊支嗎？門診同住院各有咩限額？" },
  { id: "delay", label: "航班延誤", concern: "班機延誤，打亂行程", words: ["航班延誤", "旅程延誤", "旅程及行李延誤", "行程延誤"], question: "要延誤幾耐、由咩原因引致先可以申請？需要航空公司提供咩證明？" },
  { id: "baggage", label: "行李遺失", concern: "寄艙行李唔見咗", words: ["行李遺失", "行李損失", "遺失行李", "行李及個人", "行李損毀或遺失", "行李及隨身"], question: "行李遺失每件賠償上限係幾多？幾耐內要報失？" },
  { id: "cancel", label: "取消旅程", concern: "出發前要取消行程", words: ["取消旅程", "旅程取消", "取消行程", "行程取消", "旅程取消或縮短"], question: "邊啲原因可以取消旅程？已付款但退唔到嘅費用點計？" },
  { id: "ski", label: "滑雪", concern: "滑雪受傷，要人救援", words: ["滑雪", "冬季運動"], question: "我參加嘅滑雪活動、場地同救援費用有咩限制？" },
  { id: "rental", label: "租車自負額", concern: "租車撞花，要畀自負額", words: ["租車自負額", "租賃車輛自負額", "租車自駕遊自負額"], question: "租車自負額有咩上限？對車種同租車保險有咩要求？" },
] as const;

export type TravelTopic = typeof travelTopics[number];
export type TopicId = TravelTopic["id"];
export interface Priorities { selected: TopicId[]; required: TopicId[] }
export const emptyPriorities: Priorities = { selected: [], required: [] };

export function readPriorities(params: URLSearchParams): Priorities {
  const focus = params.get("focus")?.split(",") ?? [];
  const must = params.get("must")?.split(",") ?? [];
  const selected = travelTopics.map(topic => topic.id).filter(id => focus.includes(id));
  return { selected, required: selected.filter(id => must.includes(id)) };
}

export function writePriorities(params: URLSearchParams, priorities: Priorities) {
  for (const [key, ids] of [["focus", priorities.selected], ["must", priorities.required]] as const) {
    if (ids.length) params.set(key, ids.join(","));
    else params.delete(key);
  }
  return params;
}

// A bare comparison opened from the tray or navigation inherits this tab's last travel search.
// Explicit comparison links get their own preferences from the URL.
const sessionKey = "ic-travel-priorities";
export function rememberPriorities(p: Priorities) {
  try { sessionStorage.setItem(sessionKey, writePriorities(new URLSearchParams(), p).toString()); } catch { /* URL navigation remains available. */ }
}
export function lastPriorities() {
  try { return readPriorities(new URLSearchParams(sessionStorage.getItem(sessionKey) ?? "")); } catch { return emptyPriorities; }
}

export function topicEvidence(product: Product, topic: TravelTopic) {
  const relevant = (text: string) => topic.words.some(word => text.includes(word));
  const rows = product.coverage.filter(row => relevant(row.item));
  const restrictions = product.exclusions.filter(relevant);
  const terms = product.key_terms.filter(relevant);
  // Only a sourced, unqualified whole-benefit exclusion for a single named tier may
  // remove a record. Mixed tiers, partial exclusions and absent rows stay visible.
  const excluded = product.plan_tiers.length === 1 && rows.length === 1 && terms.length === 0 && restrictions.length === 0 &&
    topic.words.some(word => rows[0].item === word) &&
    /^(不承保|不保障|不提供保障|不保)$/.test(rows[0].limit.trim()) &&
    !!rows[0].page && !!rows[0].source_url && !!rows[0].reviewed_at &&
    [rows[0].item + rows[0].limit.trim(), rows[0].limit.trim() + rows[0].item]
      .includes((rows[0].quote ?? "").replace(/[\s：:。]/g, ""));
  return { rows, restrictions, terms, excluded };
}

export function meetsTravelRequirements(product: Product, p: Priorities) {
  return !travelTopics.some(topic => p.required.includes(topic.id) && topicEvidence(product, topic).excluded);
}
