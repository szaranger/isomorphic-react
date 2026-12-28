import type { RouteDefinition } from "./router.js";

export type ScanRouteFilesOptions = {
  /** Relative route file paths (posix or OS separators). */
  files: string[];
};

/**
 * Pure route-manifest builder from relative route file paths.
 * No filesystem or bundler APIs; callers provide discovered paths.
 */
export function scanRouteFiles(relPaths: string[]): RouteDefinition[] {
  const files = relPaths
    .map((relPath) => toPosix(relPath))
    .filter((relPath) => /\.(tsx|ts|jsx|js)$/.test(relPath))
    .filter((relPath) => !/\.server\.(tsx|ts|jsx|js)$/.test(relPath))
    .map((relPath) => ({ relPath, segments: relPath.split("/") }))
    .sort((a, b) => a.relPath.localeCompare(b.relPath));

  const byDir = new Map<string, { relPath: string; segments: string[] }[]>();
  for (const file of files) {
    const dir = toPosixDir(file.relPath);
    const key = dir === "." ? "" : dir;
    const list = byDir.get(key) ?? [];
    list.push(file);
    byDir.set(key, list);
  }

  return buildRoutesForDir("", byDir);
}

function buildRoutesForDir(
  dir: string,
  byDir: Map<string, { relPath: string; segments: string[] }[]>,
): RouteDefinition[] {
  const files = byDir.get(dir) ?? [];
  const layout = files.find((f) => basenameNoExt(last(f.segments)) === "_layout");
  const notFound = files.find((f) => basenameNoExt(last(f.segments)) === "_404");
  const directRoutes: RouteDefinition[] = [];

  for (const file of files) {
    const name = basenameNoExt(last(file.segments));
    if (name === "_layout" || name === "_404") continue;
    if (name === "index") {
      directRoutes.push({ id: routeIdFromRel(file.relPath), index: true, file: file.relPath });
      continue;
    }
    const childDir = dir ? `${dir}/${name}` : name;
    const children = buildRoutesForDir(childDir, byDir);
    const route: RouteDefinition = {
      id: routeIdFromRel(file.relPath),
      path: segmentFromName(name),
      file: file.relPath,
    };
    if (children.length > 0) route.children = children;
    directRoutes.push(route);
  }

  for (const [childDir] of byDir.entries()) {
    if (parentDir(childDir) !== dir) continue;
    const dirName = childDir.slice(dir ? dir.length + 1 : 0);
    if (!dirName || dirName.includes("/")) continue;
    const hasDirectFile = files.some((f) => {
      const name = basenameNoExt(last(f.segments));
      return name !== "_layout" && name !== "_404" && name === dirName;
    });
    if (hasDirectFile) continue;
    const children = buildRoutesForDir(childDir, byDir);
    if (children.length === 0) continue;
    directRoutes.push({
      id: `dir:${childDir}`,
      path: segmentFromName(dirName),
      file: "",
      children,
    });
  }

  if (notFound) {
    directRoutes.push({ id: routeIdFromRel(notFound.relPath), path: "*", file: notFound.relPath });
  }

  const sorted = sortRoutes(directRoutes);
  detectConflicts(sorted, dir);
  if (layout) {
    return [{ id: routeIdFromRel(layout.relPath), file: layout.relPath, children: sorted }];
  }
  return sorted;
}

function sortRoutes(routes: RouteDefinition[]): RouteDefinition[] {
  return [...routes].sort((a, b) => {
    const scoreA = routeScore(a);
    const scoreB = routeScore(b);
    if (scoreA !== scoreB) return scoreA - scoreB;
    return (a.path ?? "").localeCompare(b.path ?? "") || a.id.localeCompare(b.id);
  });
}

function detectConflicts(routes: RouteDefinition[], dir: string): void {
  const seen = new Map<string, string>();
  for (const route of routes) {
    const key = route.index ? "__index__" : route.path ? normalizePathKey(route.path) : "__layout__";
    const existing = seen.get(key);
    if (existing) {
      const location = dir || "<routes>";
      throw new Error(
        `Route conflict in ${location}: "${existing}" and "${route.id}" both resolve to ${route.index ? "index" : `path "${route.path}"`}`,
      );
    }
    seen.set(key, route.id);
  }
}

function normalizePathKey(routePath: string): string {
  return routePath
    .split("/")
    .map((seg) => (seg.startsWith(":") ? ":__param__" : seg))
    .join("/");
}

function routeScore(route: RouteDefinition): number {
  if (route.index) return 0;
  const p = route.path ?? "";
  if (p === "*") return 100;
  if (p.includes(":")) return 20;
  if (p === "") return 1;
  return 10;
}

function segmentFromName(name: string): string {
  const param = /^\[(.+)\]$/.exec(name);
  if (param) return `:${param[1]}`;
  return name;
}

function basenameNoExt(filename: string): string {
  return filename.replace(/\.(tsx|ts|jsx|js)$/, "");
}

function routeIdFromRel(relPath: string): string {
  return toPosix(relPath).replace(/\.(tsx|ts|jsx|js)$/, "");
}

function toPosix(p: string): string {
  return p.split(/[/\\]/).join("/");
}

function toPosixDir(relPath: string): string {
  const idx = relPath.lastIndexOf("/");
  return idx === -1 ? "." : relPath.slice(0, idx);
}

function parentDir(dir: string): string {
  if (!dir) return "";
  const idx = dir.lastIndexOf("/");
  return idx === -1 ? "" : dir.slice(0, idx);
}

function last<T>(arr: T[]): T {
  return arr[arr.length - 1] as T;
}
