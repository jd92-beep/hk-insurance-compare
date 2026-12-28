import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";
import type { TextContent } from "pdfjs-dist/types/src/display/api";

const FWD_TC = "f1086931515765b3a8d62a91a7c28c365714f72ed681cd62bee9fd79ef1f9ebf";
const FWD_EN = "e744c72bdf9aee2670f7ef836defd7a9837cc012a7cde94240dd57c20489fa86";

const FWD_EBOOST_OFFER = "d3f02c7cd4bc8a2e0d276d997fb59b7f557113407028503204ffd4faa8acc59e";

/** Bytes are hashed before PDF.js can transfer their buffer. */
export async function pdfTextHash(bytes: Uint8Array): Promise<string> {
  if (!globalThis.crypto?.subtle) throw new Error("此瀏覽器未能核對 PDF 文件版本，請使用原檔連結。");
  const digest = await globalThis.crypto.subtle.digest("SHA-256", new Uint8Array(bytes).buffer);
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
}

/** Only suppress text runs in the exact editions reviewed against the painted pages. */
function withoutMisleadingText(content: TextContent, hash?: string): TextContent {
  if (hash === FWD_TC) return { ...content, items: [] };
  // The two-page EBoost offer maps whole phrases to a single repeated
  // glyph. Preserve the readable runs and use the reviewed visual regions.
  if (hash === FWD_EBOOST_OFFER) {
    return { ...content, items: content.items.filter(item =>
      !("str" in item) || !/^([您請])\1+$/.test(item.str.trim())) };
  }
  if (hash !== FWD_EN) return content;
  return { ...content, items: content.items.filter(item => {
    if (!("str" in item)) return true;
    const y = item.transform[5];
    // Verified 27-page English edition: both contact/footer text lines and
    // the garbled overlaid edition label, not the readable printed page number.
    return !(y >= 42 && y < 70) && !(y >= 36 && y < 37.5);
  }) };
}

/**
 * The canvas honours the PDF's optional-content switches. Plain getTextContent
 * does not: some rate tables retain an entire hidden, superseded price sheet.
 * Pair marked-content blocks with the display operators before exposing any
 * selectable text or matching a quote. Never guess by price or drawing order.
 */
export async function visiblePdfText(pdf: PDFDocumentProxy, page: PDFPageProxy, hash?: string) {
  const config = await pdf.getOptionalContentConfig();
  if (!config.getOrder()?.length) return withoutMisleadingText(await page.getTextContent(), hash);
  const content = await page.getTextContent({ includeMarkedContent: true });
  if (!content.items.some(item => "tag" in item && item.tag === "OC")) {
    return withoutMisleadingText({ ...content, items: content.items.filter(item => "str" in item) }, hash);
  }
  const { OPS } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const operators = await page.getOperatorList();
  const visibility: boolean[] = [];
  for (const [i, op] of operators.fnArray.entries()) {
    if (op !== OPS.beginMarkedContentProps) continue;
    const [tag, group] = operators.argsArray[i];
    if (tag === "OC") visibility.push(Boolean(group && config.isVisible(group)));
  }
  const stack = [true], items = [];
  let index = 0;
  for (const item of content.items) {
    if ("str" in item) {
      if (stack.at(-1)) items.push(item);
    } else if (item.type === "endMarkedContent") {
      if (stack.length <= 1) return { ...content, items: [] };
      stack.pop();
    } else {
      const visible = !("tag" in item) || item.tag !== "OC" || visibility[index++];
      stack.push(Boolean(visible && stack.at(-1)));
    }
  }
  // Inconsistent layer metadata must not make hidden rates selectable.
  return withoutMisleadingText({ ...content, items: index === visibility.length && stack.length === 1 ? items : [] }, hash);
}
