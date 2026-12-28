import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";

describe("create-isomorphic-app", () => {
  it("scaffolds a working template", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "iso-create-"));
    const target = path.join(dir, "my-app");
    const r = spawnSync(process.execPath, ["packages/create-app/src/index.js", target], {
      cwd: process.cwd(),
      encoding: "utf8",
    });
    expect(r.status).toBe(0);
    expect(fs.existsSync(path.join(target, "package.json"))).toBe(true);
    expect(fs.existsSync(path.join(target, "src/routes/index.tsx"))).toBe(true);
    expect(fs.existsSync(path.join(target, "src/server/server.tsx"))).toBe(true);
    expect(fs.existsSync(path.join(target, "src/client/entry.tsx"))).toBe(true);
    expect(fs.readFileSync(path.join(target, "vite.config.ts"), "utf8")).toContain("isomorphicReact");
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
