import { Route, Routes } from "react-router-dom";
import AppHandler from "./components/AppHandler.js";
import NotFound from "./components/NotFound.js";

export const routePaths = ["/"] as const;

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<AppHandler />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
