#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const target = process.argv[2];
if (!target) {
  console.error("Usage: create-isomorphic-app <dir>");
  process.exit(1);
}

const root = path.resolve(process.cwd(), target);
if (fs.existsSync(root)) {
  console.error(`Target already exists: ${root}`);
  process.exit(1);
}

const name = path.basename(root);
const files = {
  "package.json": JSON.stringify({
    name,
    private: true,
    type: "module",
    scripts: {
      dev: "tsx watch --clear-screen=false src/server/server.tsx",
      build: "npm run clean && npm run build:server && npm run build:client",
      clean: "rm -rf lib dist",
      "build:server": "tsc -p tsconfig.server.json",
      "build:client": "vite build",
      start: "NODE_ENV=production node lib/src/server/server.js",
      generate: "tsx src/server/generate.ts",
      "build:static": "npm run build && npm run generate"
    },
    dependencies: {
      compression: "^1.8.1",
      express: "^4.21.2",
      helmet: "^8.1.0",
      pino: "^9.9.0",
      "pino-http": "^10.5.0",
      react: "^19.3.1",
      "react-dom": "^19.3.1",
      "react-router-dom": "^7.18.8",
      "@isomorphic-react/adapter-node": "workspace:*",
      "@isomorphic-react/client": "workspace:*",
      "@isomorphic-react/core": "workspace:*",
      "@isomorphic-react/server": "workspace:*",
      "@isomorphic-react/vite": "workspace:*"
    },
    devDependencies: {
      "@types/compression": "^1.8.1",
      "@types/express": "^4.17.21",
      "@types/node": "^20.17.30",
      "@types/react": "^19.2.7",
      "@types/react-dom": "^19.2.3",
      tsx: "^4.20.5",
      typescript: "^5.6.3",
      vite: "^5.4.21"
    }
  }, null, 2) + "\n",
  "vite.config.ts": `import { defineConfig } from "vite";\nimport { isomorphicReact } from "@isomorphic-react/vite";\n\nexport default defineConfig({\n  base: process.env.BASE_URL || "/",\n  plugins: [isomorphicReact()],\n  esbuild: { jsx: "automatic" },\n  build: { outDir: "dist/client", emptyOutDir: true, manifest: true, rollupOptions: { input: "src/client/entry.tsx" } },\n});\n`,
  "tsconfig.json": JSON.stringify({ compilerOptions: { target:"ES2022",module:"NodeNext",moduleResolution:"NodeNext",strict:true,jsx:"react-jsx",types:["node","vite/client"],esModuleInterop:true,skipLibCheck:true,noEmit:true,baseUrl:".",paths:{"@isomorphic-react/*":["packages/*/src/index.ts"]} }, include:["src/**/*","vite.config.ts"] }, null, 2) + "\n",
  "tsconfig.server.json": JSON.stringify({ extends:"./tsconfig.json", compilerOptions:{ noEmit:false,outDir:"lib",rootDir:".",sourceMap:true,declaration:false }, include:["src/**/*"] }, null, 2) + "\n",
  "src/routes/index.tsx": `import { Link } from "react-router-dom";\nexport default function Home() {\n  return <main><h1>${name}</h1><p><Link to=\"/about\">About</Link></p></main>;\n}\n`,
  "src/routes/about.tsx": `export default function About() { return <main><h1>About</h1><p>File-based route.</p></main>; }\n`,
  "src/routes/_404.tsx": `export default function NotFound() { return <main><h1>Page not found</h1></main>; }\n`,
  "src/shared/manifest-routes.tsx": `export { manifestToRouteObjects, type RouteModuleLike } from "@isomorphic-react/server";\n`,
  "src/shared/routes.tsx": `import { RouterProvider, createMemoryRouter } from "react-router-dom";\nimport { routeManifest, routeModules } from "virtual:isomorphic-react/routes";\nimport { manifestToRouteObjects } from "./manifest-routes.js";\nexport function getRoutes() { return manifestToRouteObjects(routeManifest.routes as never, routeModules as never); }\nexport function AppRoutes({ initialEntries = ["/"] }: { initialEntries?: string[] }) { return <RouterProvider router={createMemoryRouter(getRoutes(), { initialEntries })} />; }\n`,
  "src/client/entry.tsx": `import { StrictMode } from "react";\nimport { hydrateRoot } from "react-dom/client";\nimport { RouterProvider, createBrowserRouter } from "react-router-dom";\nimport { getRoutes } from "../shared/routes.js";\nconst container = document.getElementById("app");\nif (!container) throw new Error("App container #app not found");\nconst router = createBrowserRouter(getRoutes(), { hydrationData: (window as any).__STATIC_ROUTER_DATA__ });\nhydrateRoot(container, <StrictMode><RouterProvider router={router} /></StrictMode>);\n`,
  "src/server/server.tsx": `import path from "node:path";\nimport { fileURLToPath } from "node:url";\nimport { startNodeServer, tryServeStaticFile, createExpressApp } from "@isomorphic-react/adapter-node";\nimport { createWebHandler } from "@isomorphic-react/server";\nconst rootDir = process.cwd();\nconst routesDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../routes");\nconst isDev = process.env.NODE_ENV !== "production";\nconst web = await createWebHandler({ routesDir, rootDir, isDev });\nif (isDev) {\n  const app = await createExpressApp({ rootDir, isDev: true, handleRequest: web });\n  app.listen(3000, () => console.log("dev server http://localhost:3000"));\n} else {\n  const clientDir = path.resolve(rootDir, "dist/client");\n  const server = await startNodeServer(async (req) => tryServeStaticFile(req, { clientDir }) ?? web(req), { port: Number(process.env.PORT||3000) });\n  console.log("server listening", server.port);\n}\n`,
  "src/server/generate.ts": `import { createWebHandler } from "@isomorphic-react/server";\nimport fs from "node:fs";\nimport path from "node:path";\nconst rootDir = process.cwd();\nconst routesDir = path.resolve("src/routes");\nconst outDir = path.resolve("dist/static");\nfs.mkdirSync(outDir,{recursive:true});\nconst handler = await createWebHandler({ routesDir, rootDir, isDev:false, base: process.env.BASE_URL || "/" });\nfor (const p of ["/","/about"]) { const res = await handler(new Request(new URL(p,"http://local"))); const file = p==="/"?"dist/static/index.html":\`dist/static\${p}/index.html\`; fs.mkdirSync(path.dirname(file),{recursive:true}); fs.writeFileSync(file, await res.text()); }\nconsole.log("generated");\n`,
  "README.md": `# ${name}\n\nScaffolded by create-isomorphic-app.\n\n\`\`\`bash\nnpm install\nnpm run dev\n\`\`\`\n`
};

for (const [file, content] of Object.entries(files)) {
  const full = path.join(root, file);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content);
}

console.log(`Created ${root}`);
