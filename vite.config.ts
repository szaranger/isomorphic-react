import fs from "node:fs";
import path from "node:path";
import { defineConfig, type Plugin } from "vite";
import { isomorphicReact } from "./packages/vite-plugin/src/index.js";

const r = (p: string) => path.resolve(import.meta.dirname, p);

function serveDocs(): Plugin {
  const docsDir = r("docs");
  return {
    name: "serve-docs",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = req.url ? decodeURIComponent(req.url.split("?")[0] ?? "") : "";
        if (url === "/docs") {
          res.statusCode = 302;
          res.setHeader("location", "/docs/");
          res.end();
          return;
        }
        if (!url.startsWith("/docs/")) return next();
        const rel = url.slice("/docs/".length) || "index.html";
        const filePath = path.resolve(docsDir, rel);
        if (!filePath.startsWith(docsDir) || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
          return next();
        }
        const ext = path.extname(filePath).toLowerCase();
        const contentType =
          ext === ".html" ? "text/html; charset=utf-8" :
          ext === ".css" ? "text/css; charset=utf-8" :
          ext === ".js" ? "text/javascript; charset=utf-8" :
          ext === ".svg" ? "image/svg+xml" :
          ext === ".png" ? "image/png" :
          ext === ".jpg" || ext === ".jpeg" ? "image/jpeg" :
          ext === ".webp" ? "image/webp" :
          ext === ".json" ? "application/json; charset=utf-8" :
          "application/octet-stream";
        res.statusCode = 200;
        res.setHeader("content-type", contentType);
        fs.createReadStream(filePath).pipe(res);
      });
    },
  };
}

export default defineConfig({
  base: process.env.BASE_URL || "/",
  plugins: [isomorphicReact(), serveDocs()],
  resolve: {
    alias: {
      "@szaranger/isomorphic-react/client": r("packages/client/src/index.ts"),
      "@szaranger/isomorphic-react-core": r("packages/core/src/index.ts"),
      "@szaranger/isomorphic-react-routing": r("packages/routing/src/index.tsx"),
      "@szaranger/isomorphic-react-server": r("packages/server/src/index.ts"),
      "@szaranger/isomorphic-react-client": r("packages/client/src/index.ts"),
      "@szaranger/isomorphic-react-adapter-node": r("packages/adapter-node/src/index.ts"),
      "@szaranger/isomorphic-react-vite": r("packages/vite-plugin/src/index.ts"),
    },
  },
  esbuild: {
    jsx: "automatic",
  },
  build: {
    outDir: "dist/client",
    emptyOutDir: true,
    manifest: true,
    rollupOptions: {
      input: "src/client/entry.tsx",
    },
  },
});


