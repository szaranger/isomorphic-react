# Target Architecture (Phase 0)

## Goal

Evolve the current single-package SSR app into a small, reusable, TypeScript-first React meta-framework with framework-owned conventions/runtime and mature underlying infrastructure.

## Design principles (non-negotiable)

1. **Web-standard core runtime**
   - Framework request handling uses `Request`, `Response`, `Headers`, `URL`, `ReadableStream`, `AbortController`.
   - No Express types/APIs in `core`, `client`, `server` (framework), or `vite-plugin` packages.

2. **Reuse mature infrastructure**
   - React 19 + React DOM for rendering/hydration/streaming.
   - Vite for dev server, bundling, manifests, HMR.
   - React Router Data APIs for route matching/navigation/data loading primitives.
   - No custom React renderer, bundler, or route matcher.

3. **Framework-owned DX, not framework-mode adoption**
   - We own file conventions, route manifest generation, server/client runtime wiring, document/data serialization, CLI, and adapters.
   - React Router navigation/UI APIs remain directly available to app authors.
   - Direct imports are navigation/UI escape hatches, not a second framework router implementation.

4. **Explicit server/client/shared boundaries**
   - `*.server.*` (or server-only entrypoints) must never enter client bundles.
   - Client modules must not import Node-only APIs.
   - Shared modules must be runtime-agnostic.

5. **Incremental migration**
   - Keep the existing app working as a reference/migration test until framework packages fully replace it.
   - No big-bang rewrite.

## Target workspace layout

```
isomorphic-react/
├── packages/
│   ├── core/                  # @szaranger/isomorphic-react-core
│   │   └── src/
│   │       ├── config/        # defineConfig, config schema/types
│   │       ├── router/        # route record/manifest/types, matching helpers
│   │       ├── data/          # loader/action contracts, serialization, revalidation types
│   │       ├── document/      # document/head/asset contracts
│   │       ├── runtime/       # RuntimeContext, adapter interfaces, errors
│   │       └── index.ts
│   │
│   ├── vite-plugin/           # @szaranger/isomorphic-react-vite
│   │   └── src/
│   │       ├── routes/        # file scanning -> route descriptors
│   │       ├── manifest/      # route manifest + route module map generation
│   │       ├── virtual-modules/ # virtual:isomorphic-react/routes etc.
│   │       ├── typegen/       # route param/data type generation
│   │       ├── dev/           # dev-server integration hooks
│   │       ├── build/         # client/server/ssg build orchestration
│   │       └── index.ts
│   │
│   ├── client/                # @szaranger/isomorphic-react-client
│   │   └── src/
│   │       ├── hydration.tsx  # hydrateRoot wiring
│   │       ├── router.tsx     # createBrowserRouter/data-router client setup
│   │       ├── navigation.ts  # navigation helpers
│   │       ├── prefetch.ts    # link/prefetch helpers
│   │       └── index.ts
│   │
│   ├── server/                # @szaranger/isomorphic-react-server
│   │   └── src/
│   │       ├── request-handler.ts # Web Request -> Response
│   │       ├── render.tsx     # SSR (pipeable/readable) + Suspense/streaming
│   │       ├── data.ts        # loader/action execution, request context
│   │       ├── document.tsx   # default HTML document rendering
│   │       ├── errors.ts      # error normalization/safe responses
│   │       └── index.ts
│   │
│   ├── adapter-node/          # @szaranger/isomorphic-react-adapter-node
│   │   └── src/
│   │       ├── listen.ts      # Node http server start/shutdown
│   │       ├── node-web.ts    # Node req/res <-> Web Request/Response bridge
│   │       ├── static.ts      # static asset serving for prod
│   │       └── index.ts
│   │
│   └── create-app/            # create-isomorphic-react-app (later phase)
│
├── examples/
│   ├── basic/                 # migrated current app (reference/migration test)
│   ├── data-loading/
│   └── nested-layouts/
├── docs/
├── tests/
└── (workspace config)
```

This is a target; packages are created only when they contain real functionality.

## Package responsibilities and public surface

`@szaranger/isomorphic-react` is the primary umbrella package for normal app
adoption. Individual packages remain package-boundary and advanced-integration
entrypoints.

### `@szaranger/isomorphic-react-core`
Owns framework contracts (no Node/Express/Vite runtime dependencies).

- `defineConfig()`
- Route contracts: `RouteRecord`, `RouteManifest`, `RouteModule`, params conventions.
- Data contracts: `LoaderArgs`, `ActionArgs`, `LoaderData<T>`, serialization contract.
- Runtime contracts: `RuntimeContext`, `AppHandleRequest = (request: Request) => Promise<Response>`.
- Document/asset contracts: manifest entry, script/link descriptors.
- Shared errors/utilities (safe for server+client).

**Must not import:** `adapter-node`, Express, Node HTTP, Vite internals.

Core must not re-export React Router types/APIs as the umbrella package surface.

### `@szaranger/isomorphic-react-vite`
Owns build-time/dev-time integration.

- Scan `src/routes` (configurable) for route files.
- Generate route manifest (server + client variants).
- Expose virtual modules (e.g. `virtual:isomorphic-react/routes`, `virtual:isomorphic-react/manifest`).
- Provide Vite plugin for dev SSR middleware hook + build outputs.
- Trigger type generation.
- Coordinate production builds (client bundle, server/SSR bundle, optional SSG prerender).

**Depends on:** `core` types/utilities, Vite, Node fs/path (build-time only).

### `@szaranger/isomorphic-react-client`
Owns browser runtime.

- Hydration (`hydrateRoot`) with data router + initial data.
- Client router creation from generated route manifest.
- Navigation/prefetch helpers and route transition hooks.
- Recoverable hydration error reporting hook.

**Depends on:** `core`, `react`, `react-dom`, `react-router` (data router APIs).

### `@szaranger/isomorphic-react-server`
Owns framework SSR/runtime on Web APIs.

- `handleRequest(request, context): Promise<Response>`.
- Route matching via generated manifest/data routes.
- Loader/action execution with Web `Request`/`URL`/`params`.
- Streaming SSR via `renderToReadableStream` (Web streams) and/or Node adapter-selected renderer; default framework path returns Web `Response`.
- Document rendering, asset injection, serialized loader data, hydration scripts.
- Status/header handling, 404/redirect/error mapping, abort/timeout handling.

**Depends on:** `core`, React/ReactDOM server, React Router server/data APIs.
**Must not import:** Express.

### `@szaranger/isomorphic-react-adapter-node`
Owns Node deployment.

- Convert Node IncomingMessage/ServerResponse to Web Request/Response and back (or use Node's built-in Web Request/Response support where appropriate, with a compatibility layer).
- `start()`/listen + graceful shutdown.
- Static file serving for built assets in Node deployments.
- Dev integration can host Vite middleware; production serves dist.

**Depends on:** `server` handler contract, `core` types, Node built-ins; may use Express internally as an implementation detail *only inside this adapter during migration* if needed, but the public contract remains Web-standard. Preferred end-state: no Express required.

The umbrella package may re-export Node start conveniences; `adapter-node`
remains the owner of Node HTTP deployment behavior.

### `create-isomorphic-react-app`
Scaffolds an app using framework conventions.

## Dependency boundaries

Allowed direction (arrows = may depend on):

```
core  <-  vite-plugin
core  <-  server
core  <-  client
core  <-  adapter-node
core  <-  create-app (templates)
server <- adapter-node
client <- (app/browser bundle)
vite-plugin <- (build/dev tooling)
```

Forbidden:
- `core` importing from any other workspace package.
- `server`/`client`/`core` importing Express or Node HTTP.
- browser bundles importing server-only route module exports.
- circular package deps.

## Routing model (target)

### File conventions
- `src/routes/_layout.tsx` -> layout route (nesting boundary)
- `src/routes/index.tsx` -> `/`
- `src/routes/about.tsx` -> `/about`
- `src/routes/users/index.tsx` -> `/users`
- `src/routes/users/[id].tsx` -> `/users/:id`
- `src/routes/blog/[slug].tsx` -> `/blog/:slug`
- `src/routes/_404.tsx` (or framework default) -> not found

(Exact conventions finalized in Phase 2 design note; must be deterministic and documented.)

### Route module exports (server-capable)
- `default` - route component
- React Router `loader` - data loader
- React Router `action` - mutation handler
- `meta` / `headers` / `ErrorBoundary` (as adopted)

The framework owns SSR, hydration, serialization, and type generation for these
exports. Direct React Router imports remain limited to UI/navigation APIs.

### Manifest
A generated manifest is the single source of truth:
- route id, path pattern, parent/layout relation, index flag
- lazy/module import pointers for client
- server module references for SSR/data loading
- typegen output

Server and client consume the same manifest shape (different module loading strategies).

## Data loading model (target)

- Loader signature uses Web standards:
  ```ts
  type LoaderArgs = { request: Request; params: Record<string, string | undefined>; context: AppContext };
  ```
- Loaders run on server for SSR requests by default.
- On client navigation, framework calls loader endpoints / route data fetch (implementation choice documented in Phase 3) and reuses the same loader contract.
- Initial loader data is serialized safely into the HTML and used for hydration.
- Serialization is explicit and accepts JSON-compatible values by default. `undefined`, `Date`, `Set`, and other non-JSON values fail with a clear error instead of being silently omitted or coerced; applications must encode them as JSON values before returning loader data.
- Route components receive typed `loaderData`/`data`.

## Rendering model (target)

- `handleRequest()` resolves route + loaders, renders document, returns Web `Response`.
- Streaming via Suspense supported.
- Node adapter uses `renderToPipeableStream` where appropriate; Web-stream environments use `renderToReadableStream`.
- Document includes: asset links, streamed HTML, serialized data, hydration entry script.
- Abort/timeout/cancellation cleans up renderer/streams.

## SSG model (target)

- Build-time invocation of the same route manifest + loader pipeline.
- Static routes discovered from manifest.
- Dynamic routes require explicit param enumeration (`generateStaticParams`-style or config hook; finalized in Phase 5).
- Emits HTML + assets + optional route data payloads to static output.
- 404 page emitted as static HTML.
- No Node server required at runtime.

## Config (target)

```ts
// isomorphic-react.config.ts
import { defineConfig } from "@szaranger/isomorphic-react-core";

export default defineConfig({
  routesDir: "src/routes",
  appDir: "src",
  rendering: { mode: "ssr" | "static" },
  server: { port: 3000 },
});
```

## CLI (target)

- `isomorphic dev` - Vite dev + SSR handler
- `isomorphic build` - client + server build (+ SSG when configured)
- `isomorphic preview` - preview prod build
- `isomorphic generate` - static generation

## Testing strategy (target)

- **Unit (Vitest, node/jsdom as appropriate)**: route discovery/sorting, manifest generation, config parsing, template/document rendering, serialization, adapter request bridging.
- **Integration (Vitest/supertest or Web Request harness)**: `handleRequest()` returns correct status/headers/body for SSR routes, loader errors, redirects, 404s.
- **E2E (Playwright)**: dev/prod SSR, hydration (no recoverable errors), client navigation, nested layouts, data loading, SSG output served statically.
- **Build tests**: generated manifest, virtual modules, asset injection, prod bundle smoke.
- **Migration gate**: existing example app tests remain green through Phase 1.

## Breaking changes (anticipated)

These will be introduced gradually and documented when they land:

1. **Source layout** moves from single `src/server|client|shared` app to workspace packages + example app.
2. **Server entry** changes from Express app export (`createApp`) to Web `handleRequest` + Node adapter `start()`.
3. **Routing** changes from hand-written `routes.tsx`/`routePaths` to file-based route modules + generated manifest.
4. **Route components API** changes to framework route module conventions (`default`, `loader`, etc.).
5. **Scripts** evolve (`dev/build/start` -> CLI/workspace scripts) while preserving equivalent behavior.
6. **Dependency graph** changes: Express becomes adapter-only (or removed); React Router usage shifts to data-router APIs.
7. **Tests importing internal paths** will be updated to package/public entrypoints.

Mitigation: keep `examples/basic` (migrated current app) working at every phase; provide compatibility shims during moves; land in small, test-verified steps.
