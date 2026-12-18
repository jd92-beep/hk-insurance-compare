import registry from "../../../public/data/vhis-plans.json" with { type: "json" };

export const VHIS_PREMIUM_ROUTE = "/api/vhis-premium/";
const MAX_PREMIUM_PDF_BYTES = 16 * 1024 * 1024;
const OFFICIAL_ORIGIN = "https://www.vhis.gov.hk";

const sourceByCertificate = new Map(
  [...registry.standard_plans, ...registry.flexi_products.flatMap(plan => plan.levels)]
    .map(row => [row.cert_no, row.premium_doc_url]),
);

export async function onRequest({ request }: { request: Request }): Promise<Response> {
  if (request.method !== "GET") {
    return new Response(null, { status: 405, headers: { Allow: "GET" } });
  }

  const endpoint = new URL(request.url);
  const cert = endpoint.pathname.slice(VHIS_PREMIUM_ROUTE.length);
  const match = /^(?<base>[SF]\d{5})-\d{2}-\d{3}-\d{2}$/.exec(cert);
  const registeredSource = sourceByCertificate.get(cert);
  if (!endpoint.pathname.startsWith(VHIS_PREMIUM_ROUTE) || endpoint.search || !match?.groups || !registeredSource) {
    return new Response(null, { status: 404 });
  }

  const source = new URL(registeredSource);
  const planKind = cert.startsWith("S") ? "sp" : "fp";
  const expectedPrefix = `/doc/certifiedplan/${planKind}/${match.groups.base}/${cert}-`;
  if (source.origin !== OFFICIAL_ORIGIN || source.username || source.password ||
      source.search || source.hash || !source.pathname.startsWith(expectedPrefix) ||
      !/^[\w-]+\.pdf$/i.test(source.pathname.slice(expectedPrefix.length))) {
    return new Response(null, { status: 404 });
  }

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
        "Cache-Control": "public, max-age=300",
        "X-Content-Type-Options": "nosniff",
        "X-Frame-Options": "SAMEORIGIN",
        "Content-Security-Policy": "default-src 'none'; frame-ancestors 'self'",
      },
    });
  } catch {
    return new Response(null, { status: 502 });
  }
}
