import { createReadStream, existsSync, statSync } from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { fileURLToPath } from "node:url";
import { startNodeServer, tryServeStaticFile } from "../../packages/adapter-node/src/index.js";
import { createWebHandler } from "../../packages/server/src/web-handler.js";
import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { createLogger } from "./logger.js";

async function main(): Promise<void> {
  const config = loadConfig();
  const logger = createLogger(config);
  const rootDir = process.cwd();
  const moduleRoutesDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../routes");
  const routesDir = moduleRoutesDir;

  if (config.nodeEnv === "development") {
    // Dev uses a Node HTTP server with Vite middleware for HMR.
    const app = await createApp({ config, logger, rootDir });
    const server = app.listen(config.port, () => {
      logger.info({ port: config.port, env: config.nodeEnv }, "server listening");
    });
    installShutdown((signal) => {
      logger.info({ signal }, "shutdown started");
      server.close((err) => {
        if (err) {
          logger.error({ err }, "shutdown failed");
          process.exit(1);
        }
        logger.info("shutdown complete");
        process.exit(0);
      });
    }, logger);
    return;
  }

  const webHandler = await createWebHandler({
    routesDir,
    rootDir,
    isDev: false,
    onError(error, phase) {
      logger.error({ err: toError(error), phase }, "ssr error");
    },
  });

  const clientDir = path.resolve(rootDir, "dist/client");
  const docsDir = path.resolve(rootDir, "docs");
  const server = await startNodeServer(
    async (request) =>
      tryServeStaticFile(request, { clientDir }) ?? tryServeDocs(request, docsDir) ?? webHandler(request),
    { port: config.port },
  );
  logger.info({ port: server.port, env: config.nodeEnv }, "server listening");

  installShutdown((signal) => {
    logger.info({ signal }, "shutdown started");
    void server.close().then(() => {
      logger.info("shutdown complete");
      process.exit(0);
    }).catch((err) => {
      logger.error({ err }, "shutdown failed");
      process.exit(1);
    });
  }, logger);

  process.on("unhandledRejection", (reason) => {
    logger.error({ err: reason }, "unhandled rejection");
  });
  process.on("uncaughtException", (err) => {
    logger.fatal({ err }, "uncaught exception");
    process.exit(1);
  });
}

function installShutdown(onShutdown: (signal: string) => void, logger: ReturnType<typeof createLogger>) {
  const handler = (signal: string) => {
    onShutdown(signal);
    setTimeout(() => {
      logger.error({ signal }, "forced shutdown");
      process.exit(1);
    }, 10_000).unref();
  };
  process.on("SIGINT", () => handler("SIGINT"));
  process.on("SIGTERM", () => handler("SIGTERM"));
}

function tryServeDocs(request: Request, docsDir: string): Response | null {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  const url = new URL(request.url);
  const pathname = decodeURIComponent(url.pathname);
  if (pathname === "/docs") {
    return new Response(null, { status: 302, headers: { location: "/docs/" } });
  }
  if (!pathname.startsWith("/docs/")) return null;
  const rel = pathname.slice("/docs/".length) || "index.html";
  const filePath = path.resolve(docsDir, rel);
  if (!filePath.startsWith(docsDir) || !existsSync(filePath)) return null;
  const stat = statSync(filePath);
  if (!stat.isFile()) return null;
  const ext = path.extname(filePath).toLowerCase();
  const contentType =
    ext === ".html" ? "text/html; charset=utf-8" :
    ext === ".css" ? "text/css; charset=utf-8" :
    ext === ".js" ? "text/javascript; charset=utf-8" :
    ext === ".svg" ? "image/svg+xml" :
    ext === ".png" ? "image/png" :
    ext === ".jpg" || ext === ".jpeg" ? "image/jpeg" :
    ext === ".webp" ? "image/webp" :
    ext === ".json" || ext === ".map" ? "application/json; charset=utf-8" :
    ext === ".woff" ? "font/woff" :
    ext === ".woff2" ? "font/woff2" :
    "application/octet-stream";
  const headers = new Headers({
    "content-type": contentType,
    "content-length": String(stat.size),
    "cache-control": "public, max-age=3600",
  });
  if (request.method === "HEAD") return new Response(null, { status: 200, headers });
  return new Response(Readable.toWeb(createReadStream(filePath)) as unknown as ReadableStream, { status: 200, headers });
}

function toError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
