#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
if (args.includes("--help") || args.includes("-h")) {
  console.log("Usage: create-isomorphic-react-app [dir]");
  console.log("");
  console.log("Create a new isomorphic React app in the given directory.");
  console.log("If dir is omitted, the current directory must be empty.");
  process.exit(0);
}

if (args.includes("--version") || args.includes("-v")) {
  const packageJson = JSON.parse(
    fs.readFileSync(new URL("../package.json", import.meta.url), "utf8"),
  );
  console.log(packageJson.version);
  process.exit(0);
}

const target = args.find((arg) => !arg.startsWith("-")) ?? ".";

const root = path.resolve(process.cwd(), target);
if (fs.existsSync(root)) {
  if (!fs.statSync(root).isDirectory()) {
    console.error(`Target is not a directory: ${root}`);
    process.exit(1);
  }
  if (fs.readdirSync(root).length > 0) {
    console.error(`Target directory is not empty: ${root}`);
    process.exit(1);
  }
}

const name = path.basename(root);
const files = {
  "package.json": JSON.stringify({
    name,
    private: true,
    type: "module",
    scripts: {
      dev: "tsx watch --clear-screen=false --exclude \"**/vite.config.ts.timestamp-*.mjs\" src/server/server.tsx",
      build: "npm run clean && npm run build:server && npm run build:client",
      clean: "rm -rf lib dist",
      "build:server": "tsc -p tsconfig.server.json",
      "build:client": "vite build",
      start: "NODE_ENV=production node lib/src/server/server.js",
      generate: "tsx src/server/generate.ts",
      "build:static": "npm run build && npm run generate"
    },
    dependencies: {
      react: "^19.3.1",
      "react-dom": "^19.3.1",
      "react-router-dom": "^7.18.8",
      "@szaranger/isomorphic-react-adapter-node": "^0.1.0",
      "@szaranger/isomorphic-react-client": "^0.1.0",
      "@szaranger/isomorphic-react-core": "^0.1.0",
      "@szaranger/isomorphic-react-server": "^0.1.0",
      "@szaranger/isomorphic-react-vite": "^0.1.0"
    },
    devDependencies: {
      "@types/node": "^20.17.30",
      "@types/react": "^19.2.7",
      "@types/react-dom": "^19.2.3",
      tsx: "^4.20.5",
      typescript: "^5.6.3",
      vite: "^5.4.21"
    }
  }, null, 2) + "\n",
  "vite.config.ts": `import { defineConfig } from "vite";\nimport { isomorphicReact } from "@szaranger/isomorphic-react-vite";\n\nexport default defineConfig({\n  base: process.env.BASE_URL || "/",\n  plugins: [isomorphicReact()],\n  esbuild: { jsx: "automatic" },\n  build: { outDir: "dist/client", emptyOutDir: true, manifest: true, rollupOptions: { input: "src/client/entry.tsx" } },\n});\n`,
  "tsconfig.json": JSON.stringify({ compilerOptions: { target:"ES2022",module:"NodeNext",moduleResolution:"NodeNext",strict:true,jsx:"react-jsx",types:["node","vite/client"],esModuleInterop:true,skipLibCheck:true,noEmit:true }, include:["src/**/*","vite.config.ts"] }, null, 2) + "\n",
  "tsconfig.server.json": JSON.stringify({ extends:"./tsconfig.json", compilerOptions:{ noEmit:false,outDir:"lib",rootDir:".",sourceMap:true,declaration:false }, include:["src/**/*"] }, null, 2) + "\n",
  "src/routes.gen.d.ts": `declare module "virtual:isomorphic-react/routes" {\n  export const routeManifest: {\n    routes: Array<{ path: string; module: string }>;\n  };\n  export const routeModules: Record<string, () => Promise<unknown>>;\n}\n`,
  "src/virtual-modules.d.ts": `declare module "virtual:isomorphic-react/routes";\n`,
  ".gitignore": "node_modules/\ndist/\nlib/\n*.log\n",
  "src/routes/index.tsx": `import { Link } from "@szaranger/isomorphic-react-client";\nexport default function Home() {\n  return <main><h1>${name}</h1><p><Link to=\"/about\">About</Link></p></main>;\n}\n`,
  "src/routes/about.tsx": `export default function About() { return <main><h1>About</h1><p>File-based route.</p></main>; }\n`,
  "src/routes/_404.tsx": `export default function NotFound() { return <main><h1>Page not found</h1></main>; }\n`,
  "src/shared/manifest-routes.tsx": `export { manifestToRouteObjects, type RouteModuleLike } from "@szaranger/isomorphic-react-server/manifest-routes";\n`,
  "src/shared/routes.tsx": `import { RouterProvider, createMemoryRouter } from "react-router-dom";\nimport { routeManifest, routeModules } from "virtual:isomorphic-react/routes";\nimport { manifestToRouteObjects } from "./manifest-routes.js";\nexport function getRoutes() { return manifestToRouteObjects(routeManifest.routes as never, routeModules as never); }\nexport function AppRoutes({ initialEntries = ["/"] }: { initialEntries?: string[] }) { return <RouterProvider router={createMemoryRouter(getRoutes(), { initialEntries })} />; }\n`,
  "src/client/entry.tsx": `import { StrictMode } from "react";\nimport { hydrateRoot } from "react-dom/client";\nimport { RouterProvider, createBrowserRouter } from "react-router-dom";\nimport { getRoutes } from "../shared/routes.js";\nimport "./styles.css";\nconst container = document.getElementById("app");\nif (!container) throw new Error("App container #app not found");\nconst router = createBrowserRouter(getRoutes(), { hydrationData: (window as any).__STATIC_ROUTER_DATA__ });\nhydrateRoot(container, <StrictMode><RouterProvider router={router} /></StrictMode>);\n`,
  "src/client/styles.css": `:root {
  color-scheme: light;
  --page: #eef4fa;
  --surface: #ffffff;
  --text: #203047;
  --muted: #52647a;
  --accent: #225ac4;
  --border: #c7d5e5;
  font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  line-height: 1.6;
  color: var(--text);
  background: var(--page);
}

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  min-width: 0;
}

#app {
  padding: clamp(1rem, 5vw, 4rem);
}

main {
  max-width: 48rem;
  margin: clamp(1rem, 6vh, 4rem) auto;
  padding: clamp(1.5rem, 5vw, 3rem);
  background: var(--surface);
  border: 1px solid var(--border);
  border-top: 4px solid var(--accent);
  border-radius: 0.75rem;
  overflow-wrap: anywhere;
}

h1 {
  margin: 0 0 1rem;
  font-size: clamp(2rem, 6vw, 3rem);
  line-height: 1.15;
  letter-spacing: -0.035em;
}

h2 {
  line-height: 1.25;
}

p {
  max-width: 65ch;
  color: var(--muted);
}

main > :last-child {
  margin-bottom: 0;
}

a {
  color: var(--accent);
  text-decoration-thickness: 0.1em;
  text-underline-offset: 0.2em;
}

a:hover {
  text-decoration-thickness: 0.18em;
}

button,
input,
select,
textarea {
  font: inherit;
}

input,
select,
textarea {
  max-width: 100%;
  padding: 0.5rem 0.75rem;
  color: var(--text);
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 0.375rem;
}

button {
  padding: 0.5rem 1rem;
  color: var(--surface);
  background: var(--accent);
  border: 1px solid var(--accent);
  border-radius: 0.375rem;
  cursor: pointer;
}

:focus-visible {
  outline: 3px solid var(--accent);
  outline-offset: 3px;
}
`,
  "src/server/server.tsx": `import path from "node:path";\nimport { fileURLToPath } from "node:url";\nimport { startNodeServer, tryServeStaticFile, createNodeApp } from "@szaranger/isomorphic-react-adapter-node";\nimport { createWebHandler } from "@szaranger/isomorphic-react-server";\nconst rootDir = process.cwd();\nconst routesDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../routes");\nconst isDev = process.env.NODE_ENV !== "production";\nconst web = await createWebHandler({ routesDir, rootDir, isDev });\nif (isDev) {\n  const app = await createNodeApp({ rootDir, isDev: true, handleRequest: web });\n  app.listen(3000, () => console.log("dev server http://localhost:3000"));\n} else {\n  const clientDir = path.resolve(rootDir, "dist/client");\n  const server = await startNodeServer(async (req) => tryServeStaticFile(req, { clientDir }) ?? web(req), { port: Number(process.env.PORT||3000) });\n  console.log("server listening", server.port);\n}\n`,
  "src/server/generate.ts": `import { createWebHandler } from "@szaranger/isomorphic-react-server";\nimport fs from "node:fs";\nimport path from "node:path";\nconst rootDir = process.cwd();\nconst routesDir = path.resolve("src/routes");\nconst outDir = path.resolve("dist/static");\nfs.mkdirSync(outDir,{recursive:true});\nconst handler = await createWebHandler({ routesDir, rootDir, isDev:false, base: process.env.BASE_URL || "/" });\nfor (const p of ["/","/about"]) { const res = await handler(new Request(new URL(p,"http://local"))); const file = p==="/"?"dist/static/index.html":\`dist/static\${p}/index.html\`; fs.mkdirSync(path.dirname(file),{recursive:true}); fs.writeFileSync(file, await res.text()); }\nconsole.log("generated");\n`,
  "README.md": `# ${name}\n\nScaffolded by create-isomorphic-react-app.\n\n\`\`\`bash\nnpm install\nnpm run dev\n\`\`\`\n\nCustomize the starter styles in [src/client/styles.css](src/client/styles.css). The client entry imports this stylesheet; Vite loads it in development and emits it as a CSS asset for production.\n\nRoute modules import routing primitives from \`@szaranger/isomorphic-react-client\`. React Router remains the routing engine: keep a compatible \`react-router-dom\` 7 dependency installed and shared by the client and server packages.\n`
};

for (const [file, content] of Object.entries(files)) {
  const full = path.join(root, file);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content);
}

console.log(`Created ${root}`);
