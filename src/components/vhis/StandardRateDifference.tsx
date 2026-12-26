import { money, standardDifference } from "@/lib/vhis-premium";

export function StandardRateDifference({ cert, age }: { cert: string; age: number }) {
  const diff = standardDifference(cert, age);
  if (!diff) return null;
  return <p className="mt-1 text-xs font-semibold leading-relaxed text-amber">
    {diff.sex === "male" ? "男" : "女"}{diff.frequency === "annual" ? "年繳" : "月繳"}：政府表 {money(diff.government, "HKD")}，
    <a href={diff.source} className="underline" target="_blank" rel="noopener noreferrer">保特手冊第 8 頁 {money(diff.company, "HKD")}</a>。
    兩表不符，請向保特確認。{diff.frequency === "annual" && "此金額不參與排序。"}
  </p>;
}
