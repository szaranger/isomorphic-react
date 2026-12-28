import { renderToString } from "react-dom/server";
import { RouterProvider, createMemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { AppRoutes, getRoutes } from "../../src/shared/routes.js";

async function renderRoute(path: string): Promise<string> {
  // Use AppRoutes for the simple case; for data-loader routes wait for initialization.
  const router = createMemoryRouter(getRoutes(), { initialEntries: [path] });
  if (!router.state.initialized) {
    await new Promise<void>((resolve) => {
      const unsub = router.subscribe((state) => {
        if (state.initialized) {
          unsub();
          resolve();
        }
      });
    });
  }
  return renderToString(<RouterProvider router={router} />);
}

describe("app routes", () => {
  it("renders the home page", async () => {
    const html = await renderRoute("/");
    expect(html).toContain("Hello from a server-rendered React app.");
  });

  it("renders 404 page for unknown routes", async () => {
    const html = await renderRoute("/missing");
    expect(html).toContain("Page not found");
  });

  it("renders file-based static routes", async () => {
    const html = await renderRoute("/about");
    expect(html).toContain("About this app.");
  });

  it("renders dynamic route params inside nested layout", async () => {
    const html = await renderRoute("/users/42");
    expect(html).toContain("User");
    expect(html).toContain("42");
  });
});

describe("route error handling", () => {
  it("renders default error UI when a loader throws", async () => {
    const { manifestToRouteObjects } = await import("../../src/shared/manifest-routes.js");
    const routes = manifestToRouteObjects(
      [{ id: "boom", path: "/", file: "boom.tsx" }],
      {
        "boom.tsx": {
          default: function Boom() {
            return <p>ok</p>;
          },
          loader() {
            throw new Error("Loader failed");
          },
        },
      },
    );
    const router = createMemoryRouter(routes, { initialEntries: ["/"] });
    if (!router.state.initialized) {
      await new Promise<void>((resolve) => {
        const unsub = router.subscribe((state) => {
          if (state.initialized) {
            unsub();
            resolve();
          }
        });
      });
    }
    const html = renderToString(<RouterProvider router={router} />);
    expect(html).toContain("Something went wrong.");
    expect(html).toContain("Loader failed");
  });
});
