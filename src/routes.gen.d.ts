// Generated! by @szaranger/isomorphic-react-vite. Do not edit by hand.
// Initial route type generation (Phase 2).

export type RoutePath = "/" | "/about" | "/contact" | "/users/:id";

export type RouteParams = {
  "/users/:id": { "id": string };
};

type RouteSearchFor<Module> = Module extends { validateSearch: (...args: infer _Args) => infer Search }
  ? Search
  : never;

export type RouteSearchByPath = {
  "/": RouteSearchFor<typeof import("./routes/index.js")>;
  "/about": RouteSearchFor<typeof import("./routes/about.js")>;
  "/contact": RouteSearchFor<typeof import("./routes/contact.js")>;
  "/users/:id": RouteSearchFor<typeof import("./routes/users/[id].js")>;
};

export type RouteSearch<Path extends keyof RouteSearchByPath> = RouteSearchByPath[Path];
