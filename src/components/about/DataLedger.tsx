import { useMemo } from "react";
import { Link } from "react-router";
import { useCategories, useInsuranceData } from "@/providers/InsuranceDataProvider";
import { CATEGORY_META, CATEGORY_ORDER } from "@/lib/categories";
import { cn } from "@/lib/utils";

interface LedgerRow {
  id: string;
  name: string;
  color: string;
  products: number;
  withPremium: number;
  insurers: number;
}

/** 資料未載入時唔顯示過期硬編碼統計；等 provider 有數據先計數。 */
const FALLBACK_ROWS: LedgerRow[] = [];

type StatusKind = "full" | "partial" | "quote";

function statusOf(row: LedgerRow): { kind: StatusKind; label: string } {
  if (row.withPremium >= row.products) return { kind: "full", label: "保費較齊" };
  if (row.withPremium <= 1) return { kind: "quote", label: "公開保費資料較少" };
  return { kind: "partial", label: "部分公開" };
}

const STATUS_CLASS: Record<StatusKind, string> = {
  full: "bg-jade-wash text-jade",
  partial: "bg-paper-3 text-ink",
  quote: "bg-amber-wash text-[#754400]",
};

export default function DataLedger() {
  const { directory: data, generatedAt } = useInsuranceData();
  const categories = useCategories();

  const rows = useMemo<LedgerRow[]>(() => {
    if (!data || categories.length === 0) return FALLBACK_ROWS;
    const ordered = [...categories].sort(
      (a, b) => CATEGORY_ORDER.indexOf(a.id as (typeof CATEGORY_ORDER)[number]) - CATEGORY_ORDER.indexOf(b.id as (typeof CATEGORY_ORDER)[number]),
    );
    return ordered.map((cat) => {
      const products = data.products.filter((p) => p.category === cat.id);
      return {
        id: cat.id,
        name: cat.name_zh,
        color: CATEGORY_META[cat.id]?.color ?? "#2E2A45",
        products: cat.count,
        withPremium: products.filter((p) => p.premium_available).length,
        insurers: new Set(products.map((p) => p.insurer)).size,
      };
    });
  }, [data, categories]);

  const totals = useMemo(
    () => ({
      products: rows.reduce((s, r) => s + r.products, 0),
      withPremium: rows.reduce((s, r) => s + r.withPremium, 0),
    }),
    [rows],
  );

  return (
    <section className="border-y border-line bg-paper-2 py-12 md:py-16">
      <div className="site-container">
        <div className="mx-auto max-w-[1000px]">
          <h2 className="h3-style text-ink">各類保險收錄咗幾多資料？</h2>
          <div className="mt-7 overflow-x-auto" tabIndex={0} role="region" aria-label="各類保險數據">
            <table className="w-full min-w-[640px] border-collapse text-sm tabular-nums leading-relaxed">
              <thead>
                <tr className="text-left text-small text-ink-soft">
                  <th scope="col" className="border-b pb-3 pr-4 font-medium" style={{ borderColor: "var(--line-strong)" }}>類別</th>
                  <th scope="col" className="border-b pb-3 pr-4 font-medium" style={{ borderColor: "var(--line-strong)" }}>產品數</th>
                  <th scope="col" className="border-b pb-3 pr-4 font-medium" style={{ borderColor: "var(--line-strong)" }}>有公開保費</th>
                  <th scope="col" className="border-b pb-3 pr-4 font-medium" style={{ borderColor: "var(--line-strong)" }}>涵蓋公司數</th>
                  <th scope="col" className="border-b pb-3 font-medium" style={{ borderColor: "var(--line-strong)" }}>狀態</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const status = statusOf(row);
                  return (
                    <tr key={row.id} className="transition-colors hover:bg-paper">
                      <td className="border-b py-3.5 pr-4" style={{ borderColor: "var(--line)" }}>
                        <Link
                          to={`/category/${row.id}`}
                          className="inline-flex items-center gap-2.5 font-medium text-ink transition-colors hover:text-red"
                        >
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ background: row.color }}
                            aria-hidden="true"
                          />
                          {row.name}
                        </Link>
                      </td>
                      <td className="border-b py-3.5 pr-4 font-grotesk font-bold text-ink" style={{ borderColor: "var(--line)" }}>
                        {row.products}
                      </td>
                      <td className="border-b py-3.5 pr-4" style={{ borderColor: "var(--line)" }}>
                        <span className={cn("font-grotesk font-bold", row.withPremium > 0 ? "text-jade" : "text-[#754400]")}>
                          {row.withPremium}
                        </span>
                      </td>
                      <td className="border-b py-3.5 pr-4 font-grotesk font-bold text-ink" style={{ borderColor: "var(--line)" }}>
                        {row.insurers}
                      </td>
                      <td className="border-b py-3.5" style={{ borderColor: "var(--line)" }}>
                        <span className={cn("chip", STATUS_CLASS[status.kind])}>{status.label}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="font-bold text-ink">
                  <td className="py-4 pr-4" style={{ borderTop: "3px double var(--line-strong)" }}>合計</td>
                  <td className="py-4 pr-4 font-grotesk" style={{ borderTop: "3px double var(--line-strong)" }}>{totals.products}</td>
                  <td className="py-4 pr-4 font-grotesk text-jade" style={{ borderTop: "3px double var(--line-strong)" }}>{totals.withPremium}</td>
                  <td className="py-4 pr-4" style={{ borderTop: "3px double var(--line-strong)" }}>—</td>
                  <td className="py-4 text-small font-medium text-ink-soft" style={{ borderTop: "3px double var(--line-strong)" }}>
                    快照 {generatedAt}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
