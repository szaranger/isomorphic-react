import { createReadStream, existsSync, statSync } from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";

export type StaticFileOptions = {
  clientDir: string;
  /** URL path prefixes to treat as immutable (default: ["/assets/"]) */
  immutablePrefixes?: string[];
};

export function tryServeStaticFile(request: Request, options: StaticFileOptions): Response | null {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  const url = new URL(request.url);
  const pathname = decodeURIComponent(url.pathname);
  if (pathname === "/") return null;

  const filePath = path.resolve(options.clientDir, `.${pathname}`);
  if (!filePath.startsWith(path.resolve(options.clientDir))) return null;
  if (!existsSync(filePath)) return null;
  const stat = statSync(filePath);
  if (!stat.isFile()) return null;

  const contentType = contentTypeFor(filePath);
  const headers = new Headers({ "content-type": contentType, "content-length": String(stat.size) });
  const immutable = (options.immutablePrefixes ?? ["/assets/"]).some((p) => pathname.startsWith(p));
  headers.set("cache-control", immutable ? "public, max-age=31536000, immutable" : "public, max-age=3600");
  if (request.method === "HEAD") return new Response(null, { status: 200, headers });
  const stream = Readable.toWeb(createReadStream(filePath)) as unknown as ReadableStream;
  return new Response(stream, { status: 200, headers });
}

function contentTypeFor(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case ".js": return "text/javascript; charset=utf-8";
    case ".css": return "text/css; charset=utf-8";
    case ".json":
    case ".map": return "application/json; charset=utf-8";
    case ".svg": return "image/svg+xml";
    case ".png": return "image/png";
    case ".jpg":
    case ".jpeg": return "image/jpeg";
    case ".webp": return "image/webp";
    case ".ico": return "image/x-icon";
    case ".txt": return "text/plain; charset=utf-8";
    case ".html": return "text/html; charset=utf-8";
    case ".woff": return "font/woff";
    case ".woff2": return "font/woff2";
    default: return "application/octet-stream";
  }
}
