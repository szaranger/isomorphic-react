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
import { createWebHandler } from "../../packages/server/src/index.js";
import { manifestToRouteObjects } from "../../packages/server/src/manifest-routes.js";

const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe("validated route search", () => {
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
