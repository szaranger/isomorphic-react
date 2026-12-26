import { StrictMode } from "react";
import { hydrateRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { AppRoutes } from "../shared/routes.js";

const container = document.getElementById("app");
if (!container) {
  throw new Error("App container #app not found");
}

hydrateRoot(
  container,
  <StrictMode>
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  </StrictMode>,
);
