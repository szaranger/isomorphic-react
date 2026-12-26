import path from "node:path";
import { PassThrough } from "node:stream";
import compression from "compression";
import express, {
  type NextFunction,
  type Request as ExpressRequest,
  type Response as ExpressResponse,
} from "express";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import { type ReactElement, StrictMode } from "react";
import { renderToPipeableStream } from "react-dom/server";
import { StaticRouter } from "react-router-dom";
import { AppRoutes, routePaths } from "../shared/routes.js";
import type { AppConfig } from "./config.js";
import type { Logger } from "./logger.js";
import { documentEnd, documentStart, getClientScripts } from "./template.js";

export type CreateAppOptions = {
  config: AppConfig;
  logger: Logger;
  rootDir?: string;
};

export async function createApp({ config, logger, rootDir = process.cwd() }: CreateAppOptions) {
  const app = express();
  const isDev = config.nodeEnv === "development";

  app.disable("x-powered-by");
  app.use(
    pinoHttp({
      logger,
      autoLogging: {
        ignore: (req) => {
          const url = (req as { url?: string }).url ?? "";
          return (
            url.startsWith("/@vite") ||
            url.startsWith("/src/") ||
            url.startsWith("/node_modules/") ||
            url.startsWith("/@fs/")
          );
        },
      },
    }),
  );
  app.use(
    helmet({
      contentSecurityPolicy: isDev ? false : undefined,
    }),
  );
  app.use(compression());

  if (isDev) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "custom",
      root: rootDir,
    });
    app.use(vite.middlewares);
  } else {
    const clientDir = path.resolve(rootDir, "dist/client");
    app.use(
      "/assets",
      express.static(path.resolve(clientDir, "assets"), {
        immutable: true,
        maxAge: "1y",
      }),
    );
    app.use(express.static(clientDir, { index: false, maxAge: "1h" }));
  }

  app.get("/*", async (req: ExpressRequest, res: ExpressResponse, next: NextFunction) => {
    try {
      const isNotFound = !routePaths.includes(req.path as (typeof routePaths)[number]);
      const scripts = getClientScripts({ isDev, rootDir });
      await streamHtml({
        res,
        statusCode: isNotFound ? 404 : 200,
        scripts,
        element: (
          <StrictMode>
            <StaticRouter location={req.url}>
              <AppRoutes />
            </StaticRouter>
          </StrictMode>
        ),
      });
    } catch (error) {
      next(error);
    }
  });

  app.use((error: unknown, req: ExpressRequest, res: ExpressResponse, _next: NextFunction) => {
    const err = error instanceof Error ? error : new Error("Unknown error");
    req.log.error({ err }, "request failed");

    if (res.headersSent) {
      res.end();
      return;
    }

    res.status(500).type("text/plain; charset=utf-8").send("Internal Server Error");
  });

  return app;
}

function streamHtml({
  res,
  statusCode,
  scripts,
  element,
}: {
  res: ExpressResponse;
  statusCode: number;
  scripts: string;
  element: ReactElement;
}): Promise<void> {
  return new Promise((resolve, reject) => {
    let shellStarted = false;

    const { pipe, abort } = renderToPipeableStream(element, {
      onShellReady() {
        shellStarted = true;
        res.status(statusCode);
        res.setHeader("content-type", "text/html; charset=utf-8");
        res.write(documentStart());

        const body = new PassThrough();
        body.on("data", (chunk: Buffer) => {
          res.write(chunk);
        });
        body.on("end", () => {
          res.write(documentEnd(scripts));
          res.end();
          resolve();
        });
        body.on("error", (error) => {
          if (!res.writableEnded) {
            res.destroy(error as Error);
          }
          reject(error);
        });

        pipe(body);
      },
      onShellError(error) {
        reject(error);
      },
      onError(error) {
        if (!shellStarted) return;
        void error;
      },
    });

    res.on("close", () => {
      if (!res.writableEnded) {
        abort();
      }
    });
  });
}
