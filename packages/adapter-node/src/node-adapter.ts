import { type IncomingMessage, type ServerResponse, createServer } from "node:http";
import { Readable } from "node:stream";
import type { HandleRequest } from "@szaranger/isomorphic-react-core";

export type NodeServerHandle = {
  close: () => Promise<void>;
  port: number;
};

export type StartNodeServerOptions = {
  port?: number;
  hostname?: string;
};

export function createNodeHandler(handleRequest: HandleRequest) {
  return async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    try {
      const request = toWebRequest(req);
      const response = await handleRequest(request, { url: new URL(request.url) });
      await sendWebResponse(res, response);
    } catch (error) {
      if (!res.headersSent) {
        res.statusCode = 500;
        res.setHeader("content-type", "text/plain; charset=utf-8");
        res.end("Internal Server Error");
      } else {
        res.end();
      }
      console.error("[isomorphic-react:adapter-node]", error);
    }
  };
}

export async function startNodeServer(
  handleRequest: HandleRequest,
  options: StartNodeServerOptions = {},
): Promise<NodeServerHandle> {
  const port = options.port ?? 3000;
  const hostname = options.hostname ?? "0.0.0.0";
  const server = createServer(createNodeHandler(handleRequest));

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, hostname, () => {
      server.off("error", reject);
      resolve();
    });
  });

  const address = server.address();
  const actualPort = typeof address === "object" && address ? address.port : port;

  return {
    port: actualPort,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}

export function toWebRequest(req: IncomingMessage): Request {
  const protocol = "http";
  const host = req.headers.host ?? "localhost";
  const url = new URL(req.url ?? "/", `${protocol}://${host}`);

  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      for (const item of value) headers.append(key, item);
    } else {
      headers.set(key, value);
    }
  }

  const method = req.method ?? "GET";
  const hasBody = method !== "GET" && method !== "HEAD";

  return new Request(url, {
    method,
    headers,
    body: hasBody ? (Readable.toWeb(req) as unknown as BodyInit) : undefined,
    // @ts-expect-error - duplex is required by Node's Request implementation for streaming bodies
    duplex: hasBody ? "half" : undefined,
  });
}

export async function sendWebResponse(res: ServerResponse, response: Response): Promise<void> {
  res.statusCode = response.status;
  response.headers.forEach((value, key) => {
    // set-cookie may appear multiple times; undici/Headers.forEach merges, but Node needs setHeader append behavior.
    if (key.toLowerCase() === "set-cookie") {
      const existing = res.getHeader("set-cookie");
      const values = Array.isArray(existing)
        ? existing.map(String)
        : existing
          ? [String(existing)]
          : [];
      // Headers.forEach gives combined value; best effort: append.
      res.setHeader("set-cookie", [...values, value]);
      return;
    }
    res.setHeader(key, value);
  });

  if (!response.body) {
    res.end();
    return;
  }

  const reader = response.body.getReader();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) res.write(Buffer.from(value));
    }
    res.end();
  } catch (error) {
    res.destroy(error instanceof Error ? error : new Error(String(error)));
  }
}
