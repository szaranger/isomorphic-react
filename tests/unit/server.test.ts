import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../../src/server/app.js";
import { loadConfig } from "../../src/server/config.js";
import { createLogger } from "../../src/server/logger.js";

describe("server app", () => {
  async function makeApp() {
    const config = loadConfig({ NODE_ENV: "test", PORT: "0", LOG_LEVEL: "silent" });
    return createApp({ config, logger: createLogger(config), rootDir: process.cwd() });
  }

  it("renders the home page", async () => {
    const app = await makeApp();
    const res = await request(app).get("/");

    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toContain("text/html");
    expect(res.text).toContain("<!doctype html>");
    expect(res.text).toContain("Hello from a server-rendered React app.");
  });

  it("returns 404 for unknown routes", async () => {
    const app = await makeApp();
    const res = await request(app).get("/missing");

    expect(res.status).toBe(404);
    expect(res.text).toContain("Page not found");
  });

  it("renders file-based static routes discovered from src/routes", async () => {
    const app = await makeApp();
    const res = await request(app).get("/about");

    expect(res.status).toBe(200);
    expect(res.text).toContain("About this app.");
  });

  it("renders file-based dynamic routes inside nested layouts", async () => {
    const app = await makeApp();
    const res = await request(app).get("/users/42");

    expect(res.status).toBe(200);
    expect(res.text).toContain("User:");
    expect(res.text).toContain("42");
    expect(res.text).toContain('class="users-layout"');
    expect(res.text).toContain(">User<");
  });

  it("serializes loader data for client hydration", async () => {
    const app = await makeApp();
    const res = await request(app).get("/users/42");

    expect(res.status).toBe(200);
    expect(res.text).toContain("window.__STATIC_ROUTER_DATA__");
    expect(res.text).toContain('"loaderData"');
    expect(res.text).toContain('"id":"42"');
  });

  it("streams Suspense content", async () => {
    const { mkdtempSync, writeFileSync, rmSync } = await import("node:fs");
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");

    const routesDir = mkdtempSync(join(process.cwd(), ".tmp-suspense-"));
    writeFileSync(
      join(routesDir, "index.js"),
      [
        "import React, { Suspense } from 'react';",
        "let resolved = false;",
        "let promise;",
        "function Delay() {",
        "  if (!resolved) {",
        "    if (!promise) promise = new Promise((r) => setTimeout(() => { resolved = true; r(); }, 20));",
        "    throw promise;",
        "  }",
        "  return React.createElement('p', null, 'Delayed content');",
        "}",
        "export default function Index() {",
        "  return React.createElement(Suspense, { fallback: React.createElement('p', null, 'Loading...') }, React.createElement(Delay));",
        "}",
      ].join("\n"),
    );

    try {
      const config = loadConfig({ NODE_ENV: "test", PORT: "0", LOG_LEVEL: "silent" });
      const app = await createApp({ config, logger: createLogger(config), rootDir: process.cwd(), routesDir });
      const res = await request(app).get("/");

      expect(res.status).toBe(200);
      expect(res.text).toContain("Delayed content");
    } finally {
      rmSync(routesDir, { recursive: true, force: true });
    }
  });
});

