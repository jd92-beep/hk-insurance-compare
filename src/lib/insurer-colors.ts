// UI accents, not official logo swatches. Related brands use different shades.
// One canonical key per company; never infer company identity from category.
const identities: [string, string, ...string[]][] = [
  ["AIA", "#D31145", "友邦", "友邦保險"],
  ["AIG", "#001871", "美亞保險"],
  ["AXA", "#00008F", "安盛", "安盛保險"],
  ["Allianz", "#075994", "安聯", "安聯保險"],
  ["Asia Insurance", "#006F70", "亞洲保險"],
  ["Avo", "#7CB305", "Avo 保險", "安我", "安我保險"],
  ["BOC Group Insurance", "#A60932", "boc group", "boc-group", "中銀集團", "中銀集團保險"],
  ["BOC Life", "#820F28", "中銀人壽"],
  ["Blue", "#008DFF", "Blue 保險"],
  ["Blue Cross", "#005596", "藍十字", "藍十字保險"],
  ["Bowtie", "#FF0068", "保泰", "保泰人壽"],
  ["Bupa", "#0079C8", "保柏", "保柏保險", "保柏（亞洲）"],
  ["China Life (Overseas)", "#009B63", "china life", "china-life", "中國人壽", "中國人壽（海外）"],
  ["China Taiping", "#008AC4", "中國太平", "中國太平保險"],
  ["China Taiping Life", "#69A63A", "中國太平人壽（香港）"],
  ["Chow Tai Fook Life", "#008F90", "周大福人壽"],
  ["Chubb", "#6E27C5", "安達", "安達保險"],
  ["Chubb Life", "#963FAD", "安達人壽", "安達人壽保險香港"],
  ["Cigna", "#0033FF", "信諾", "信諾環球"],
  ["Dah Sing", "#185A9D", "大新", "大新保險"],
  ["DirectAsia", "#E54736", "豐亞保險", "豐亞保險（香港）有限公司", "Direct Asia Insurance (Hong Kong) Limited"],
  ["FWD", "#E87722", "富衛", "富衛人壽", "富衛保險", "富衛金融代理（保特承保）"],
  ["Generali", "#C21B17", "忠意保險", "忠意人壽（香港）", "忠意人壽（香港）有限公司"],
  ["HSBC", "#DB0011", "滙豐", "滙豐保險", "滙豐銀行"],
  ["HSBC Life", "#990014", "滙豐人壽"],
  ["Hang Seng", "#008945", "恒生", "恒生保險", "恒生銀行"],
  ["Hong Kong Life", "#C91F66", "香港人壽"],
  ["Liberty", "#F5CA12", "利寶國際保險"],
  ["MSIG", "#253D71", "三井住友保險"],
  ["Manulife", "#00AA59", "宏利", "宏利人壽", "宏利保險"],
  ["OneDegree", "#00B394", "OneDegree 保險"],
  ["Prudential", "#ED1A2D", "保誠", "保誠保險"],
  ["QBE", "#0064C1", "昆士蘭保險"],
  ["Starr", "#06325E", "Starr 保險", "司達保險", "Starr International Insurance (Asia) Limited"],
  ["Sun Life", "#F1B500", "永明", "永明金融", "香港永明金融"],
  ["Well Link Life", "#156EA4", "立橋人壽"],
  ["YF Life", "#004B87", "萬通", "萬通保險"],
  ["ZA Insure", "#00CF9A", "眾安人壽"],
  ["Zurich", "#2167AE", "蘇黎世", "蘇黎世保險", "蘇黎世人壽保險（香港）", "蘇黎世人壽保險（香港）有限公司"],
  ["bolttech", "#34C8D2", "保特保險"],
];

const normalize = (name: string) => name.trim().toLowerCase().replaceAll("-", " ");
export const INSURER_BRAND_COLORS: Record<string, string> = Object.fromEntries(
  identities.flatMap(([name, color, ...aliases]) =>
    [name, ...aliases].map(key => [normalize(key), color])),
);

export function getInsurerColor(insurer: string): string {
  const key = normalize(insurer || "");
  return Object.hasOwn(INSURER_BRAND_COLORS, key) ? INSURER_BRAND_COLORS[key] : "#0E7C66";
}
