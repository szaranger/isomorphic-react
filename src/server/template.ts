import fs from "node:fs";
import path from "node:path";

export type ClientScriptsOptions = {
  isDev: boolean;
  rootDir: string;
  entry?: string;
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
}: ClientScriptsOptions): string {
  if (isDev) {
    return [
      '<script type="module" src="/@vite/client"></script>',
      `<script type="module" src="/${escapeAttr(entry)}"></script>`,
    ].join("\n    ");
  }

  const manifestPath = resolveManifestPath(rootDir);
  if (!manifestPath) return "";

  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8")) as Manifest;
  const manifestEntry = manifest[entry];
  if (!manifestEntry) return "";

  const css = (manifestEntry.css ?? [])
    .map((href) => `    <link rel="stylesheet" href="/${escapeAttr(href)}" />`)
    .join("\n");
  const js = `    <script type="module" src="/${escapeAttr(manifestEntry.file)}"></script>`;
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

export function documentEnd(scripts: string): string {
  const scriptsBlock = scripts ? `\n${scripts}` : "";
  return `</div>${scriptsBlock}
  </body>
</html>`;
}

function resolveManifestPath(rootDir: string): string | null {
  const candidates = [
    path.resolve(rootDir, "dist/client/.vite/manifest.json"),
    path.resolve(rootDir, "dist/client/manifest.json"),
  ];
  return candidates.find((candidate) => fs.existsSync(candidate)) ?? null;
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
