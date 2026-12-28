# Current Architecture Assessment (Phase 0)

Date: 2026-12-28 (assessed during Phase 0 migration planning)

## Scope

This assessment covers the repository as-is on `master` before the framework migration. It is based on source, tests, build config, and a passing baseline (`npm run test`: 4 files, 10 tests passing).

## Repository layout (current)

```
.
├── docs/
│   ├── .nojekyll
│   └── index.html              # Static marketing/demo page (GitHub Pages); not the app runtime
├── src/
│   ├── client/
│   │   └── entry.tsx           # Browser hydration entry
│   ├── server/
│   │   ├── app.tsx             # Express app + SSR handler + Vite dev middleware/static serving
│   │   ├── config.ts           # Env/config parsing
│   │   ├── logger.ts           # pino logger factory
│   │   ├── server.tsx          # Process entrypoint, listen + shutdown
│   │   └── template.ts         # HTML shell + client script/asset resolution
│   └── shared/
│       ├── components/
│       │   ├── AppHandler.tsx  # Home page component
│       │   ├── Layout.tsx      # Shared layout component
│       │   └── NotFound.tsx    # 404 component
│       └── routes.tsx          # Route table (React Router <Routes>)
├── tests/
│   ├── e2e/smoke.spec.ts       # Playwright smoke (prod build)
│   └── unit/                   # Vitest: config, template, routes (jsdom), server (supertest)
├── package.json                # Single-package app (npm), scripts
├── tsconfig.json               # typecheck all (src+tests+configs)
├── tsconfig.server.json        # builds src -> lib (NodeNext)
├── vite.config.ts              # client bundle build (src/client/entry.tsx)
├── vitest.config.ts
├── playwright.config.ts
└── biome.json
```

Build outputs (present/generated): `dist/client` (Vite), `lib` (tsc server build).

## Runtime lifecycle (current)

### Development (`npm run dev`)
1. `tsx watch src/server/server.tsx` starts the Node process.
2. `loadConfig()` reads `NODE_ENV/PORT/LOG_LEVEL` (defaults: development/3000/debug).
3. `createLogger()` creates a pino logger.
4. `createApp()` builds an Express app:
   - disables `x-powered-by`, adds pino-http, helmet (CSP disabled in dev), compression.
   - creates Vite in middleware mode (`server.middlewareMode: true`, `appType: "custom"`) and mounts `vite.middlewares`.
5. `server.tsx` listens on configured port and installs SIGINT/SIGTERM/unhandledRejection/uncaughtException handlers.

### Production (`npm run build && npm start`)
1. `build:server` compiles `src` to `lib` via `tsc -p tsconfig.server.json`.
2. `build:client` bundles `src/client/entry.tsx` to `dist/client` with Vite manifest enabled.
3. `node lib/server/server.js` starts Express.
4. `createApp()` serves `/assets` immutable from `dist/client/assets` and static files from `dist/client` (no index).
5. Request handling uses the SSR path (below).

### Per-request SSR path
- `app.get("/*")` handles all GET routes.
- Route match is a hard-coded check: `routePaths.includes(req.path)` where `routePaths` is a manual `["/"] as const` exported from `src/shared/routes.tsx`. Unknown paths are marked 404 but still rendered through the React app.
- `getClientScripts({ isDev, rootDir })`:
  - dev: injects `/@vite/client` and `/src/client/entry.tsx`.
  - prod: reads `dist/client/.vite/manifest.json` (or `manifest.json`), resolves the entry's JS/CSS, returns link/script tags.
- `renderToPipeableStream` (React DOM server, Node stream API) renders:
  ```tsx
  <StrictMode>
    <StaticRouter location={req.url}>
      <AppRoutes />
    </StaticRouter>
  </StrictMode>
  ```
- On `onShellReady`: sets status (200/404), content-type, writes `documentStart()`, pipes the stream body to response, then appends `documentEnd(scripts)` and ends response.
- On `onShellError`: rejects promise (error middleware responds 500 if headers not sent).
- On `onError` after shell: currently swallows (`void error`).
- On response `close` before end: calls `abort()`.

### Client hydration
- `src/client/entry.tsx` finds `#app`, throws if missing.
- `hydrateRoot(container, <StrictMode><BrowserRouter><AppRoutes/></BrowserRouter></StrictMode>)`.
- Uses the same `AppRoutes` component as the server (good SSR/hydration alignment).

## What works today (must be preserved during migration)

- Server-side rendering of the home page with valid HTML document shell.
- 404 status + 404 page rendering for unknown routes.
- Client hydration via `hydrateRoot` on `#app`.
- Vite dev middleware with HMR client script injection.
- Production build: server compiled to `lib`, client bundled to `dist/client` with manifest-based asset injection.
- Basic security/logging middleware (helmet, compression, pino-http) with dev-friendly CSP disabled.
- Graceful shutdown on SIGINT/SIGTERM (10s forced exit fallback).
- Environment validation (`PORT`, `NODE_ENV`, `LOG_LEVEL`).
- Existing tests:
  - unit: config parsing/validation, template script/HTML generation, route rendering (MemoryRouter/jsdom), server SSR responses (supertest).
  - e2e: Playwright smoke for home render/hydration and 404 status.

## Observed limitations / technical debt (relevant to target)

### Framework-shape gaps
- **No framework abstraction**: app, server entry, routing, SSR, template, and client entry are a single app, not reusable framework packages.
- **Express-coupled core path**: request handling, static serving, middleware, and Vite dev integration are bound to Express (`ExpressRequest/Response`, `app.use/get`). No Web `Request -> Response` handler.
- **Manual route registration**: `routes.tsx` exports a hard-coded `routePaths` list and hand-written `<Routes>`. Adding a page requires editing code; no file-based route discovery or manifest.
- **No layouts/data/loading contract**: no loaders/actions, no nested layouts, no route metadata, no typed route params/data.
- **No client navigation API beyond React Router**: works for the existing links (none today) but no framework-level navigation/prefetch/error handling.
- **No SSG**: only live SSR server.
- **No CLI / create-app**: npm scripts only.
- **No type generation**: no route typegen.

### SSR/runtime issues
- **Status code logic is incomplete**: 404 is decided by a static path allowlist, not by route matching. Any future route requires updating `routePaths` manually.
- **Streaming is Node-stream specific** (`renderToPipeableStream` + `PassThrough`); no Web Streams / `renderToReadableStream` path.
- **Error handling is minimal**: render errors after shell are swallowed; no render timeout; no structured error boundary/reporting for SSR.
- **`getClientScripts` reads manifest from disk per request in prod** (small but avoidable).
- **Document is string-templated** outside React render; no framework document component/model and no head/data serialization hook.
- **No initial loader data serialization/hydration channel**.

### Build/config issues
- **Single package, npm lockfile**: no workspace/monorepo boundaries.
- **Two TS configs only**; no package-level project references/build graph.
- **Vite config only handles client bundle input**; no SSR build, no route-manifest plugin, no virtual modules.
- **Server build uses plain `tsc` to `lib`** and rewrites `.js` extensions in imports manually in source (NodeNext style) — workable but couples source layout to runtime layout.
- **`dist/` and `lib/` exist in repo** (build artifacts).

### Testing gaps (relative to target)
- No tests for streaming behavior, Suspense, abort/timeout, hydration mismatch reporting, nested routes, data loaders, SSG, build manifest/plugin, or CLI.
- E2E only covers the two existing routes.
- Route tests use `MemoryRouter` directly against hand-written routes (appropriate now, but will need to evolve with manifest-driven routing).

## Dependency analysis

### Runtime dependencies
- `express` (^4.21.2): HTTP server/routing/static/middleware composition. **Currently mandatory; target requires it to be optional (adapter-node only).**
- `compression` (^1.8.1): Express middleware. Useful but adapter-specific.
- `helmet` (^8.1.0): security headers middleware. Useful; should be applied at adapter/server layer with framework defaults.
- `pino` / `pino-http` (^9/^10): logging. Useful; currently coupled to Express req logging.
- `react` / `react-dom` (^19.3.1): UI/render/hydration. Keep (core framework dependency).
- `react-router-dom` (^7.18.8): currently used for `BrowserRouter`/`StaticRouter`/`Routes`/`Route`. Migration target uses **React Router Data APIs** (`react-router` package surface + data routers) while keeping RR as the routing/matching foundation.

### Dev dependencies
- `vite` (^5.4.21): dev/build. Keep; becomes framework build/dev integration base.
- `typescript` (^5.6.3), `tsx`, `@types/*`: keep.
- `vitest`, `@testing-library/*`, `jsdom`, `supertest`: keep; tests will expand.
- `@playwright/test`: keep for E2E.
- `@biomejs/biome`: keep for lint/format.

### Notes / risks
- `react-router-dom` v7 is the right family for Data APIs, but the current code uses non-data routers. Migration must move to data-router APIs deliberately.
- Express v4 types are in use; moving core to Web APIs means Express types should not leak into core contracts.
- No obvious unnecessary runtime deps beyond Express-stack middleware; removing Express from core is the main dependency-boundary change.

## Existing functionality / behavior to preserve

- `GET /` returns 200 HTML containing the home page content and hydrates.
- `GET /missing` returns 404 HTML containing the not-found page.
- Document shell structure (`<!doctype html>`, `<div id="app">`, meta viewport/charset/title).
- Dev uses Vite middleware + HMR client; prod serves built assets with manifest resolution.
- Config validation and defaults.
- Graceful shutdown behavior.
- Existing npm scripts continue to work during migration (or are replaced by equivalent workspace-aware scripts without breaking the example app).

## Compatibility / migration risks

- **Import path / package boundary churn**: moving files into packages can break relative imports and tests; mitigate with incremental moves and re-exports.
- **Router migration risk**: switching from `<Routes>`/`StaticRouter` to Data Router APIs changes SSR and hydration wiring; can cause hydration mismatch or route mismatches if manifests diverge.
- **ESM/NodeNext constraints**: current source uses `.js` extensions in TS imports and `type: module`; preserve this discipline.
- **Test coupling**: unit tests import source paths directly; keep shims or update tests alongside moves.
- **Build artifact assumptions**: template resolves Vite manifest from `dist/client`; framework build must keep this working.
- **Express removal risk**: existing supertest-based tests assume Express app; keep an adapter compatibility layer or migrate tests to Web Request/Response + adapter tests in phases.
- **Behavioral risk**: 404 handling currently based on static list; route-manifest-based matching must preserve 404 status semantics.

## Phase 0 conclusion

The codebase is a small, working SSR React app with a clean baseline and good test seeds, but it is an application scaffold—not a framework. The migration should extract framework responsibilities behind Web-standard contracts (core/server/client/vite/adapter-node) while keeping the current app as a working example/reference until equivalent framework-driven behavior is proven by tests.
