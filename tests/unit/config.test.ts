import { describe, expect, it } from "vitest";
import { loadConfig } from "../../src/server/config.js";

describe("loadConfig", () => {
  it("returns defaults in development", () => {
    const config = loadConfig({ NODE_ENV: "development" });
    expect(config.nodeEnv).toBe("development");
    expect(config.port).toBe(3000);
    expect(config.logLevel).toBe("debug");
  });

  it("parses port and production defaults", () => {
    const config = loadConfig({ NODE_ENV: "production", PORT: "8080" });
    expect(config.port).toBe(8080);
    expect(config.logLevel).toBe("info");
  });

  it("rejects invalid port", () => {
    expect(() => loadConfig({ PORT: "-1" })).toThrow(/Invalid PORT/);
    expect(() => loadConfig({ PORT: "abc" })).toThrow(/Invalid PORT/);
  });

  it("rejects invalid NODE_ENV", () => {
    expect(() => loadConfig({ NODE_ENV: "nope" })).toThrow(/Invalid NODE_ENV/);
  });
});
