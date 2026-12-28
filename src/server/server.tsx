import path from "node:path";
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
  const server = await startNodeServer(
    async (request) => tryServeStaticFile(request, { clientDir }) ?? webHandler(request),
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

function toError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
