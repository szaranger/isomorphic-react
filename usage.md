# Usage

## Choosing isomorphic-react

Choose isomorphic-react when you want a React application with file-based
routing, route loaders and actions, server-side rendering or static generation,
and Vite-based development. The framework owns route discovery, data handling,
SSR, and hydration; React Router remains the routing foundation and its UI and
navigation APIs are available to route modules. The Node adapter provides a
server deployment path, while static output can be deployed without a Node
runtime.

Consider the alternatives when their conventions or ecosystem better fit your
project:

- [Next.js](https://nextjs.org/) if you prefer its integrated framework
  conventions and ecosystem.
- [React Router v7](https://reactrouter.com/) if you want to use its framework
  mode and conventions directly.
- [TanStack Start](https://tanstack.com/start/latest) if its TanStack-centered
  full-stack approach fits your application.
- [Astro](https://astro.build/) for a content-first site that fits its islands
  and multi-framework model.

This project is evolving, and its ecosystem and production track record are
smaller than those of established frameworks. Check the examples and package
publication status before adopting it, particularly if your project depends on
a mature integration or deployment ecosystem. See the
[architecture overview](./architecture/target-architecture.md) for the design
goals and boundaries.

## Create / add to a project

```bash
# new app
npx create-isomorphic-react-app my-app

# add to an existing project (skips existing files, merges package.json)
npx create-isomorphic-react-app --init
```

## Dev

```bash
npm run dev
# or
npm run cli -- dev
```

## Build + start (Node SSR)

```bash
npm run build
npm run start
# or
npm run cli -- preview
```

## Static generation (SSG)

```bash
npm run build
npm run generate
# or
npm run build:static
```

### Dynamic params

Create `static.params.json` (or pass `--params`):

```json
{
  "users/[id]": [{ "id": "42" }, { "id": "43" }]
}
```

### Subpath deploy (e.g. GitHub Pages)

```bash
BASE_URL=/isomorphic-react/ npm run build
BASE_URL=/isomorphic-react/ npm run generate
```

The generated static site is emitted to `dist/static/` (includes `404.html`).

## Route conventions

Routes live in `src/routes/`.
Install `@szaranger/isomorphic-react`, `react`, `react-dom`, and a compatible
`react-router-dom` peer. Use `react-router-dom` for UI, navigation, and
loader/action types; leave router construction and route data ownership to
the framework. Do not separately install `react-router` for a normal app.
The umbrella package and updated scaffold must be published before these
versions can be installed from npm.

- `index.tsx` -> `/`
- `about.tsx` -> `/about`
- `users/[id].tsx` -> `/users/:id`
- `_layout.tsx` -> layout route for directory
- `_404.tsx` -> not found route
- `*.server.ts(x)` -> server-only companion module (loader/action) merged on server; not a client route

Route modules may export:

- `default` component
- `loader` (React Router data loader)
- `action` (React Router action)
- `validateSearch` (parse and validate URL query parameters)
- `ErrorBoundary`

### Loader data serialization

Loader and action data must contain JSON-compatible values. The framework
rejects `undefined`, `Date`, `Set`, and other unsupported values with a clear
serialization error rather than silently omitting or coercing them. Convert
such values explicitly before returning data, for example:

```ts
return {
  expiresAt: expiresAt?.toISOString() ?? null,
  tags: [...tags],
};
```

### Typed search parameters

Export a synchronous `validateSearch(URLSearchParams)` function. The framework
uses it before loaders/actions on the server and client, and passes its result to
the route component as `search`. Throw a `Response` with status `400` to reject
invalid query strings.

```tsx
import type {
  RouteActionArgs,
  RouteLoaderArgs,
  RouteSearchProps,
} from "@szaranger/isomorphic-react";

export function validateSearch(params: URLSearchParams) {
  const page = Number(params.get("page") ?? 1);
  if (!Number.isInteger(page) || page < 1) {
    throw new Response("Invalid page", { status: 400 });
  }
  return { page };
}

export function loader({ search }: RouteLoaderArgs<typeof validateSearch>) {
  return { page: search.page };
}

export function action({ search }: RouteActionArgs<typeof validateSearch>) {
  return { updatedPage: search.page };
}

export default function Results({ search }: RouteSearchProps<typeof validateSearch>) {
  return <p>Page {search.page}</p>;
}
```

The validator return type is inferred by both helper types. Vite type generation
also adds `RouteSearchByPath` and `RouteSearch<"/route">` to `src/routes.gen.d.ts`.
Validators run during rendering as well, so keep them deterministic and
side-effect-free.

### Programmatic routes

For an explicit route table, export a single manifest using `defineRoutes`.
Paths in `file` are relative to the routes directory; an empty file denotes a
pathless grouping route. Use unique IDs, and do not give index routes a path
or children.

```ts
// src/shared/route-manifest.ts
import { defineRoutes } from "@szaranger/isomorphic-react";

export const routeManifest = defineRoutes([
  { id: "home", index: true, file: "index.tsx" },
  { id: "user", path: "people/:id", file: "users/[id].tsx" },
]);
```

Pass the same manifest to both the Vite plugin and each server handler
(including static generation):

```ts
// vite.config.ts
import { defineConfig } from "vite";
import { isomorphicReact } from "@szaranger/isomorphic-react/vite";
import { routeManifest } from "./src/shared/route-manifest.js";

export default defineConfig({ plugins: [isomorphicReact({ routeManifest })] });
```

```ts
// In the server entry and static generator
import { createWebHandler } from "@szaranger/isomorphic-react/server";
import { routeManifest } from "../shared/route-manifest.js";

const handler = await createWebHandler({ routesDir, routeManifest });
```

An explicit manifest replaces file discovery. Vite generates the client
manifest and route types from it; the server loads the same route modules.
Keep `routesDir` consistent across these entrypoints.

The scaffold's client entry imports `hydrate` from
`virtual:isomorphic-react/client`; the Vite plugin binds it to the generated
manifest. Existing integrations may continue to use individual packages and
the low-level `hydrateApp` API.

## Project layout

- `packages/core` - route scan/types/runtime contracts
- `packages/server` - web SSR handler (Request -> Response)
- `packages/client` - client hydration helpers
- `packages/adapter-node` - Node adapter + static/dev Node HTTP glue
- `packages/vite-plugin` - route manifest virtual module + typegen
- `src/` - example app (basic)

## Docs in the app

The project docs website (`docs/`) is also served by the example app:

- **Dev:** run `npm run dev` and open `http://localhost:3000/docs/`
- **Prod (Node):** run `npm run build && npm start` and open `http://localhost:3000/docs/`
- **Build output:** `npm run build` copies `docs/` to `dist/client/docs/` (and SSG output includes it via `dist/client` copy)

The standalone docs site can still be served/published separately with:

```bash
npm run website
npm run publish:website
```

## AI / agent workflow

This repo ships agent-friendly context for AI coding tools:

- [`AGENTS.md`](../AGENTS.md) is the repo runbook (setup, commands, conventions, validation).
- [`.agents/skills/`](../.agents/skills/) contains portable project skills for common workflows (`add-route`, `add-package`, `release-packages`, `triage-issue`). Compatibility symlinks are provided for OpenCode/Claude-style discovery (`.opencode/skills/`, `.claude/skills/`, `skills/`).
- [`docs/agents/architecture.md`](./agents/architecture.md) gives a quick “where to change what” map.

When making non-trivial changes, run the full local gate:

```bash
npm run check
```
