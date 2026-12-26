import { readFile, lstat } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { Readable } from 'node:stream';
import { onRequest } from '../functions/data/insurance-data.json.js';

// Preview only. Vite dev keeps its normal public/data static delivery.
export function cataloguePreview() {
  return {
    name: 'catalogue-compat-preview',
    configurePreviewServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (new URL(req.url || '/', 'http://localhost').pathname !== '/data/insurance-data.json') return next();
        const dist = resolve(server.config.root, server.config.build.outDir);
        const fileState = async file => {
          try { return (await lstat(file)).isFile() ? 'file' : 'invalid'; }
          catch (e) { if (e.code === 'ENOENT') return 'missing'; throw e; }
        };
        try {
          const manifest = await fileState(join(dist, 'data/legacy-catalogue-manifest.json'));
          const canonical = await fileState(join(dist, 'data/insurance-data.json'));
          if (manifest === 'invalid' || canonical === 'invalid' || (manifest === 'file' && canonical === 'file')) throw Error('Ambiguous catalogue');
          if (manifest === 'missing' && canonical === 'file') return next();
          if (manifest === 'missing') throw Error('Missing catalogue');
          const env = { ASSETS: { async fetch(request) {
            try {
              const p = new URL(request.url).pathname;
              let file;
              if (p === '/data/legacy-catalogue-manifest.json') file = join(dist, 'data/legacy-catalogue-manifest.json');
              else if (/^\/data\/legacy-catalogue-parts\/[a-f0-9]{64}\.bin$/.test(p)) file = join(dist, 'data/legacy-catalogue-parts', basename(p));
              else return new Response(null, { status: 404 });
              if (await fileState(file) !== 'file') return new Response(null, { status: 404 });
              const data = await readFile(file);
              return new Response(request.method === 'HEAD' ? null : data, { headers: {
                'Content-Type': p.endsWith('.json') ? 'application/json' : 'application/octet-stream', 'Content-Length': String(data.length),
              } });
            } catch { return new Response(null, { status: 404 }); }
          } } };
          const request = new Request(new URL(req.url, 'http://localhost'), { method: req.method, headers: req.headers });
          const response = await onRequest({ request, env });
          res.statusCode = response.status;
          response.headers.forEach((value, name) => res.setHeader(name, value));
          if (!response.body) { res.end(); return; }
          const stream = Readable.fromWeb(response.body);
          stream.on('error', () => res.destroy());
          res.on('close', () => stream.destroy());
          stream.pipe(res);
        } catch {
          if (!res.headersSent) { res.statusCode = 503; res.end('Catalogue unavailable'); }
          else res.destroy();
        }
      });
    },
  };
}
