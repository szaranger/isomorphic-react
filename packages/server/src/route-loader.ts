import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  type RouteDefinition,
  type RouteManifest,
  defineRoutes,
  scanRouteFiles,
} from "@szaranger/isomorphic-react-core";
import type { RouteObject } from "react-router-dom";
import { type RouteModuleLike, manifestToRouteObjects } from "./manifest-routes.js";

export type LoadedRoutes = {
  routes: RouteObject[];
  manifest: { routes: RouteDefinition[] };
  isNotFoundPath: (pathname: string) => boolean;
};

export async function loadRoutesFromDir(
  routesDir: string,
  configuredManifest?: RouteManifest,
): Promise<LoadedRoutes> {
  const abs = path.resolve(routesDir);
  const manifestRoutes = configuredManifest
    ? defineRoutes(configuredManifest.routes).routes
    : scanRouteFiles(collectRouteFiles(abs).map((full) => toPosix(path.relative(abs, full))));
  const modules = await importRouteModules(abs, manifestRoutes);
  const routes = manifestToRouteObjects(manifestRoutes, modules);

  const knownPaths = new Set(flattenPaths(manifestRoutes));
  return {
    routes,
    manifest: { routes: manifestRoutes },
    isNotFoundPath(pathname: string) {
      const p = pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
      return !knownPaths.has(p) && !matchesDynamicPath(p, manifestRoutes);
    },
  };
}

async function importRouteModules(
  routesDir: string,
  routes: RouteDefinition[],
): Promise<Record<string, RouteModuleLike>> {
  const files = collectFiles(routes);
  const entries = await Promise.all(
    files.map(async (file) => {
      const sourcePath = path.resolve(routesDir, file);
      const compiledPath = sourcePath.replace(/\.(tsx|ts|jsx)$/, ".js");
      const abs =
        !fs.existsSync(sourcePath) && fs.existsSync(compiledPath) ? compiledPath : sourcePath;
      const mod = (await import(pathToFileURL(abs).href)) as RouteModuleLike;
      const serverMod = await importOptionalServerModule(abs);
      // Server-only companion can provide loader/action without being bundled for client.
      const merged: RouteModuleLike = serverMod
        ? { ...mod, ...serverMod, default: mod.default ?? serverMod.default }
        : mod;
      return [file, merged] as const;
    }),
  );
  return Object.fromEntries(entries);
}

async function importOptionalServerModule(routeAbsPath: string): Promise<RouteModuleLike | null> {
  const ext = path.extname(routeAbsPath);
  const base = routeAbsPath.slice(0, -ext.length);
  const candidates = [".server.tsx", ".server.ts", ".server.jsx", ".server.js"]
    .map((e) => `${base}${e}`)
    .filter((p) => fs.existsSync(p));

  for (const candidate of candidates) {
    return (await import(pathToFileURL(candidate).href)) as RouteModuleLike;
  }
  return null;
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

function collectFiles(routes: RouteDefinition[]): string[] {
  const out: string[] = [];
  const visit = (items: RouteDefinition[]) => {
    for (const route of items) {
      if (route.file) out.push(route.file);
      if (route.children) visit(route.children);
    }
  };
  visit(routes);
  return [...new Set(out)];
}

function flattenPaths(routes: RouteDefinition[], parent = ""): string[] {
  const out: string[] = [];
  for (const route of routes) {
    if (route.path === "*") continue;
    if (route.index) {
      out.push(parent || "/");
      continue;
    }
    if (route.path) {
      const full = joinPaths(parent, route.path);
      if (!route.path.includes(":")) out.push(full);
      if (route.children) out.push(...flattenPaths(route.children, full));
    } else if (route.children) {
      out.push(...flattenPaths(route.children, parent));
    }
  }
  return out;
}

function matchesDynamicPath(pathname: string, routes: RouteDefinition[], parent = ""): boolean {
  for (const route of routes) {
    if (route.path === "*") continue;
    if (route.index) {
      if (pathname === (parent || "/")) return true;
      continue;
    }
    if (route.path) {
      const full = joinPaths(parent, route.path);
      const selfMatches = pathToRegex(full).test(pathname);
      if (route.children && route.children.length > 0) {
        if (matchesDynamicPath(pathname, route.children, full)) return true;
        if (selfMatches) return true;
      } else if (selfMatches) {
        return true;
      }
    } else if (route.children) {
      if (matchesDynamicPath(pathname, route.children, parent)) return true;
    }
  }
  return false;
}

function pathToRegex(routePath: string): RegExp {
  const escaped = routePath
    .split("/")
    .map((seg) => {
      if (seg.startsWith(":")) return "[^/]+";
      return seg.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    })
    .join("/");
  return new RegExp(`^${escaped}$`);
}

function joinPaths(parent: string, child: string): string {
  const base = parent === "/" ? "" : parent;
  const seg = child.startsWith("/") ? child : `/${child}`;
  return `${base}${seg}` || "/";
}

function toPosix(p: string): string {
  return p.split(path.sep).join("/");
}
