import type { ComponentType } from "react";
import { isRouteErrorResponse, useRouteError, type RouteObject } from "react-router-dom";
import type { RouteDefinition } from "@szaranger/isomorphic-react-core";

export type { RouteDefinition };

export type RouteModuleLike = {
  default?: ComponentType;
  Component?: ComponentType;
  loader?: RouteObject["loader"];
  action?: RouteObject["action"];
  ErrorBoundary?: ComponentType;
};

export function manifestToRouteObjects(
  routes: RouteDefinition[],
  modules: Record<string, RouteModuleLike>,
): RouteObject[] {
  return routes.map((route) => toRouteObject(route, modules));
}

function toRouteObject(
  route: RouteDefinition,
  modules: Record<string, RouteModuleLike>,
): RouteObject {
  const mod = route.file ? modules[route.file] : undefined;
  const Component = mod?.Component ?? mod?.default;
  const children =
    route.children && route.children.length > 0
      ? manifestToRouteObjects(route.children, modules)
      : undefined;

  if (route.index) {
    return {
      id: route.id,
      index: true,
      element: Component ? <Component /> : undefined,
      loader: mod?.loader,
      action: mod?.action,
      errorElement: mod?.ErrorBoundary ? <mod.ErrorBoundary /> : <DefaultRouteError />,
    };
  }

  return {
    id: route.id,
    path: route.path,
    element: Component ? <Component /> : undefined,
    loader: mod?.loader,
    action: mod?.action,
    errorElement: mod?.ErrorBoundary ? <mod.ErrorBoundary /> : <DefaultRouteError />,
    children,
  };
}

function DefaultRouteError() {
  const error = useRouteError();
  let message = "Unexpected route error";
  if (isRouteErrorResponse(error)) {
    message = `${error.status} ${error.statusText}`.trim() || message;
  } else if (error instanceof Error && error.message) {
    message = error.message;
  }
  return (
    <div role="alert">
      <p>Something went wrong.</p>
      <p>{message}</p>
    </div>
  );
}

export function isNotFoundRouteObject(route: { path?: string; id?: string }): boolean {
  return route.path === "*" || route.id === "_404";
}
