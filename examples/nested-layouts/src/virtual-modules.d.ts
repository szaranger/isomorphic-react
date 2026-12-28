/// <reference types="vite/client" />

declare module "virtual:isomorphic-react/routes" {
  export type RouteDefinition = {
    id: string;
    path?: string;
    index?: boolean;
    file: string;
    children?: RouteDefinition[];
  };

  export type RouteModule = {
    default?: (props?: unknown) => unknown;
    Component?: (props?: unknown) => unknown;
    loader?: (...args: unknown[]) => unknown;
    action?: (...args: unknown[]) => unknown;
    ErrorBoundary?: (props?: unknown) => unknown;
  };

  export const routeManifest: { routes: RouteDefinition[] };
  export const routeModules: Record<string, RouteModule>;
}
