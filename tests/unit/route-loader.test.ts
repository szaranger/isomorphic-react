import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { loadRoutesFromDir } from "../../src/server/route-loader.js";

const tempDirs: string[] = [];

function makeRoutes(files: Record<string, string>): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "iso-route-loader-"));
  tempDirs.push(root);
  for (const [file, content] of Object.entries(files)) {
    const full = path.join(root, file);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content);
  }
  return root;
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe("loadRoutesFromDir", () => {
  it("loads file-based routes and marks unknown paths as not found", async () => {
    const routesDir = makeRoutes({
      "index.js": "export default function Index(){ return null; }\n",
      "about.js": "export default function About(){ return null; }\n",
      "_404.js": "export default function NotFound(){ return null; }\n",
    });

    const loaded = await loadRoutesFromDir(routesDir);

    expect(loaded.manifest.routes.map((r) => r.id)).toEqual(["index", "about", "_404"]);
    expect(loaded.isNotFoundPath("/")).toBe(false);
    expect(loaded.isNotFoundPath("/about")).toBe(false);
    expect(loaded.isNotFoundPath("/missing")).toBe(true);
  });

  it("merges companion .server loader/action modules without exposing them as routes", async () => {
    const routesDir = makeRoutes({
      "index.js":
        "export default function Index(){ return null; }\nexport function loader(){ return { from: 'client' }; }\n",
      "index.server.js":
        "export function loader(){ return { from: 'server' }; }\nexport function action(){ return { ok: true }; }\n",
    });

    const loaded = await loadRoutesFromDir(routesDir);

    expect(loaded.manifest.routes.map((r) => r.id)).toEqual(["index"]);
    const route = loaded.routes[0] as { loader?: () => unknown; action?: () => unknown };
    expect(typeof route.loader).toBe("function");
    expect(typeof route.action).toBe("function");
    expect(route.loader?.()).toEqual({ from: "server" });
    expect(route.action?.()).toEqual({ ok: true });
  });
});
