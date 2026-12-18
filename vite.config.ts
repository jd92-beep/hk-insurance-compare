import path from "path"
import react from "@vitejs/plugin-react"
import { defineConfig, type Connect } from "vite"
import { inspectAttr } from 'plugin-inspect-react-code'

import { onRequest as vhisPremium, VHIS_PREMIUM_ROUTE } from "./functions/api/vhis-premium/[cert].ts"

const vhisPremiumMiddleware: Connect.NextHandleFunction = async (req, res, next) => {
  if (!req.url?.startsWith(VHIS_PREMIUM_ROUTE)) return next();
  try {
    const response = await vhisPremium({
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
    { ...inspectAttr(), apply: "serve" },
    react(),
    {
      name: "vhis-official-premium-preview",
      configureServer: server => { server.middlewares.use(vhisPremiumMiddleware); },
      configurePreviewServer: server => { server.middlewares.use(vhisPremiumMiddleware); },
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
