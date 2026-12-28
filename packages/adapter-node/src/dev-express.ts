import path from "node:path";
import express, { type NextFunction, type Request as ExpressRequest, type Response as ExpressResponse } from "express";
import compression from "compression";
import helmet from "helmet";
import { Readable } from "node:stream";

export type WebRequestHandler = (request: Request) => Promise<Response>;

export type CreateExpressAppOptions = {
  rootDir: string;
  isDev: boolean;
  handleRequest: WebRequestHandler;
  /** Optional request logger middleware (e.g. pino-http). */
  requestLogger?: (req: ExpressRequest, res: ExpressResponse, next: NextFunction) => void;
};

export async function createExpressApp(options: CreateExpressAppOptions) {
  const { rootDir, isDev, handleRequest, requestLogger } = options;
  const app = express();
  app.disable("x-powered-by");
  if (requestLogger) app.use(requestLogger);
  app.use(helmet({ contentSecurityPolicy: isDev ? false : undefined }));
  app.use(compression());

  if (isDev) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: "custom", root: rootDir });
    app.use(vite.middlewares);
  } else {
    const clientDir = path.resolve(rootDir, "dist/client");
    app.use("/assets", express.static(path.resolve(clientDir, "assets"), { immutable: true, maxAge: "1y" }));
    app.use(express.static(clientDir, { index: false, maxAge: "1h" }));
  }

  app.get("/*", async (req: ExpressRequest, res: ExpressResponse, next: NextFunction) => {
    try {
      const webRequest = toWebRequest(req, res);
      const response = await handleRequest(webRequest);
      await sendWebResponse(res, response);
    } catch (error) {
      next(error);
    }
  });

  app.use((error: unknown, req: ExpressRequest, res: ExpressResponse, _next: NextFunction) => {
    const err = error instanceof Error ? error : new Error(String(error));
    (req as ExpressRequest & { log?: { error: (...a: unknown[]) => void } }).log?.error?.({ err }, "request failed");
    if (res.headersSent) {
      res.end();
      return;
    }
    res.status(500).type("text/plain; charset=utf-8").send("Internal Server Error");
  });

  return app;
}

function toWebRequest(req: ExpressRequest, res: ExpressResponse): Request {
  const protocol = req.protocol || "http";
  const host = req.get("host") ?? "localhost";
  const url = new URL(req.originalUrl || req.url, `${protocol}://${host}`);
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) for (const item of value) headers.append(key, item);
    else headers.set(key, value);
  }
  const controller = new AbortController();
  res.on("close", () => { if (!res.writableEnded) controller.abort(new Error("Client disconnected")); });
  const method = req.method ?? "GET";
  const hasBody = method !== "GET" && method !== "HEAD";
  return new Request(url, {
    method,
    headers,
    signal: controller.signal,
    body: hasBody ? (Readable.toWeb(req) as unknown as BodyInit) : undefined,
    // @ts-expect-error duplex required by Node fetch Request for streaming bodies
    duplex: hasBody ? "half" : undefined,
  });
}

async function sendWebResponse(res: ExpressResponse, response: Response): Promise<void> {
  res.status(response.status);
  response.headers.forEach((value, key) => {
    if (key.toLowerCase() === "set-cookie") {
      const existing = res.getHeader("set-cookie");
      const values = Array.isArray(existing) ? existing.map(String) : existing ? [String(existing)] : [];
      res.setHeader("set-cookie", [...values, value]);
      return;
    }
    res.setHeader(key, value);
  });
  if (!response.body) { res.end(); return; }
  const reader = response.body.getReader();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) res.write(Buffer.from(value));
    }
    res.end();
  } catch (error) {
    if (!res.headersSent) { res.status(500).end("Internal Server Error"); return; }
    res.destroy(error instanceof Error ? error : new Error(String(error)));
  }
}
