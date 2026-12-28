import fs from "node:fs";
import path from "node:path";
import type { RouteDefinition } from "@isomorphic-react/core";
import { scanRouteFiles } from "../../../core/src/route-scan.js";


export type ScanRoutesOptions = {
  routesDir: string;
  extensions?: string[];
};

const DEFAULT_EXTENSIONS = [".tsx", ".ts", ".jsx", ".js"];

/**
 * Scan a routes directory and produce a deterministic route manifest.
 * Filesystem wrapper around core's pure scanRouteFiles().
 */
export function scanRoutes(options: ScanRoutesOptions): RouteDefinition[] {
  const extensions = options.extensions ?? DEFAULT_EXTENSIONS;
  const routesDir = path.resolve(options.routesDir);
  if (!fs.existsSync(routesDir)) return [];

  const relPaths = collectRouteFiles(routesDir, extensions)
    .map((absPath) => toPosix(path.relative(routesDir, absPath)))
    .sort((a, b) => a.localeCompare(b));

  // Filter by extension is already done by collectRouteFiles, but keep pure scanner contract clear.
  return scanRouteFiles(relPaths.filter((p) => extensions.includes(path.extname(p))));
}

function collectRouteFiles(dir: string, extensions: string[]): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectRouteFiles(full, extensions));
    } else if (entry.isFile() && extensions.includes(path.extname(entry.name))) {
      out.push(full);
    }
  }
  return out;
}

function toPosix(p: string): string {
  return p.split(path.sep).join("/");
}
