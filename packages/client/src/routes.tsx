import type { RouteManifest } from "@szaranger/isomorphic-react-core";
import { type RouteModuleLike, manifestToRouteObjects } from "@szaranger/isomorphic-react-routing";
import { RouterProvider, createBrowserRouter } from "react-router-dom";
import { type HydrateAppOptions, hydrateApp } from "./hydration.js";

type RouterOptions = NonNullable<Parameters<typeof createBrowserRouter>[1]>;

export type HydrateRoutesOptions = Omit<HydrateAppOptions, "element"> & {
  routeManifest: RouteManifest;
  routeModules: Record<string, RouteModuleLike>;
  basename?: string;
};

export function hydrateRoutes(options: HydrateRoutesOptions): void {
  const { routeManifest, routeModules, basename, ...hydrationOptions } = options;
  const hydrationData = (
    window as Window & {
      __STATIC_ROUTER_DATA__?: RouterOptions["hydrationData"];
    }
  ).__STATIC_ROUTER_DATA__;
  const router = createBrowserRouter(manifestToRouteObjects(routeManifest.routes, routeModules), {
    basename,
    hydrationData,
  });
  hydrateApp({ ...hydrationOptions, element: <RouterProvider router={router} /> });
}
