import type { RouteDefinition, SearchValidator } from "@szaranger/isomorphic-react-core";
import { type ComponentType, createElement } from "react";
import {
  type ActionFunctionArgs,
  type LoaderFunctionArgs,
  type RouteObject,
  isRouteErrorResponse,
  useLocation,
  useRouteError,
} from "react-router-dom";

export type { RouteDefinition };

export type RouteModuleLike = {
  default?: ComponentType<{ search?: unknown }>;
  Component?: ComponentType<{ search?: unknown }>;
  loader?: (args: LoaderFunctionArgs & { search?: unknown }) => unknown;
  action?: (args: ActionFunctionArgs & { search?: unknown }) => unknown;
  validateSearch?: SearchValidator;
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
  const loader = createLoader(mod);
  const action = createAction(mod);
  const element = Component
    ? mod?.validateSearch
      ? createElement(RouteComponent, { Component, validateSearch: mod.validateSearch })
      : createElement(Component)
    : undefined;

  if (route.index) {
    return {
      id: route.id,
      index: true,
      element,
      loader,
      action,
      errorElement: mod?.ErrorBoundary ? <mod.ErrorBoundary /> : <DefaultRouteError />,
    };
  }

  return {
    id: route.id,
    path: route.path,
    element,
    loader,
    action,
    errorElement: mod?.ErrorBoundary ? <mod.ErrorBoundary /> : <DefaultRouteError />,
    children,
  };
}

function createLoader(mod: RouteModuleLike | undefined): RouteObject["loader"] {
  const loader = typeof mod?.loader === "function" ? mod.loader : undefined;
  const validateSearch = mod?.validateSearch;
  if (!validateSearch) return loader;
  if (!loader) {
    return (args) => {
      validateSearch(new URL(args.request.url).searchParams);
    };
  }
  return (args) => {
    const search = validateSearch(new URL(args.request.url).searchParams);
    return loader({ ...args, search });
  };
}

function createAction(mod: RouteModuleLike | undefined): RouteObject["action"] {
  const action = typeof mod?.action === "function" ? mod.action : undefined;
  const validateSearch = mod?.validateSearch;
  if (!action) return undefined;
  if (!validateSearch) return action;
  return (args) => {
    const search = validateSearch(new URL(args.request.url).searchParams);
    return action({ ...args, search });
  };
}

function RouteComponent({
  Component,
  validateSearch,
}: {
  Component: ComponentType<{ search?: unknown }>;
  validateSearch: SearchValidator;
}) {
  const location = useLocation();
  const search = validateSearch(new URLSearchParams(location.search));
  return createElement(Component, { search });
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
