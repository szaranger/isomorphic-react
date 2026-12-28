import { StrictMode } from "react";
import { hydrateRoot } from "react-dom/client";
import { RouterProvider, createBrowserRouter } from "react-router-dom";
import { getRoutes } from "../shared/routes.js";

declare global {
  interface Window {
    __STATIC_ROUTER_DATA__?: unknown;
  }
}

const container = document.getElementById("app");
if (!container) {
  throw new Error("App container #app not found");
}

const router = createBrowserRouter(getRoutes(), {
  hydrationData: window.__STATIC_ROUTER_DATA__ as never,
});

hydrateRoot(
  container,
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
  {
    onRecoverableError(error, errorInfo) {
      // Phase 4: report recoverable hydration mismatches without crashing the app.
      console.error("[hydration]", error, errorInfo);
    },
  },
);


