import path from "node:path";
import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";
import type { AppConfig } from "./config.js";
import type { Logger } from "./logger.js";
import { createWebHandler, type WebRequestHandler } from "../../packages/server/src/web-handler.js";
import { createNodeApp } from "../../packages/adapter-node/src/node-app.js";

export type CreateAppOptions = {
  config: AppConfig;
  logger: Logger;
  rootDir?: string;
  routesDir?: string;
  base?: string;
};

export async function createApp(options: CreateAppOptions) {
  const { config, logger, rootDir = process.cwd(), routesDir: routesDirOption, base = "/" } = options;
  const isDev = config.nodeEnv === "development";
  const routesDir = routesDirOption ?? resolveRoutesDir(rootDir);

  const handleRequest = await createWebHandler({
    routesDir,
    rootDir,
    isDev,
    base,
    onError(error, phase) {
      logger.error({ err: toError(error), phase }, "ssr error");
    },
  });

  return createNodeApp({
    rootDir,
    isDev,
    handleRequest,
    onRequest(req) {
      const url = req.url ?? "";
      if (url.startsWith("/@vite") || url.startsWith("/src/") || url.startsWith("/node_modules/") || url.startsWith("/@fs/")) return;
      logger.info({ method: req.method, url }, "request");
    },
  });
}

export { createWebHandler, type WebRequestHandler };

function resolveRoutesDir(rootDir: string): string {
  const fromModule = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../routes");
  if (existsSync(fromModule)) return fromModule;
  return path.resolve(rootDir, "src/routes");
}

function toError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error));
}
