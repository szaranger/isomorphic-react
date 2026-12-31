import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { build } from "vite";
import { describe, expect, it } from "vitest";
import { getClientScripts } from "../../packages/server/src/template.js";
import { isomorphicReact } from "../../packages/vite-plugin/src/index.js";

describe("create-isomorphic-react-app", () => {
  it("scaffolds a working template with production styles", async () => {
    const dir = path.join(process.cwd(), `.iso-create-${randomUUID()}`);
    fs.mkdirSync(dir);
    const target = path.join(dir, "my-app");
    try {
      const r = spawnSync(process.execPath, ["packages/create-app/src/index.js", target], {
        cwd: process.cwd(),
        encoding: "utf8",
      });
      expect(r.status).toBe(0);
      expect(fs.existsSync(path.join(target, "package.json"))).toBe(true);
      expect(fs.existsSync(path.join(target, "src/routes/index.tsx"))).toBe(true);
      expect(fs.existsSync(path.join(target, "src/server/server.tsx"))).toBe(true);
      expect(fs.existsSync(path.join(target, "src/client/entry.tsx"))).toBe(true);
      expect(fs.readFileSync(path.join(target, "vite.config.ts"), "utf8")).toContain(
        "isomorphicReact",
      );
      const packageJson = JSON.parse(fs.readFileSync(path.join(target, "package.json"), "utf8"));
      expect(packageJson.dependencies["@szaranger/isomorphic-react"]).toBe("^0.1.0");
      expect(packageJson.dependencies["react-router-dom"]).toBeTruthy();
      expect(packageJson.dependencies["react-router"]).toBeUndefined();
      expect(packageJson.dependencies["@szaranger/isomorphic-react-server"]).toBeUndefined();
      expect(fs.readFileSync(path.join(target, "src/routes/index.tsx"), "utf8")).toContain(
        'from "react-router-dom"',
      );
      expect(fs.readFileSync(path.join(target, "src/client/entry.tsx"), "utf8")).toContain(
        'import "./styles.css";',
      );
      expect(fs.readFileSync(path.join(target, "src/client/entry.tsx"), "utf8")).toContain(
        'from "virtual:isomorphic-react/client"',
      );
      expect(fs.existsSync(path.join(target, "src/shared/routes.tsx"))).toBe(false);
      expect(packageJson.scripts.typecheck).toBe("tsc --noEmit");
      expect(fs.existsSync(path.join(target, ".env.example"))).toBe(true);
      expect(fs.existsSync(path.join(target, "src/shared/components/Layout.tsx"))).toBe(true);
      expect(fs.existsSync(path.join(target, "src/routes/users/[id].tsx"))).toBe(true);
      expect(fs.readFileSync(path.join(target, "src/routes/users/[id].tsx"), "utf8")).toContain(
        "export function loader",
      );
      expect(fs.readFileSync(path.join(target, "src/server/generate.ts"), "utf8")).toContain(
        "/users/42",
      );
      expect(fs.readFileSync(path.join(target, "README.md"), "utf8")).toContain(
        "npm run typecheck",
      );

      await build({
        root: target,
        configFile: false,
        logLevel: "silent",
        plugins: [isomorphicReact()],
        resolve: {
          alias: {
            "@szaranger/isomorphic-react/client": path.resolve("packages/client/src/index.ts"),
            "@szaranger/isomorphic-react-routing": path.resolve("packages/routing/src/index.tsx"),
            "@szaranger/isomorphic-react-core": path.resolve("packages/core/src/index.ts"),
          },
        },
        esbuild: { jsx: "automatic" },
        build: {
          outDir: "dist/client",
          manifest: true,
          rollupOptions: { input: path.join(target, "src/client/entry.tsx") },
        },
      });
      const manifest = JSON.parse(
        fs.readFileSync(path.join(target, "dist/client/.vite/manifest.json"), "utf8"),
      );
      const cssAssets: string[] = manifest["src/client/entry.tsx"].css;
      expect(cssAssets).toHaveLength(1);
      const css = fs.readFileSync(path.join(target, "dist/client", cssAssets[0]), "utf8");
      expect(css).toContain(":focus-visible");
      expect(css).toContain("clamp(");
      expect(getClientScripts({ rootDir: target, isDev: false })).toContain(
        `<link rel="stylesheet" href="/${cssAssets[0]}"`,
      );
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("prints help without creating files", () => {
    const r = spawnSync(process.execPath, ["packages/create-app/src/index.js", "--help"], {
      cwd: process.cwd(),
      encoding: "utf8",
    });
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("Usage: create-isomorphic-react-app");
  });

  it("adds umbrella dependencies without overwriting existing app files or versions", () => {
    const dir = path.join(process.cwd(), `.iso-init-${randomUUID()}`);
    fs.mkdirSync(path.join(dir, "src/client"), { recursive: true });
    fs.writeFileSync(
      path.join(dir, "package.json"),
      JSON.stringify({
        name: "existing",
        scripts: { dev: "existing-dev" },
        dependencies: { "react-router-dom": "^7.0.0" },
      }),
    );
    fs.writeFileSync(path.join(dir, "src/client/entry.tsx"), "// existing entry\n");
    try {
      const result = spawnSync(
        process.execPath,
        ["packages/create-app/src/index.js", "--init", dir],
        {
          cwd: process.cwd(),
          encoding: "utf8",
        },
      );
      expect(result.status).toBe(0);
      const pkg = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8"));
      expect(pkg.dependencies["@szaranger/isomorphic-react"]).toBe("^0.1.0");
      expect(pkg.dependencies["react-router-dom"]).toBe("^7.0.0");
      expect(pkg.scripts.dev).toBe("existing-dev");
      expect(fs.readFileSync(path.join(dir, "src/client/entry.tsx"), "utf8")).toBe(
        "// existing entry\n",
      );
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
