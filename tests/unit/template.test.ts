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

  it("rejects undefined hydration data instead of silently dropping it", () => {
    expect(() =>
      documentEnd("", {
        loaderData: { expiresAt: undefined },
      }),
    ).toThrow('Cannot serialize undefined at "$.loaderData.expiresAt".');
  });

  it("escapes serialized hydration data before embedding it in a script", () => {
    const html = documentEnd("", { value: "</script><script>&" });

    expect(html).toContain('"value":"\\u003c/script\\u003e\\u003cscript\\u003e\\u0026"');
    expect(html).not.toContain("</script><script>");
  });
});
