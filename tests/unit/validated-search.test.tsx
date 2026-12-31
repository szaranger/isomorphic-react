import fs from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { RouterProvider, createMemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, expectTypeOf, it } from "vitest";
import type {
  RouteActionArgs,
  RouteLoaderArgs,
  RouteModule,
  RouteSearchProps,
} from "../../packages/core/src/index.js";
import { defineRoutes } from "../../packages/core/src/index.js";
import { createWebHandler } from "../../packages/server/src/index.js";
import { manifestToRouteObjects } from "../../packages/server/src/manifest-routes.js";
import { isomorphicReact } from "../../packages/vite-plugin/src/index.js";

const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe("validated route search", () => {
  it("uses a programmatic manifest for server routing, client generation, and route types", async () => {
    const root = fs.mkdtempSync(path.join(process.cwd(), ".tmp-programmatic-routes-"));
    tempDirs.push(root);
    const routesDir = path.join(root, "routes");
    fs.mkdirSync(routesDir);
    fs.writeFileSync(
      path.join(routesDir, "page.js"),
      [
        "import { createElement } from 'react';",
        "export function loader({ params }) { return { id: params.id }; }",
        "export default function Page() { return createElement('p', null, 'custom route'); }",
      ].join("\n"),
    );
    const routeManifest = defineRoutes([{ id: "custom", path: "item/:id", file: "page.tsx" }]);
    const plugin = isomorphicReact({
      routesDir: path.relative(process.cwd(), routesDir),
      routeManifest,
      typegen: path.relative(process.cwd(), path.join(root, "routes.gen.d.ts")),
    });
    plugin.configResolved();
    const virtualModule = plugin.load("\0virtual:isomorphic-react/routes");
    expect(virtualModule).toContain('"path": "item/:id"');
    expect(virtualModule).toContain('"file": "page.tsx"');
    expect(fs.readFileSync(path.join(root, "routes.gen.d.ts"), "utf8")).toContain('"/item/:id"');

    const handler = await createWebHandler({ routesDir, routeManifest });
    const response = await handler(new Request("http://localhost/item/42"));
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain("custom route");
    expect(html).toContain('"id":"42"');
    expect((await handler(new Request("http://localhost/page"))).status).toBe(404);
  });

  it("rejects duplicate ids, invalid index routes and unsafe module paths", () => {
    expect(() =>
      defineRoutes([
        { id: "a", file: "" },
        { id: "a", file: "" },
      ]),
    ).toThrow(/duplicate/);
    expect(() => defineRoutes([{ id: "a", index: true, path: "a", file: "a.tsx" }])).toThrow(
      /Index/,
    );
    expect(() => defineRoutes([{ id: "a", file: "../a.tsx" }])).toThrow(/Invalid route file/);
    expect(() => defineRoutes([{ id: "a", file: "C:/a.tsx" }])).toThrow(/Invalid route file/);
  });

  it("provides parsed search values to loaders and route components during SSR", async () => {
    const routesDir = fs.mkdtempSync(path.join(process.cwd(), ".tmp-search-"));
    tempDirs.push(routesDir);
    fs.writeFileSync(
      path.join(routesDir, "index.js"),
      [
        "import { createElement } from 'react';",
        "export function validateSearch(params) {",
        "  return { page: Number(params.get('page') ?? 1) };",
        "}",
        "export function loader({ search }) { return { page: search.page }; }",
        "export default function Page({ search }) {",
        "  return createElement('p', null, `page:${search.page}`);",
        "}",
      ].join("\n"),
    );

    const handler = await createWebHandler({ routesDir });
    const response = await handler(new Request("http://localhost/?page=3"));
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(html).toContain("page:3");
    expect(html).toContain('"page":3');
  });

  it("returns a 400 response when search validation rejects the URL", async () => {
    const routesDir = fs.mkdtempSync(path.join(process.cwd(), ".tmp-search-"));
    tempDirs.push(routesDir);
    fs.writeFileSync(
      path.join(routesDir, "index.js"),
      [
        "import { createElement } from 'react';",
        "export function validateSearch(params) {",
        "  const page = Number(params.get('page') ?? 1);",
        "  if (!Number.isInteger(page) || page < 1) {",
        "    throw new Response('Invalid page', { status: 400 });",
        "  }",
        "  return { page };",
        "}",
        "export default function Page({ search }) {",
        "  return createElement('p', null, `page:${search.page}`);",
        "}",
      ].join("\n"),
    );

    const handler = await createWebHandler({ routesDir });
    const response = await handler(new Request("http://localhost/?page=0"));

    expect(response.status).toBe(400);
    expect(await response.text()).toContain("400");
  });

  it("preserves the validator return type for loader and component props", () => {
    const validateSearch = (params: URLSearchParams) => ({
      page: Number(params.get("page") ?? 1),
      sort: params.get("sort") ?? "newest",
    });

    expectTypeOf<RouteLoaderArgs<typeof validateSearch>["search"]>().toEqualTypeOf<{
      page: number;
      sort: string;
    }>();
    expectTypeOf<RouteActionArgs<typeof validateSearch>["search"]>().toEqualTypeOf<{
      page: number;
      sort: string;
    }>();
    expectTypeOf<RouteSearchProps<typeof validateSearch>["search"]>().toEqualTypeOf<{
      page: number;
      sort: string;
    }>();
    type SearchRouteModule = RouteModule<unknown, typeof validateSearch>;
    expectTypeOf<
      Parameters<NonNullable<SearchRouteModule["loader"]>>[0]["search"]
    >().toEqualTypeOf<{ page: number; sort: string }>();
    expectTypeOf<Parameters<SearchRouteModule["default"]>[0]["search"]>().toEqualTypeOf<{
      page: number;
      sort: string;
    }>();
  });

  it("validates search on client navigation for both loaders and route components", async () => {
    const validateSearch = (params: URLSearchParams) => ({
      page: Number(params.get("page") ?? 1),
    });
    let loaderPage: number | undefined;
    const routes = manifestToRouteObjects([{ id: "search", index: true, file: "search.tsx" }], {
      "search.tsx": {
        validateSearch,
        loader({ search }) {
          if (
            typeof search === "object" &&
            search !== null &&
            "page" in search &&
            typeof search.page === "number"
          ) {
            loaderPage = search.page;
          }
        },
        default({ search }) {
          const page =
            typeof search === "object" &&
            search !== null &&
            "page" in search &&
            typeof search.page === "number"
              ? search.page
              : "invalid";
          return createElement("p", null, `page:${page}`);
        },
      },
    });
    const router = createMemoryRouter(routes, { initialEntries: ["/?page=2"] });

    if (!router.state.initialized) {
      await new Promise<void>((resolve) => {
        const unsubscribe = router.subscribe((state) => {
          if (state.initialized) {
            unsubscribe();
            resolve();
          }
        });
      });
    }
    expect(loaderPage).toBe(2);

    await router.navigate("/?page=6");

    expect(loaderPage).toBe(6);
    expect(renderToString(createElement(RouterProvider, { router }))).toContain("page:6");
  });
});
