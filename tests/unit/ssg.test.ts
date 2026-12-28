import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { generateStaticSite } from "../../src/server/ssg.js";

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "iso-ssg-"));
  tempDirs.push(dir);
  return dir;
}

function copyDir(src: string, dest: string): void {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDir(srcPath, destPath);
    else if (entry.isFile()) fs.copyFileSync(srcPath, destPath);
  }
}

function makeProjectFixture(): string {
  const root = makeTempDir();
  copyDir(path.resolve("src"), path.join(root, "src"));
  // Resolve package imports used by src files.
  fs.symlinkSync(path.resolve("node_modules"), path.join(root, "node_modules"), "dir");
  fs.symlinkSync(path.resolve("packages"), path.join(root, "packages"), "dir");

  const manifestDir = path.join(root, "dist/client/.vite");
  fs.mkdirSync(manifestDir, { recursive: true });
  fs.writeFileSync(
    path.join(manifestDir, "manifest.json"),
    JSON.stringify({ "src/client/entry.tsx": { file: "assets/entry-test.js", css: [] } }),
  );
  fs.mkdirSync(path.join(root, "dist/client/assets"), { recursive: true });
  fs.writeFileSync(path.join(root, "dist/client/assets/entry-test.js"), "export {};\n");
  return root;
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

describe("generateStaticSite", () => {
  it("generates static HTML for static routes, dynamic params, and 404", async () => {
    const root = makeProjectFixture();
    const outDir = path.join(root, "dist/static");

    const result = await generateStaticSite({
      rootDir: root,
      outDir,
      baseUrl: "/",
      routeParams: { "users/[id]": [{ id: "42" }] },
    });

    expect(fs.existsSync(path.join(result.outDir, "index.html"))).toBe(true);
    expect(fs.existsSync(path.join(result.outDir, "about/index.html"))).toBe(true);
    expect(fs.existsSync(path.join(result.outDir, "users/42/index.html"))).toBe(true);
    expect(fs.existsSync(path.join(result.outDir, "404.html"))).toBe(true);

    const home = fs.readFileSync(path.join(result.outDir, "index.html"), "utf-8");
    expect(home).toContain("Hello from a server-rendered React app.");
    expect(home).toContain("window.__STATIC_ROUTER_DATA__");
    expect(home).toContain('src="/assets/entry-test.js"');

    const user = fs.readFileSync(path.join(result.outDir, "users/42/index.html"), "utf-8");
    expect(user).toContain("User");
    expect(user).toContain("42");

    const notFound = fs.readFileSync(path.join(result.outDir, "404.html"), "utf-8");
    expect(notFound).toContain("Page not found");
  });

  it("applies baseUrl to emitted asset URLs", async () => {
    const root = makeProjectFixture();
    const outDir = path.join(root, "dist/static");
    const result = await generateStaticSite({
      rootDir: root,
      outDir,
      baseUrl: "/isomorphic-react/",
    });
    const home = fs.readFileSync(path.join(result.outDir, "index.html"), "utf-8");
    expect(home).toContain('src="/isomorphic-react/assets/entry-test.js"');
  });
});
