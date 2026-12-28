import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { generateStaticSite } from "../../src/server/ssg.js";

const tempDirs: string[] = [];
const servers: http.Server[] = [];

function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "iso-static-preview-"));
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

async function serveDir(dir: string): Promise<string> {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    let filePath = path.join(dir, decodeURIComponent(url.pathname));
    if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
      filePath = path.join(filePath, "index.html");
    }
    if (!fs.existsSync(filePath)) {
      const notFound = path.join(dir, "404.html");
      if (fs.existsSync(notFound)) {
        res.statusCode = 404;
        res.setHeader("content-type", "text/html; charset=utf-8");
        fs.createReadStream(notFound).pipe(res);
        return;
      }
      res.statusCode = 404;
      res.end("Not found");
      return;
    }
    res.statusCode = 200;
    if (filePath.endsWith(".html")) res.setHeader("content-type", "text/html; charset=utf-8");
    if (filePath.endsWith(".js")) res.setHeader("content-type", "text/javascript; charset=utf-8");
    fs.createReadStream(filePath).pipe(res);
  });
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  const addr = server.address();
  const port = typeof addr === "object" && addr ? addr.port : 0;
  return `http://127.0.0.1:${port}`;
}

afterEach(async () => {
  for (const server of servers.splice(0)) {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
  for (const dir of tempDirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

describe("static preview smoke", () => {
  it("serves generated static output", async () => {
    const root = makeProjectFixture();
    const outDir = path.join(root, "dist/static");
    await generateStaticSite({
      rootDir: root,
      outDir,
      baseUrl: "/",
      routeParams: { "users/[id]": [{ id: "42" }] },
    });

    const base = await serveDir(outDir);

    const home = await (await fetch(`${base}/`)).text();
    expect(home).toContain("Hello from a server-rendered React app.");

    const about = await (await fetch(`${base}/about/`)).text();
    expect(about).toContain("About this app.");

    const user = await (await fetch(`${base}/users/42/`)).text();
    expect(user).toContain("42");

    const missing = await fetch(`${base}/nope/`);
    expect(missing.status).toBe(404);
    const missingHtml = await missing.text();
    expect(missingHtml).toContain("Page not found");
  });
});
