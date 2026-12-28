import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { scanRoutes } from "../../packages/vite-plugin/src/routes/scan.js";

const tempDirs: string[] = [];

function makeRoutes(files: string[]): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "iso-routes-"));
  tempDirs.push(root);
  for (const file of files) {
    const full = path.join(root, file);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, "export default function Route(){return null}\n");
  }
  return root;
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe("scanRoutes", () => {
  it("discovers index and static routes", () => {
    const routesDir = makeRoutes(["index.tsx", "about.tsx"]);
    const routes = scanRoutes({ routesDir });

    expect(routes).toEqual([
      { id: "index", index: true, file: "index.tsx" },
      { id: "about", path: "about", file: "about.tsx" },
    ]);
  });

  it("discovers dynamic params and nested routes", () => {
    const routesDir = makeRoutes(["index.tsx", "users/[id].tsx"]);
    const routes = scanRoutes({ routesDir });

    expect(routes).toEqual([
      { id: "index", index: true, file: "index.tsx" },
      {
        id: "dir:users",
        path: "users",
        file: "",
        children: [{ id: "users/[id]", path: ":id", file: "users/[id].tsx" }],
      },
    ]);
  });

  it("supports layout routes", () => {
    const routesDir = makeRoutes(["_layout.tsx", "index.tsx", "about.tsx"]);
    const routes = scanRoutes({ routesDir });

    expect(routes).toEqual([
      {
        id: "_layout",
        file: "_layout.tsx",
        children: [
          { id: "index", index: true, file: "index.tsx" },
          { id: "about", path: "about", file: "about.tsx" },
        ],
      },
    ]);
  });

  it("adds not-found route as catch-all", () => {
    const routesDir = makeRoutes(["index.tsx", "_404.tsx"]);
    const routes = scanRoutes({ routesDir });

    expect(routes).toEqual([
      { id: "index", index: true, file: "index.tsx" },
      { id: "_404", path: "*", file: "_404.tsx" },
    ]);
  });

  it("throws on conflicting route files", () => {
    const routesDir = makeRoutes(["about.tsx", "about.ts"]);
    expect(() => scanRoutes({ routesDir })).toThrow(/Route conflict/);
  });

  it("throws on conflicting dynamic param names at same level", () => {
    const routesDir = makeRoutes(["users/[id].tsx", "users/[slug].tsx"]);
    expect(() => scanRoutes({ routesDir })).toThrow(/Route conflict/);
  });
});
