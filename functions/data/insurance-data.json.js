const CANONICAL = '/data/insurance-data.json';
const ROOT = '/data/legacy-catalogue-parts/';
const MANIFEST = '/data/legacy-catalogue-manifest.json';
const MAX_PART = 8 * 1024 * 1024;
const MAX_MANIFEST = 16 * 1024;

// Bound the allocation even if an asset supplies a missing or dishonest length.
async function readBounded(response, limit) {
  if (!response.body) throw Error('Missing body');
  const reader = response.body.getReader(), output = new Uint8Array(limit);
  let used = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (used + value.byteLength > limit) throw Error('Asset too large');
      output.set(value, used);
      used += value.byteLength;
    }
  } catch (e) {
    await reader.cancel().catch(() => {});
    throw e;
  } finally { reader.releaseLock(); }
  return output.subarray(0, used);
}

/** Pages Function is routed only for this path, and only in split builds. */
export async function onRequest({ request, env }) {
  const url = new URL(request.url);
  if (url.pathname !== CANONICAL) return new Response(null, { status: 404 });
  if (!['GET', 'HEAD'].includes(request.method)) return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
  // Range is deliberately ignored: return a complete 200 rather than a false partial response.
  const asset = (p, method = 'GET') => env.ASSETS.fetch(new Request(new URL(p, url.origin), {
    method, headers: { 'Accept-Encoding': 'identity' }, redirect: 'manual',
  }));
  let manifest, responses = [];
  try {
    const mr = await asset(MANIFEST);
    if (mr.status !== 200 || mr.redirected || !/^application\/json(?:;|$)/i.test(mr.headers.get('content-type') || '') || mr.headers.has('content-encoding')) throw Error('Manifest response');
    const bytes = await readBounded(mr, MAX_MANIFEST);
    manifest = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    if (manifest.version !== 1 || !Number.isSafeInteger(manifest.size) || manifest.size < 1 ||
        !/^[a-f0-9]{64}$/.test(manifest.sha256) || !Array.isArray(manifest.parts) || manifest.parts.length < 1 || manifest.parts.length > 32) throw Error('Manifest shape');
    let total = 0;
    for (const part of manifest.parts) {
      if (!/^[a-f0-9]{64}$/.test(part.sha256) || part.path !== ROOT + part.sha256 + '.bin' ||
          !Number.isSafeInteger(part.size) || part.size < 1 || part.size > MAX_PART) throw Error('Part metadata');
      total += part.size;
    }
    if (total !== manifest.size) throw Error('Manifest total');
    for (const part of manifest.parts) {
      const r = await asset(part.path, request.method);
      responses.push(r);
      const length = r.headers.get('content-length');
      if (r.status !== 200 || r.redirected || !/^application\/octet-stream(?:;|$)/i.test(r.headers.get('content-type') || '') ||
          (length !== null && (!/^\d+$/.test(length) || Number(length) !== part.size)) || r.headers.has('content-encoding') ||
          (request.method === 'GET' && !r.body)) throw Error('Part response');
    }
  } catch {
    await Promise.allSettled(responses.map(r => r.body?.cancel()));
    return new Response('Catalogue unavailable', { status: 503, headers: { 'Cache-Control': 'no-store', 'Content-Type': 'text/plain; charset=utf-8' } });
  }
  const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
  if (request.method === 'HEAD') return new Response(null, { headers });
  let index = 0;
  const stream = new ReadableStream({
    async pull(controller) {
      try {
        if (index === responses.length) { controller.close(); return; }
        const part = manifest.parts[index], bytes = await readBounded(responses[index], part.size);
        if (bytes.byteLength !== part.size) throw Error('Part size');
        const digest = await crypto.subtle.digest('SHA-256', bytes);
        const actual = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
        if (actual !== part.sha256) throw Error('Part digest');
        index++;
        controller.enqueue(bytes);
      } catch (e) {
        controller.error(e);
        for (let j = index + 1; j < responses.length; j++) await responses[j].body?.cancel().catch(() => {});
      }
    },
    async cancel() { for (let j = index; j < responses.length; j++) await responses[j].body?.cancel().catch(() => {}); },
  });
  return new Response(stream, { headers });
}
