import { describe, expect, it } from "vitest";
import { createNodeHandler } from "../../packages/adapter-node/src/index.js";
import { defineConfig } from "../../packages/core/src/index.js";

describe("framework core (phase 1)", () => {
  it("defineConfig returns the config object", () => {
    const config = defineConfig({
      routesDir: "src/routes",
      rendering: { mode: "ssr" },
    });

    expect(config.routesDir).toBe("src/routes");
    expect(config.rendering?.mode).toBe("ssr");
  });

  it("adapter-node bridges a web handler to node request/response", async () => {
    const handler = createNodeHandler(async (request) => {
      const url = new URL(request.url);
      return new Response(`hello ${url.pathname}`, {
        status: 200,
        headers: { "content-type": "text/plain; charset=utf-8" },
      });
    });

    // Minimal fake Node req/res
    const { PassThrough } = await import("node:stream");
    const req = Object.assign(new PassThrough(), {
      url: "/test",
      method: "GET",
      headers: { host: "localhost:3000" },
    }) as unknown as import("node:http").IncomingMessage;

    const chunks: Buffer[] = [];
    const headers: Record<string, string> = {};
    let statusCode = 0;
    const res = {
      setHeader(name: string, value: string) {
        headers[name.toLowerCase()] = String(value);
      },
      getHeader(name: string) {
        return headers[name.toLowerCase()];
      },
      write(chunk: Buffer | string) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        return true;
      },
      end(chunk?: Buffer | string) {
        if (chunk) {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        }
      },
    } as unknown as import("node:http").ServerResponse;
    Object.defineProperty(res, "statusCode", {
      get() {
        return statusCode;
      },
      set(v: number) {
        statusCode = v;
      },
      configurable: true,
    });
    Object.defineProperty(res, "headersSent", { get: () => false, configurable: true });

    await handler(req, res);

    expect(statusCode).toBe(200);
    expect(Buffer.concat(chunks).toString("utf-8")).toBe("hello /test");
    expect(headers["content-type"]).toContain("text/plain");
  });
});
