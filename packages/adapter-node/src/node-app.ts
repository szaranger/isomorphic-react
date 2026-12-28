import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import path from "node:path";
import { Readable } from "node:stream";

export type WebRequestHandler = (request: Request) => Promise<Response>;

export type CreateNodeAppOptions = {
  rootDir: string;
  isDev: boolean;
  handleRequest: WebRequestHandler;
  /** Optional request logger (called before handling). */
  onRequest?: (req: IncomingMessage) => void;
};

export async function createNodeApp(options: CreateNodeAppOptions) {
  const { rootDir, isDev, handleRequest, onRequest } = options;

  let viteMiddlewares: ((req: IncomingMessage, res: ServerResponse, next: () => void) => void) | undefined;
  if (isDev) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: "custom", root: rootDir });
    viteMiddlewares = vite.middlewares as unknown as typeof viteMiddlewares;
  }

  const clientDir = path.resolve(rootDir, "dist/client");

  const server = createServer(async (req, res) => {
    try {
      onRequest?.(req);

      if (viteMiddlewares) {
        const handled = await runMiddlewares(viteMiddlewares, req, res);
        if (handled || res.writableEnded) return;
      } else {
        const staticRes = tryServeStatic(clientDir, req);
        if (staticRes) {
          await sendWebResponse(res, staticRes);
          return;
        }
      }

      const webRequest = toWebRequest(req, res);
      const response = await handleRequest(webRequest);
      await sendWebResponse(res, response);
    } catch (error) {
      if (!res.headersSent) {
        res.statusCode = 500;
        res.setHeader("content-type", "text/plain; charset=utf-8");
        res.end("Internal Server Error");
      } else {
        res.end();
      }
      console.error(error);
    }
  });

  return server;
}

// Back-compat names
export const createExpressApp = createNodeApp;
export type CreateExpressAppOptions = CreateNodeAppOptions;

function runMiddlewares(
  mw: (req: IncomingMessage, res: ServerResponse, next: () => void) => void,
  req: IncomingMessage,
  res: ServerResponse,
): Promise<boolean> {
  return new Promise((resolve) => {
    let settled = false;
    const done = (value: boolean) => {
      if (settled) return;
      settled = true;
      res.off("finish", onFinish);
      res.off("close", onFinish);
      resolve(value);
    };
    const onFinish = () => done(true);
    res.on("finish", onFinish);
    res.on("close", onFinish);
    try {
      mw(req, res, () => done(res.writableEnded));
    } catch {
      done(res.writableEnded);
    }
  });
}

function toWebRequest(req: IncomingMessage, res: ServerResponse): Request {
  const protocol = "http";
  const host = req.headers.host ?? "localhost";
  const url = new URL(req.url ?? "/", `${protocol}://${host}`);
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
    body: hasBody ? (Readable.toWeb(req as unknown as import("node:stream").Readable) as unknown as BodyInit) : undefined,
    // @ts-expect-error duplex required by Node fetch Request for streaming bodies
    duplex: hasBody ? "half" : undefined,
  });
}

async function sendWebResponse(res: ServerResponse, response: Response): Promise<void> {
  res.statusCode = response.status;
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
    if (!res.headersSent) { res.statusCode = 500; res.end("Internal Server Error"); return; }
    res.destroy(error instanceof Error ? error : new Error(String(error)));
  }
}

function tryServeStatic(clientDir: string, req: IncomingMessage): Response | null {
  if (req.method !== "GET" && req.method !== "HEAD") return null;
  const url = new URL(req.url ?? "/", "http://localhost");
  const pathname = decodeURIComponent(url.pathname);
  if (pathname === "/") return null;
  const filePath = path.resolve(clientDir, `.${pathname}`);
  if (!filePath.startsWith(clientDir)) return null;
  if (!existsSync(filePath)) return null;
  const stat = statSync(filePath);
  if (!stat.isFile()) return null;
  const ext = path.extname(filePath).toLowerCase();
  const contentType = ext === ".js" ? "text/javascript; charset=utf-8" : ext === ".css" ? "text/css; charset=utf-8" : ext === ".html" ? "text/html; charset=utf-8" : "application/octet-stream";
  const headers = new Headers({ "content-type": contentType, "content-length": String(stat.size) });
  headers.set("cache-control", pathname.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "public, max-age=3600");
  if (req.method === "HEAD") return new Response(null, { status: 200, headers });
  return new Response(Readable.toWeb(createReadStream(filePath)) as unknown as ReadableStream, { status: 200, headers });
}
