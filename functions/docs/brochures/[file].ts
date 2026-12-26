import { officialPdfSource } from '../../../src/lib/pdf-sources.ts';

function escapeLink(link: string): string {
  return link.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

// Old local document bookmarks should not silently return index.html or
// automatically navigate to an insurer, possibly to a different edition.
export function onRequest({ request }: { request: Request }): Response {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
  }
  const source = officialPdfSource(new URL(request.url).pathname);
  const link = source
    ? '<p><a rel="noreferrer" href="' + escapeLink(source.url) + '">' +
      (source.sourcePageOnly ? '前往發布機構網頁（並非原檔）' : '前往發布機構原檔') + '</a></p>'
    : '<p>未能確認此版本嘅官方連結。請喺文件中心核對文件日期同來源。</p>';
  const html = '<!doctype html><html lang="zh-HK"><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1"><title>保險明選｜查閱原文</title>' +
    '<main><h1>查閱原文</h1><p>本站已改用官方來源。官方文件可能更新，請核對版本及頁碼。</p>' +
    link + '<p><a href="/documents">返回 PDF 中心</a></p></main></html>';
  return new Response(request.method === 'HEAD' ? null : html, {
    status: source ? 410 : 404,
    headers: {
      'Cache-Control': 'no-store', 'Content-Type': 'text/html; charset=UTF-8',
      'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
      'X-Robots-Tag': 'noindex', 'Content-Security-Policy': "default-src 'none'; base-uri 'none'; frame-ancestors 'none'",
    },
  });
}
