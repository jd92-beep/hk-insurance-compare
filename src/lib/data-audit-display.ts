import { officialOnly } from "./pdf-delivery.ts";
export interface AuditDisplayEntry { kind: string; index: number; item: string; source: string; page: number | null; status: string }
export interface AuditEvidenceEntry { kind: string; index: number; item: string; url: string; page: number | null; review?: { scan_regions?: readonly unknown[] } }
const LABELS: Readonly<Record<string, string>> = {
  'literal-match': '此頁有相同摘錄', 'external-only': '只有外部來源',
  'not-found': '此頁未找到逐字摘錄', 'invalid-or-missing-page': '頁碼缺失／越界',
  'no-text': '頁面無可搜尋文字', 'missing-source': '未提供來源（待核實）',
  'no-quote': '缺少有效摘錄', 'ambiguous': '多處相同摘錄',
  'missing-mirror': '鏡像缺失', 'visual-row-match': '表格行文字吻合（按視覺排列）',
};
export function auditStatusLabel(status: string): string { if (officialOnly && status === 'missing-mirror') return '核查時未取得文件'; return LABELS[status] ?? `其他狀態：${status}`; }
function validRegion(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const r = value as Record<string, unknown>;
  const { x, y, width, height } = r;
  return typeof x === "number" && Number.isFinite(x) && x >= 0 &&
    typeof y === "number" && Number.isFinite(y) && y >= 0 &&
    typeof width === "number" && Number.isFinite(width) && width > 0 && x + width <= 1 &&
    typeof height === "number" && Number.isFinite(height) && height > 0 && y + height <= 1;
}
/** Do not attach a review to a changed item, page or source. */
export function hasRecordedScan(entry: AuditDisplayEntry, evidence?: AuditEvidenceEntry): boolean {
  return (entry.status === 'no-text' || entry.status === 'not-found') &&
    evidence?.kind === entry.kind && evidence.index === entry.index && evidence.item === entry.item &&
    evidence.url === entry.source && evidence.page === entry.page &&
    Array.isArray(evidence.review?.scan_regions) && evidence.review.scan_regions.length > 0 && evidence.review.scan_regions.every(validRegion);
}
