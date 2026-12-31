import fs from "node:fs";
import path from "node:path";
import { serializeData } from "@szaranger/isomorphic-react-core";

export type ClientScriptsOptions = {
  isDev: boolean;
  rootDir: string;
  entry?: string;
  base?: string;
};

type ManifestEntry = {
  file: string;
  css?: string[];
};

type Manifest = Record<string, ManifestEntry>;

const DEFAULT_ENTRY = "src/client/entry.tsx";

export function getClientScripts({
  isDev,
  rootDir,
  entry = DEFAULT_ENTRY,
  base = "/",
}: ClientScriptsOptions): string {
  const b = normalizeBase(base);
  if (isDev) {
    return [
      `<script type="module" src="${b}@vite/client"></script>`,
      `<script type="module" src="${b}${escapeAttr(entry)}"></script>`,
    ].join("\n    ");
  }

  const manifestPath = resolveManifestPath(rootDir);
  if (!manifestPath) return "";

  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8")) as Manifest;
  const manifestEntry = manifest[entry];
  if (!manifestEntry) return "";

  const css = (manifestEntry.css ?? [])
    .map((href) => `    <link rel="stylesheet" href="${b}${escapeAttr(href)}" />`)
    .join("\n");
  const js = `    <script type="module" src="${b}${escapeAttr(manifestEntry.file)}"></script>`;
  return css ? `${css}\n${js}` : js;
}

export function documentStart(options: { title?: string; lang?: string } = {}): string {
  const title = escapeHtml(options.title ?? "Isomorphic JavaScript");
  const lang = escapeAttr(options.lang ?? "en");
  return `<!doctype html>
<html lang="${lang}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${title}</title>
  </head>
  <body>
    <div id="app">`;
}

export function documentEnd(scripts: string, hydrationData?: unknown): string {
  const dataScript =
    hydrationData === undefined ? "" : `\n    ${serializeHydrationData(hydrationData)}`;
  const scriptsBlock = scripts ? `\n${scripts}` : "";
  return `</div>${dataScript}${scriptsBlock}
  </body>
</html>`;
}

function serializeHydrationData(data: unknown): string {
  // Escape for safe embedding inside a <script> tag.
  const json = serializeData(data)
    .replaceAll("<", "\\u003c")
    .replaceAll(">", "\\u003e")
    .replaceAll("&", "\\u0026")
    .replaceAll("\u2028", "\\u2028")
    .replaceAll("\u2029", "\\u2029");
  return `<script>window.__STATIC_ROUTER_DATA__ = ${json};</script>`;
}

function resolveManifestPath(rootDir: string): string | null {
  const candidates = [
    path.resolve(rootDir, "dist/client/.vite/manifest.json"),
    path.resolve(rootDir, "dist/client/manifest.json"),
  ];
  return candidates.find((candidate) => fs.existsSync(candidate)) ?? null;
}

function normalizeBase(base: string): string {
  let b = base || "/";
  if (!b.startsWith("/")) b = `/${b}`;
  if (!b.endsWith("/")) b = `${b}/`;
  return b;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function escapeAttr(value: string): string {
  return escapeHtml(value);
}
