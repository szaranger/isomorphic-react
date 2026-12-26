import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { createLogger } from "./logger.js";

async function main(): Promise<void> {
  const config = loadConfig();
  const logger = createLogger(config);
  const app = await createApp({ config, logger, rootDir: process.cwd() });

  const server = app.listen(config.port, () => {
    logger.info({ port: config.port, env: config.nodeEnv }, "server listening");
  });

  const shutdown = (signal: string) => {
    logger.info({ signal }, "shutdown started");
    server.close((err) => {
      if (err) {
        logger.error({ err }, "shutdown failed");
        process.exit(1);
      }
      logger.info("shutdown complete");
      process.exit(0);
    });

    setTimeout(() => {
      logger.error({ signal }, "forced shutdown");
      process.exit(1);
    }, 10_000).unref();
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));

  process.on("unhandledRejection", (reason) => {
    logger.error({ err: reason }, "unhandled rejection");
  });

  process.on("uncaughtException", (err) => {
    logger.fatal({ err }, "uncaught exception");
    process.exit(1);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
