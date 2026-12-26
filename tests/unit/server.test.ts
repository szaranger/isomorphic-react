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
});
