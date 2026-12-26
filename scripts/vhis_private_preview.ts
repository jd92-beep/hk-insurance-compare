// Imported by local Vite development only; not part of Pages Functions.
import { premiumTarget } from "../functions/api/vhis-premium/[cert].ts";
const MAX_PREMIUM_PDF_BYTES = 16 * 1024 * 1024;

export async function privatePreview({ request }: { request: Request }): Promise<Response> {
  const source = premiumTarget(request);
  if (source instanceof Response) return source;
  try {
    const upstream = await fetch(source, {
      headers: { Accept: "application/pdf" },
      redirect: "error",
      signal: AbortSignal.timeout(12_000),
    });
    if (!upstream.ok || !upstream.body ||
        upstream.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/pdf" ||
        Number(upstream.headers.get("content-length")) > MAX_PREMIUM_PDF_BYTES) {
      await upstream.body?.cancel();
      return new Response(null, { status: 502 });
    }

    const reader = upstream.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > MAX_PREMIUM_PDF_BYTES) {
          await reader.cancel();
          return new Response(null, { status: 502 });
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }

    const pdf = new Uint8Array(size);
    let position = 0;
    for (const chunk of chunks) {
      pdf.set(chunk, position);
      position += chunk.byteLength;
    }
    if (new TextDecoder().decode(pdf.subarray(0, 5)) !== "%PDF-") {
      return new Response(null, { status: 502 });
    }

    return new Response(pdf, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Length": String(pdf.byteLength),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "X-Frame-Options": "SAMEORIGIN",
        "Content-Security-Policy": "default-src 'none'; frame-ancestors 'self'",
      },
    });
  } catch {
    return new Response(null, { status: 502 });
  }
}
