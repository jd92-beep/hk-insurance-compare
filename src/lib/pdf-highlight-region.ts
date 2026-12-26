import type { PdfPageRegion } from "./pdf-evidence.ts";

type Bounds = Pick<DOMRectReadOnly, "left" | "top" | "width" | "height">;

/** The browser may substitute a wider typeface in the PDF.js selection layer.
 * Preserve the selected character range, but fit it to the run as actually
 * drawn on the PDF canvas. Rotated and vertical runs use the DOM range alone.
 */
export function highlightRegion(
  selection: Bounds, line: Bounds, page: Bounds, drawnWidth?: number,
): PdfPageRegion | undefined {
  const scale = drawnWidth && drawnWidth > 0 && line.width > 0 ? drawnWidth / line.width : 1;
  const left = line.left - page.left + (selection.left - line.left) * scale;
  const top = selection.top - page.top;
  const x = Math.max(0, left);
  const y = Math.max(0, top);
  const width = Math.min(page.width, left + selection.width * scale) - x;
  const height = Math.min(page.height, top + selection.height) - y;
  if (width > 0 && height > 0) return { x, y, width, height };
}
