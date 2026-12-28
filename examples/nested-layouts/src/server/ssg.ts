import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createWebHandler } from "../../packages/server/src/web-handler.js";
import { scanRouteFiles, type RouteDefinition } from "../shared/route-scan.js";

export type StaticGenerateOptions = {
  rootDir?: string;
  routesDir?: string;
  outDir?: string;
  /** Base URL for the deployed site, e.g. "/" or "/isomorphic-react/". */
  baseUrl?: string;
  /** Explicit params for dynamic routes, keyed by route id (e.g. "users/[id]") or route path ("/users/:id"). */
  routeParams?: Record<string, Array<Record<string, string>>>;
  /** Extra concrete paths to generate (must start with "/"). */
  extraPaths?: string[];
};

export type StaticGenerateResult = {
  outDir: string;
  files: string[];
  paths: string[];
};

export async function generateStaticSite(options: StaticGenerateOptions = {}): Promise<StaticGenerateResult> {
  const rootDir = path.resolve(options.rootDir ?? process.cwd());
  const outDir = path.resolve(rootDir, options.outDir ?? "dist/static");
  const routesDir = path.resolve(rootDir, options.routesDir ?? "src/routes");
  const baseUrl = normalizeBaseUrl(options.baseUrl ?? "/");

  const relFiles = collectRouteFiles(routesDir).map((full) => toPosix(path.relative(routesDir, full)));
  const manifestRoutes = scanRouteFiles(relFiles);

  const staticPaths = enumerateStaticPaths(manifestRoutes, options.routeParams ?? {});
  const allPaths = [...new Set([...staticPaths, ...(options.extraPaths ?? [])])].sort(sortPaths);
  if (!allPaths.includes("/")) allPaths.unshift("/");

  const handle = await createWebHandler({ routesDir, rootDir, isDev: false, base: baseUrl });

  // Prepare output and copy client assets.
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });
  copyClientAssets(rootDir, outDir);

  const files: string[] = [];

  for (const routePath of allPaths) {
    // Request the app route path (routes are root-relative); baseUrl is applied to emitted asset URLs.
    const url = new URL(routePath, "http://static.local");
    const response = await handle(new Request(url));
    if (response.status >= 400 && routePath !== "/404") {
      // Skip failing paths except explicit 404 generation; surface real failures.
      const body = await response.text();
      throw new Error(`SSG failed for ${routePath}: ${response.status}\n${body.slice(0, 500)}`);
    }
    const html = await response.text();
    const filePath = routePathToFile(outDir, routePath);
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, html);
    files.push(filePath);
  }

  // Always emit 404.html
  const notFoundResponse = await handle(new Request(new URL("/__not_found__", "http://static.local")));
  const notFoundHtml = await notFoundResponse.text();
  const notFoundFile = path.join(outDir, "404.html");
  fs.writeFileSync(notFoundFile, notFoundHtml);
  files.push(notFoundFile);

  return { outDir, files, paths: allPaths };
}

function enumerateStaticPaths(
  routes: RouteDefinition[],
  routeParams: Record<string, Array<Record<string, string>>>,
  parent = "",
): string[] {
  const out: string[] = [];
  for (const route of routes) {
    if (route.path === "*") continue;
    if (route.index) {
      out.push(parent || "/");
      continue;
    }
    if (!route.path) {
      if (route.children) out.push(...enumerateStaticPaths(route.children, routeParams, parent));
      continue;
    }

    const full = joinPaths(parent, route.path);
    const params = extractParams(full);
    if (params.length === 0) {
      if (route.file) out.push(full);
      if (route.children) out.push(...enumerateStaticPaths(route.children, routeParams, full));
      continue;
    }

    const entries = routeParams[route.id] ?? routeParams[full] ?? [];
    for (const entry of entries) {
      const concrete = applyParams(full, entry);
      out.push(concrete);
      if (route.children) {
        // For now dynamic parent params are not expanded into children automatically.
        out.push(...enumerateStaticPaths(route.children, routeParams, concrete));
      }
    }
  }
  return [...new Set(out)];
}

function extractParams(routePath: string): string[] {
  return routePath
    .split("/")
    .filter((seg) => seg.startsWith(":"))
    .map((seg) => seg.slice(1));
}

function applyParams(routePath: string, params: Record<string, string>): string {
  return routePath
    .split("/")
    .map((seg) => {
      if (!seg.startsWith(":")) return seg;
      const name = seg.slice(1);
      const value = params[name];
      if (value == null) throw new Error(`Missing param "${name}" for route ${routePath}`);
      return encodeURIComponent(value);
    })
    .join("/");
}

function routePathToFile(outDir: string, routePath: string): string {
  const clean = routePath === "/" ? "" : routePath.replace(/^\/+|\/+$/g, "");
  if (!clean) return path.join(outDir, "index.html");
  return path.join(outDir, clean, "index.html");
}

function copyClientAssets(rootDir: string, outDir: string): void {
  const clientDir = path.resolve(rootDir, "dist/client");
  if (!fs.existsSync(clientDir)) return;
  copyDir(clientDir, outDir);
}

function copyDir(src: string, dest: string): void {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDir(srcPath, destPath);
    else if (entry.isFile()) fs.copyFileSync(srcPath, destPath);
  }
}

function collectRouteFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...collectRouteFiles(full));
    else if (entry.isFile() && /\.(tsx|ts|jsx|js)$/.test(entry.name)) out.push(full);
  }
  return out;
}

function joinPaths(parent: string, child: string): string {
  const base = parent === "/" ? "" : parent;
  const seg = child.startsWith("/") ? child : `/${child}`;
  return `${base}${seg}` || "/";
}

function normalizeBaseUrl(base: string): string {
  if (!base.startsWith("/")) base = `/${base}`;
  if (!base.endsWith("/")) base = `${base}/`;
  return base;
}

function joinBase(baseUrl: string, routePath: string): string {
  const base = baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
  const p = routePath.startsWith("/") ? routePath : `/${routePath}`;
  return `${base}${p}` || "/";
}

function sortPaths(a: string, b: string): number {
  if (a === "/") return -1;
  if (b === "/") return 1;
  return a.localeCompare(b);
}

function toPosix(p: string): string {
  return p.split(path.sep).join("/");
}
