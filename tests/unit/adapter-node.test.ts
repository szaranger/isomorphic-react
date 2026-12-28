import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { startNodeServer } from "../../packages/adapter-node/src/node-adapter.js";
import { createWebHandler } from "../../packages/server/src/web-handler.js";

const closers: Array<() => Promise<void>> = [];

afterEach(async () => {
  while (closers.length > 0) {
    const close = closers.pop();
    if (close) await close();
  }
});

describe("adapter-node production path", () => {
  it("serves SSR responses via startNodeServer + web handler", async () => {
    const handler = await createWebHandler({
      routesDir: path.resolve("src/routes"),
      rootDir: process.cwd(),
      isDev: false,
      base: "/",
    });

    const server = await startNodeServer(handler, { port: 0, hostname: "127.0.0.1" });
    closers.push(server.close);

    const base = `http://127.0.0.1:${server.port}`;

    const home = await fetch(`${base}/`);
    expect(home.status).toBe(200);
    const homeHtml = await home.text();
    expect(homeHtml).toContain("Hello from a server-rendered React app.");
    expect(homeHtml).toContain("window.__STATIC_ROUTER_DATA__");

    const about = await fetch(`${base}/about`);
    expect(about.status).toBe(200);
    expect(await about.text()).toContain("About this app.");

    const user = await fetch(`${base}/users/42`);
    expect(user.status).toBe(200);
    expect(await user.text()).toContain("42");

    const missing = await fetch(`${base}/missing`);
    expect(missing.status).toBe(404);
    expect(await missing.text()).toContain("Page not found");
  });
});
