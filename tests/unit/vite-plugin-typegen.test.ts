import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { afterEach, describe, expect, it } from "vitest";
import { isomorphicReact } from "../../packages/vite-plugin/src/plugin.js";

const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe("route search type generation", () => {
  it("preserves validateSearch return types in generated route types", () => {
    const root = fs.mkdtempSync(path.join(process.cwd(), ".tmp-search-types-"));
    tempDirs.push(root);
    const routesDir = path.join(root, "routes");
    fs.mkdirSync(routesDir, { recursive: true });
    fs.writeFileSync(
      path.join(routesDir, "search.tsx"),
      [
        "export function validateSearch(params: URLSearchParams) {",
        "  return { page: Number(params.get('page') ?? 1), sort: params.get('sort') ?? 'newest' };",
        "}",
        "export default function SearchPage() { return null; }",
      ].join("\n"),
    );

    const plugin = isomorphicReact({
      routesDir: path.relative(process.cwd(), routesDir),
      typegen: path.relative(process.cwd(), path.join(root, "routes.gen.d.ts")),
    });
    plugin.configResolved();

    const typeTest = path.join(root, "types.test.ts");
    fs.writeFileSync(
      typeTest,
      [
        'import type { RouteSearchByPath } from "./routes.gen.js";',
        'const valid: RouteSearchByPath["/search"] = { page: 2, sort: "recent" };',
        "// @ts-expect-error page is inferred as a number",
        'const invalid: RouteSearchByPath["/search"] = { page: "2", sort: "recent" };',
        "void [valid, invalid];",
      ].join("\n"),
    );

    const program = ts.createProgram([typeTest], {
      strict: true,
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.NodeNext,
      moduleResolution: ts.ModuleResolutionKind.NodeNext,
      jsx: ts.JsxEmit.ReactJSX,
      skipLibCheck: true,
      noEmit: true,
    });
    const diagnostics = ts.getPreEmitDiagnostics(program);

    expect(
      diagnostics.map((diagnostic) =>
        ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n"),
      ),
    ).toEqual([]);
  });
});
