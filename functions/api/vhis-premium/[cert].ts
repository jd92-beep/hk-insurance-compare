// Both Vite and the Pages Functions compiler bundle JSON. The Pages
// compiler also needs to parse this file on projects still using Wrangler 3.
import registry from "../../../public/data/vhis-plans.json";

export const VHIS_PREMIUM_ROUTE = "/api/vhis-premium/";
const OFFICIAL_ORIGIN = "https://www.vhis.gov.hk";

const sourceByCertificate = new Map(
  [...registry.standard_plans, ...registry.flexi_products.flatMap(plan => plan.levels)]
    .map(row => [row.cert_no, row.premium_doc_url]),
);

export function premiumTarget(request: Request): URL | Response {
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

  return source;
}

// Old bookmarks and tabs can still discover the official rate sheet. No
// proxying: fetching an insurer or government document is a user action.
export async function onRequest({ request }: { request: Request }): Promise<Response> {
  const target = premiumTarget(request);
  if (target instanceof Response) return target;
  return Response.json({ officialUrl: target.href }, {
    status: 410,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  });
}
