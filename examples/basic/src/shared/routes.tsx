import { RouterProvider, createMemoryRouter } from "react-router-dom";
import { routeManifest, routeModules } from "virtual:isomorphic-react/routes";
import { manifestToRouteObjects } from "./manifest-routes.js";

export function getRoutes() {
  return manifestToRouteObjects(
    routeManifest.routes as Parameters<typeof manifestToRouteObjects>[0],
    routeModules as unknown as Parameters<typeof manifestToRouteObjects>[1],
  );
}

// Compatibility export used by existing tests.
export function AppRoutes({ initialEntries = ["/"] }: { initialEntries?: string[] }) {
  const router = createMemoryRouter(getRoutes(), { initialEntries });
  return <RouterProvider router={router} />;
}


