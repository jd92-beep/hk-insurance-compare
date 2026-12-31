import { PDF_DOCUMENT_HASHES } from "./generated/pdf-manifest.ts";

export const MAX_PDF_BYTES = 32 * 1024 * 1024;
export function mirroredPdfHash(url: string, versions: Readonly<Record<string, string>> = PDF_DOCUMENT_HASHES): string | undefined {
  const hash = versions[url.split("#")[0]];
  return typeof hash === "string" && /^[a-f0-9]{64}$/.test(hash) ? hash : undefined;
}
/** Verify before handing these exact bytes to PDF.js; no second unverified request. */
export async function verifyPdfBytes(bytes: Uint8Array<ArrayBuffer>, expectedHash: string): Promise<void> {
  if (!/^[a-f0-9]{64}$/.test(expectedHash)) throw new Error("文件未有有效版本指紋，未開啟高亮閱讀器。");
  if (bytes.byteLength > MAX_PDF_BYTES) throw new Error("PDF 超出安全閱讀大小，請使用原檔連結。");
  if (new TextDecoder().decode(bytes.subarray(0,5)) !== "%PDF-") throw new Error("下載內容並非 PDF，未有載入。");
  if (!globalThis.crypto?.subtle) throw new Error("此瀏覽器未能核對文件版本，請使用原檔連結。");
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  const actual = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2,"0")).join("");
  if (actual !== expectedHash) throw new Error("PDF 文件版本不符，已停止載入及高亮。請重新整理或核對原檔，唔好沿用舊頁碼。");
}
export async function loadVerifiedPdf(url: string, signal: AbortSignal): Promise<Uint8Array<ArrayBuffer>> {
  const expected = mirroredPdfHash(url);
  if (!expected) throw new Error("此文件未列入本站版本清單，請使用來源原檔核對。");
  signal.throwIfAborted();
  const response = await fetch(url, {signal, mode:"same-origin", credentials:"same-origin", redirect:"error"});
  return readVerifiedPdf(response, expected, signal);
}

// A trusted deployment setting, never a host or file name supplied by a link.
// An empty setting uses a same-site mirror (including local static previews).
export function mirrorPdfUrl(key: string): string | null {
  const hash = mirroredPdfHash(key);
  if (!hash) return null;
  const origin = import.meta.env?.VITE_PDF_MIRROR_ORIGIN || "";
  if (origin && !/^https:\/\/[a-z0-9.-]+$|^http:\/\/127\.0\.0\.1:\d+$/.test(origin)) return null;
  return origin + "/policy-mirror/v1/" + hash + ".bin";
}

export async function loadMirrorPdf(key: string, signal: AbortSignal): Promise<Uint8Array<ArrayBuffer>> {
  const url = mirrorPdfUrl(key);
  const expected = mirroredPdfHash(key);
  if (!url || !expected) throw new Error("未有可核對嘅 PDF 鏡像。");
  const get = (part: string) => {
    signal.throwIfAborted();
    return fetch(part, { signal, mode: "cors", credentials: "omit", referrerPolicy: "no-referrer", redirect: "error" });
  };
  const response = await get(url);
  // Large editions span two static assets. The server cannot choose a new
  // destination; only the deterministic suffix below can be requested.
  if (response.headers.get("X-PDF-Parts") === "2") {
    return readVerifiedPdf(response, expected, signal, () => get(url + ".tail"));
  }
  return readVerifiedPdf(response, expected, signal);
}

async function readVerifiedPdf(first: Response, expected: string, signal: AbortSignal, tail?: () => Promise<Response>) {
  const chunks: Uint8Array[] = [];
  let total = 0;
  async function append(response: Response) {
    if (!response.ok || !response.body || response.headers.get("content-type")?.includes("text/html")) {
      await response.body?.cancel();
      throw new Error("未能下載 PDF，請使用原檔連結或稍後重試。");
    }
    if (Number(response.headers.get("content-length")) > MAX_PDF_BYTES - total) {
      await response.body.cancel(); throw new Error("PDF 超出安全閱讀大小，請使用原檔連結。");
    }
    const reader = response.body.getReader();
    try {
      while (true) {
        signal.throwIfAborted();
        const {done,value} = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > MAX_PDF_BYTES) throw new Error("PDF 超出安全閱讀大小，請使用原檔連結。");
        chunks.push(value);
      }
    } catch (error) { await reader.cancel().catch(() => {}); throw error; }
    finally { reader.releaseLock(); }
  }
  await append(first);
  if (tail) await append(await tail());
  const bytes = new Uint8Array(total); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk,offset); offset += chunk.byteLength; }
  signal.throwIfAborted(); await verifyPdfBytes(bytes,expected); signal.throwIfAborted();
  return bytes;
}

/** A user-selected file stays local; it is never sent to the issuer or server. */
export async function loadVerifiedLocalPdf(file: Blob, url: string, signal: AbortSignal): Promise<Uint8Array<ArrayBuffer>> {
  const expected = mirroredPdfHash(url);
  if (!expected) throw new Error("此文件未列入本站版本清單，無法核對本機檔案。");
  signal.throwIfAborted();
  if (file.size > MAX_PDF_BYTES) throw new Error("PDF 超出安全閱讀大小，請使用原檔連結。");
  const bytes = new Uint8Array(await file.arrayBuffer());
  signal.throwIfAborted();
  if (bytes.byteLength !== file.size) throw new Error("本機檔案讀取不完整，請重新選擇。");
  await verifyPdfBytes(bytes, expected);
  signal.throwIfAborted();
  return bytes;
}
