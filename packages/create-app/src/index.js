#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const init = args.includes("--init") || args.includes("init");

if (args.includes("--help") || args.includes("-h")) {
  console.log("Usage: create-isomorphic-react-app [dir]");
  console.log("       create-isomorphic-react-app --init [dir]");
  console.log("");
  console.log("Create a new isomorphic React app in the given directory.");
  console.log("If dir is omitted, the current directory is used.");
  console.log("");
  console.log("Options:");
  console.log("  --init    Add isomorphic-react files to an existing project (skips existing files, merges package.json)");
  process.exit(0);
}

if (args.includes("--version") || args.includes("-v")) {
  const packageJson = JSON.parse(
    fs.readFileSync(new URL("../package.json", import.meta.url), "utf8"),
  );
  console.log(packageJson.version);
  process.exit(0);
}

const target = args.find((arg) => !arg.startsWith("-") && arg !== "init") ?? ".";

const root = path.resolve(process.cwd(), target);
if (fs.existsSync(root)) {
  if (!fs.statSync(root).isDirectory()) {
    console.error(`Target is not a directory: ${root}`);
    process.exit(1);
  }
  if (!init && fs.readdirSync(root).length > 0) {
    console.error(`Target directory is not empty: ${root}`);
    console.error("Use --init to add isomorphic-react to an existing project.");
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
      typecheck: "tsc --noEmit",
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
  ".env.example": "PORT=3000\nBASE_URL=/\n",
  "vite.config.ts": `import { defineConfig } from "vite";
import { isomorphicReact } from "@szaranger/isomorphic-react-vite";

export default defineConfig({
  base: process.env.BASE_URL || "/",
  plugins: [isomorphicReact()],
  esbuild: { jsx: "automatic" },
  build: {
    outDir: "dist/client",
    emptyOutDir: true,
    manifest: true,
    rollupOptions: { input: "src/client/entry.tsx" },
  },
});
`,
  "tsconfig.json": JSON.stringify({
    compilerOptions: {
      target: "ES2022",
      module: "NodeNext",
      moduleResolution: "NodeNext",
      strict: true,
      jsx: "react-jsx",
      types: ["node", "vite/client"],
      esModuleInterop: true,
      skipLibCheck: true,
      noEmit: true
    },
    include: ["src/**/*", "vite.config.ts"]
  }, null, 2) + "\n",
  "tsconfig.server.json": JSON.stringify({
    extends: "./tsconfig.json",
    compilerOptions: { noEmit: false, outDir: "lib", rootDir: ".", sourceMap: true, declaration: false },
    include: ["src/**/*"]
  }, null, 2) + "\n",
  "src/routes.gen.d.ts": `declare module "virtual:isomorphic-react/routes" {
  export const routeManifest: {
    routes: Array<{ path: string; module: string }>;
  };
  export const routeModules: Record<string, () => Promise<unknown>>;
}
`,
  "src/virtual-modules.d.ts": `declare module "virtual:isomorphic-react/routes";
`,
  ".gitignore": "node_modules/\ndist/\nlib/\n*.log\n.env\n.env.*\n!.env.example\n",
  "src/shared/components/Layout.tsx": `import type { PropsWithChildren, ReactNode } from "react";
import { Link } from "react-router-dom";

type LayoutProps = PropsWithChildren<{
  title: string;
  description?: ReactNode;
}>;

export default function Layout({ title, description, children }: LayoutProps) {
  return (
    <main className="app">
      <header className="app-header">
        <p className="eyebrow">Isomorphic React</p>
        <h1>{title}</h1>
        {description ? <p className="lede">{description}</p> : null}
        <nav className="nav" aria-label="Main">
          <Link to="/">Home</Link>
          <Link to="/about">About</Link>
          <Link to="/users/42">Data example</Link>
        </nav>
      </header>
      <section className="app-content">{children}</section>
    </main>
  );
}
`,
  "src/routes/index.tsx": `import { Link } from "react-router-dom";
import Layout from "../shared/components/Layout.js";

export default function Home() {
  return (
    <Layout
      title="${name}"
      description="A starter for server-rendered React with file-based routes, loaders, and static generation."
    >
      <p>
        Edit <code>src/routes/index.tsx</code> to get started.
      </p>
      <ul className="list">
        <li>
          <Link to="/about">About this starter</Link> — see how routes map to files.
        </li>
        <li>
          <Link to="/users/42">Data loading example</Link> — a route with a loader and
          URL params.
        </li>
      </ul>
    </Layout>
  );
}
`,
  "src/routes/about.tsx": `import Layout from "../shared/components/Layout.js";

export default function About() {
  return (
    <Layout title="About" description="This page is rendered from a file-based route.">
      <p>
        Routes live in <code>src/routes</code>. This file is{" "}
        <code>src/routes/about.tsx</code>, so it renders at <code>/about</code>.
      </p>
      <p>
        The same React tree renders on the server for the first request, then hydrates on
        the client.
      </p>
    </Layout>
  );
}
`,
  "src/routes/users/[id].tsx": `import { Link, type LoaderFunctionArgs, useLoaderData } from "react-router-dom";
import Layout from "../../shared/components/Layout.js";

type UserLoaderData = {
  id: string;
  message: string;
};

export function loader({ params }: LoaderFunctionArgs): UserLoaderData {
  const id = params.id ?? "unknown";
  return {
    id,
    message: \`Hello from the server loader for user \${id}.\`,
  };
}

export default function UserRoute() {
  const data = useLoaderData() as UserLoaderData;

  return (
    <Layout
      title={\`User \${data.id}\`}
      description="This route loads data before rendering."
    >
      <dl className="details">
        <div>
          <dt>User ID</dt>
          <dd>{data.id}</dd>
        </div>
        <div>
          <dt>Loader message</dt>
          <dd>{data.message}</dd>
        </div>
      </dl>
      <p>
        Try another id: <Link to="/users/7">/users/7</Link>
      </p>
    </Layout>
  );
}
`,
  "src/routes/_404.tsx": `import { Link } from "react-router-dom";
import Layout from "../shared/components/Layout.js";

export default function NotFound() {
  return (
    <Layout title="Page not found" description="The page you requested does not exist.">
      <p>
        <Link to="/">Go home</Link>
      </p>
    </Layout>
  );
}
`,
  "src/shared/manifest-routes.tsx": `export { manifestToRouteObjects, type RouteModuleLike } from "@szaranger/isomorphic-react-server/manifest-routes";
`,
  "src/shared/routes.tsx": `import { RouterProvider, createMemoryRouter } from "react-router-dom";
import { routeManifest, routeModules } from "virtual:isomorphic-react/routes";
import { manifestToRouteObjects } from "./manifest-routes.js";

export function getRoutes() {
  return manifestToRouteObjects(routeManifest.routes as never, routeModules as never);
}

export function AppRoutes({ initialEntries = ["/"] }: { initialEntries?: string[] }) {
  return <RouterProvider router={createMemoryRouter(getRoutes(), { initialEntries })} />;
}
`,
  "src/client/entry.tsx": `import { StrictMode } from "react";
import { hydrateRoot } from "react-dom/client";
import { RouterProvider, createBrowserRouter } from "react-router-dom";
import { getRoutes } from "../shared/routes.js";
import "./styles.css";

const container = document.getElementById("app");
if (!container) throw new Error("App container #app not found");

const router = createBrowserRouter(getRoutes(), {
  hydrationData: (window as any).__STATIC_ROUTER_DATA__,
});

hydrateRoot(
  container,
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
`,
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

.eyebrow {
  margin: 0 0 0.5rem;
  font-size: 0.875rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--accent);
}

.lede {
  font-size: 1.125rem;
}

.nav {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem 1rem;
  margin: 1.5rem 0 0;
  padding-top: 1rem;
  border-top: 1px solid var(--border);
}

.app-content {
  margin-top: 1.5rem;
}

.list {
  padding-left: 1.25rem;
  color: var(--muted);
}

.list li + li {
  margin-top: 0.5rem;
}

.details {
  margin: 0;
}

.details > div + div {
  margin-top: 0.75rem;
}

.details dt {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--muted);
}

.details dd {
  margin: 0.25rem 0 0;
}

code {
  padding: 0.1em 0.35em;
  font-size: 0.9em;
  background: #eef3f8;
  border-radius: 0.25rem;
}
`,
  "src/server/server.tsx": `import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  createNodeApp,
  startNodeServer,
  tryServeStaticFile,
} from "@szaranger/isomorphic-react-adapter-node";
import { createWebHandler } from "@szaranger/isomorphic-react-server";

const rootDir = process.cwd();
const routesDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../routes");
const isDev = process.env.NODE_ENV !== "production";

const web = await createWebHandler({ routesDir, rootDir, isDev });

if (isDev) {
  const app = await createNodeApp({ rootDir, isDev: true, handleRequest: web });
  const port = Number(process.env.PORT || 3000);
  app.listen(port, () => console.log(\`dev server http://localhost:\${port}\`));
} else {
  const clientDir = path.resolve(rootDir, "dist/client");
  const port = Number(process.env.PORT || 3000);
  const server = await startNodeServer(
    async (req) => (await tryServeStaticFile(req, { clientDir })) ?? web(req),
    { port },
  );
  console.log("server listening", server.port);
}
`,
  "src/server/generate.ts": `import { createWebHandler } from "@szaranger/isomorphic-react-server";
import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();
const routesDir = path.resolve("src/routes");
const outDir = path.resolve("dist/static");
fs.mkdirSync(outDir, { recursive: true });

const handler = await createWebHandler({
  routesDir,
  rootDir,
  isDev: false,
  base: process.env.BASE_URL || "/",
});

// Add static routes here. Dynamic routes need a concrete path (for example /users/42).
const routes = ["/", "/about", "/users/42"];

for (const route of routes) {
  const res = await handler(new Request(new URL(route, "http://local")));
  if (!res.ok) {
    throw new Error(\`Failed to generate \${route}: \${res.status}\`);
  }
  const file = route === "/" ? "dist/static/index.html" : \`dist/static\${route}/index.html\`;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, await res.text());
}

console.log(\`Generated \${routes.length} routes to \${outDir}\`);
`,
  "README.md": `# ${name}

Scaffolded by [create-isomorphic-react-app](https://github.com/szaranger/isomorphic-javascript).

## Quick start

\`\`\`bash
npm install
npm run dev
\`\`\`

Open [http://localhost:3000](http://localhost:3000).

## Scripts

- \`npm run dev\` — start the dev server (SSR + Vite HMR)
- \`npm run typecheck\` — run TypeScript checks
- \`npm run build\` — build server and client bundles
- \`npm start\` — run the production server
- \`npm run build:static\` — build and generate static HTML

## Project structure

- \`src/routes/\` — file-based routes (\`index.tsx\`, \`about.tsx\`, \`users/[id].tsx\`, \`_404.tsx\`)
- \`src/shared/components/\` — shared UI components
- \`src/shared/routes.tsx\` — router wiring
- \`src/client/entry.tsx\` — client hydration entry
- \`src/client/styles.css\` — global styles
- \`src/server/server.tsx\` — dev/production server
- \`src/server/generate.ts\` — static HTML generation

## Add a route

Create a file in \`src/routes\`. For example, \`src/routes/hello.tsx\` becomes \`/hello\`.

For data loading, export a \`loader\` and read it with \`useLoaderData\` (see \`src/routes/users/[id].tsx\`).

Import routing components, hooks, and types from \`react-router-dom\`.

## Environment

Copy \`.env.example\` if you need to customize:

- \`PORT\` (default: \`3000\`)
- \`BASE_URL\` (default: \`/\`)
`
};

const created = [];
const skipped = [];
const merged = [];

for (const [file, content] of Object.entries(files)) {
  const full = path.join(root, file);
  fs.mkdirSync(path.dirname(full), { recursive: true });

  if (file === "package.json" && init && fs.existsSync(full)) {
    const existing = JSON.parse(fs.readFileSync(full, "utf8"));
    const template = JSON.parse(content);
    for (const section of ["scripts", "dependencies", "devDependencies"]) {
      if (!template[section]) continue;
      existing[section] = existing[section] || {};
      for (const [key, value] of Object.entries(template[section])) {
        if (!(key in existing[section])) existing[section][key] = value;
      }
    }
    if (existing.type === undefined) existing.type = template.type;
    fs.writeFileSync(full, JSON.stringify(existing, null, 2) + "\n");
    merged.push(file);
    continue;
  }

  if (init && fs.existsSync(full)) {
    skipped.push(file);
    continue;
  }

  // In init mode, don't create a scaffold README for an existing project.
  if (init && file === "README.md") {
    skipped.push(file + " (init mode)");
    continue;
  }

  fs.writeFileSync(full, content);
  created.push(file);
}

if (init) {
  console.log(`Initialized isomorphic-react in ${root}`);
  if (created.length) console.log(`  created: ${created.join(", ")}`);
  if (merged.length) console.log(`  merged:  ${merged.join(", ")}`);
  if (skipped.length) console.log(`  skipped (already exist): ${skipped.join(", ")}`);
  console.log("");
  console.log("Next: npm install && npm run dev");
} else {
  console.log(`Created ${root}`);
}
