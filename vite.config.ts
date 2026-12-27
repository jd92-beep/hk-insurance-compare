import path from "path"
import react from "@vitejs/plugin-react"
import { cataloguePlugin } from "./scripts/catalogue_packets.ts"
import { cataloguePreview } from "./scripts/catalogue_preview.mjs"
import { defineConfig, type Connect } from "vite"
import { inspectAttr } from 'plugin-inspect-react-code'

import { onRequest as vhisPremium, VHIS_PREMIUM_ROUTE } from "./functions/api/vhis-premium/[cert].ts"

import { privatePreview } from './scripts/vhis_private_preview.ts'
import { onRequest as legacyDocument } from './functions/docs/brochures/[file].ts'

const documentMiddleware = (isPublic: boolean): Connect.NextHandleFunction => async (req, res, next) => {
  if (!req.url) return next();
  const premium = req.url.startsWith(VHIS_PREMIUM_ROUTE);
  if (!premium && !(isPublic && req.url.startsWith('/docs/brochures/'))) return next();
  const handler = premium ? (isPublic ? vhisPremium : privatePreview) : legacyDocument;
  try {
    const response = await handler({
      request: new Request(new URL(req.url, "http://localhost"), { method: req.method }),
    });
    res.statusCode = response.status;
    response.headers.forEach((value, name) => res.setHeader(name, value));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch {
    res.statusCode = 502;
    res.end();
  }
};

// https://vite.dev/config/
export default defineConfig({
  base: '/',
  plugins: [
    {
      ...inspectAttr({
        // Fragment groups table rows/breadcrumbs but never renders a DOM node.
        // Adding code-path to it makes React report an invalid prop in preview.
        predicate: node => node.type !== "JSXElement"
          || node.openingElement.name.type !== "JSXIdentifier"
          || node.openingElement.name.name !== "Fragment",
      }),
      apply: "serve",
    },
    react(),
    cataloguePlugin(),
    cataloguePreview(),
    {
      name: "vhis-official-premium-preview",
      configureServer: server => {
        server.middlewares.use(documentMiddleware(server.config.env.VITE_PDF_DELIVERY === "official"));
      },
      configurePreviewServer: server => { server.middlewares.use(documentMiddleware(true)); },
    },
  ],
  server: {
    port: 3000,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    // Allowlisted assets only: a local checkout may contain private verification copies.
    copyPublicDir: false,
    // Critical path is the shell entry + CSS; large route/pdf chunks stay lazy.
    chunkSizeWarningLimit: 550,
    rollupOptions: {
      output: {
        /**
         * Split long-lived vendors so the shell entry stays small and browsers
         * can cache motion/pdf code independently across releases.
         * Dynamic imports (pages, pdfjs) still create their own chunks.
         */
        manualChunks(id: string) {
          if (!id.includes("node_modules")) return undefined;
          if (id.includes("pdfjs-dist")) return "pdfjs";
          if (
            id.includes("framer-motion") ||
            id.includes("motion-dom") ||
            id.includes("motion-utils")
          ) {
            return "vendor-framer";
          }
          if (id.includes("@gsap") || id.includes("/gsap/") || id.endsWith("/gsap")) {
            return "vendor-gsap";
          }
          if (id.includes("lenis")) return "vendor-lenis";
          if (id.includes("recharts") || id.includes("/d3-") || id.includes("d3-")) {
            return "vendor-recharts";
          }
          if (id.includes("react-router")) return "vendor-router";
          if (
            id.includes("/react-dom/") ||
            id.includes("/react/") ||
            id.includes("scheduler")
          ) {
            return "vendor-react";
          }
          if (id.includes("@radix-ui") || id.includes("/cmdk/")) {
            return "vendor-radix";
          }
          if (id.includes("lucide-react")) return "vendor-lucide";
          return undefined;
        },
      },
    },
  },
});
