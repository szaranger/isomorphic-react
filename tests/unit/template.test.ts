import { describe, expect, it } from "vitest";
import { documentEnd, documentStart, getClientScripts } from "../../src/server/template.js";

describe("template", () => {
  it("renders document shell", () => {
    const html = `${documentStart({ title: "Test" })}<p>Hi</p>${documentEnd("<script></script>")}`;
    expect(html).toContain("<!doctype html>");
    expect(html).toContain("<title>Test</title>");
    expect(html).toContain('<div id="app"><p>Hi</p></div>');
  });

  it("returns dev scripts", () => {
    const scripts = getClientScripts({ isDev: true, rootDir: process.cwd() });
    expect(scripts).toContain("/@vite/client");
    expect(scripts).toContain("/src/client/entry.tsx");
  });
});
