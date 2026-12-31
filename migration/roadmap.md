# Migration Roadmap (Phase 0)

## Purpose

Incrementally evolve the existing `isomorphic-react` SSR app into a lightweight React meta-framework without breaking working behavior. This roadmap is the execution plan and acceptance gate for each phase.

## Status

- [x] Phase 0 - Assessment and migration preparation (this change)
- [ ] Phase 1 - Framework foundation (workspace/packages + preserve example app)
- [ ] Phase 2 - File-based routing
- [ ] Phase 3 - Data loading
- [ ] Phase 4 - SSR + hydration hardening
- [ ] Phase 5 - Static site generation
- [ ] Phase 6 - Deployment adapters (Node stable, static build output)
- [ ] Phase 7 - Developer experience (CLI, create-app, docs/examples polish)

## Guiding rules

- Keep the existing example application working until the framework replacement is proven.
- Make the smallest coherent change per step; run tests after each.
- Do not add placeholder implementations and claim features complete.
- Do not remove existing functionality silently.
- Prefer strict TypeScript; avoid `any` unless documented.
- No Express in framework core.

## Phase 0 - Assessment and migration preparation (complete)

### Deliverables
- `docs/architecture/current-state.md` - current runtime/build/tests, limitations, dependency/risk analysis.
- `docs/architecture/target-architecture.md` - target package layout, responsibilities, dependency boundaries, runtime/data/rendering/SSG models.
- `docs/migration/roadmap.md` (this file) - phased plan, acceptance criteria, breaking changes, testing strategy.

### Acceptance criteria
- Current SSR lifecycle, routing, hydration, build, and tests are documented accurately.
- Target package boundaries and dependency rules are explicit.
- Breaking changes and migration risks are identified.
- No runtime behavior changes required.

## Phase 1 - Framework foundation

- Publish `@szaranger/isomorphic-react` as the primary umbrella package.
- Keep npm root scripts canonical and pnpm as the workspace implementation.

### Goals
- Introduce pnpm workspace without breaking existing npm-based app workflows.
- Create initial packages with real, minimal code and clear boundaries:
  - `@szaranger/isomorphic-react-core`
  - `@szaranger/isomorphic-react-vite`
  - `@szaranger/isomorphic-react-client`
  - `@szaranger/isomorphic-react-server`
  - `@szaranger/isomorphic-react-adapter-node`
- Extract/define framework contracts first (types/interfaces), then move implementation behind them.

### Work items
- Add `pnpm-workspace.yaml`, workspace package manifests, package tsconfigs.
- Establish package entrypoints and build/typecheck wiring.
- Move Web-standard request handler contract into `core`/`server`.
- Keep Express only inside `adapter-node` (or an isolated legacy adapter path) during transition.
- Keep `src/` example app runnable; gradually point it at framework packages.
- Preserve existing tests; add package-level smoke tests where useful.

### Acceptance criteria
- `pnpm` workspace installs/resolves packages.
- Existing example app still runs/builds/tests (`npm run test`, existing scripts) or equivalent workspace scripts are documented and passing.
- New packages compile/typecheck.
- Core has no Express/Node HTTP imports.
- No existing functionality removed.

### Risks
- Workspace/tooling churn breaking scripts; mitigate by keeping root scripts functional.

## Phase 2 - File-based routing

### Goals
- Replace manual `routes.tsx` + `routePaths` allowlist with file-based route discovery and a generated manifest.

### Work items
- Define route file conventions (`index`, `_layout`, `[param]`, `_404`).
- Implement Vite plugin route scanner + manifest generator + virtual modules.
- Build React Router Data API route objects from manifest (server + client).
- Add deterministic ordering/conflict detection.
- Add generated route types (initial).
- Migrate example app to `src/routes/`.

### Acceptance criteria
- Adding a route file registers a route without manual route-table edits.
- Dynamic params work (`[id]`).
- Nested layouts render correctly.
- Unknown routes return 404.
- Client navigation works without full reload.
- Server and client use the same route manifest.
- Route conflicts are detected deterministically.

## Phase 3 - Data loading

### Goals
- Framework-managed SSR, serialization, and type generation for React Router
  `loader`/`action` exports.

### Work items
- Define `loader`/`action` signatures (`Request`, `params`, context).
- Execute loaders on SSR and client navigation.
- Serialize initial loader data for hydration.
- Handle loading/error states and revalidation.
- Prevent server-only loader code from leaking to client.

### Acceptance criteria
- Loader runs on server for initial request.
- Loader runs on client navigation (or via framework fetch) as designed.
- Typed loader data available to route component.
- Initial data is serialized safely and used for hydration.
- Loader errors render/return correctly.

## Phase 4 - SSR and hydration

### Goals
- Solidify framework runtime around Web Request/Response and streaming.

### Work items
- Central `handleRequest(Request, RuntimeContext): Promise<Response>`.
- Streaming SSR with Suspense.
- Proper status/headers/error/abort/timeout handling.
- Asset injection and hydration scripts from manifest.
- Recoverable hydration error reporting.

### Acceptance criteria
- Valid SSR HTML.
- Hydration succeeds without recoverable errors.
- Suspense streams correctly.
- Render errors logged; safe client-facing errors.
- Aborted requests cleaned up; no leaked timers/streams.
- Assets load correctly.

## Phase 5 - Static site generation

### Goals
- First-class SSG using the same route/data pipeline.

### Work items
- `isomorphic generate` / build-time static mode.
- Static route enumeration; explicit dynamic param generation.
- Emit HTML/assets/data payloads; emit 404.
- Verify static-host compatibility (including GitHub Pages base-path considerations).

### Acceptance criteria
- Static HTML generated for configured routes.
- Dynamic params generated when provided.
- Asset references correct in static output.
- 404 generated.
- Output deployable without Node runtime.

## Phase 6 - Deployment adapters

### Goals
- Stable adapter interface and Node adapter.

### Work items
- Define `RuntimeAdapter`/server start contract.
- Node adapter: Web<->Node bridge, static assets, listen, graceful shutdown.
- Keep static deployment as build output (no server).

### Acceptance criteria
- Node adapter runs production SSR.
- Graceful shutdown works.
- Core has no Node/Express dependency.
- Static output works without adapter runtime.

## Phase 7 - Developer experience

### Goals
- CLI, starter, docs, examples.

### Work items
- `isomorphic dev/build/preview/generate`.
- `create-isomorphic-react-app`.
- Type generation.
- Examples: basic, data-loading, nested-layouts.
- Docs for routing/data/SSR/SSG/adapters.

### Acceptance criteria
- New app can be created and run from CLI.
- Docs/examples cover supported features.
- Public APIs documented and stable.

## Breaking changes (identified)

| Area | Current | Target | Impact / mitigation |
|---|---|---|---|
| Package layout | single package (`src/*`) | pnpm workspace + `packages/*` + `examples/*` | Update imports/scripts; keep root/example working during transition. |
| Server API | `createApp({config,logger,rootDir})` (Express) | `handleRequest(request, context)` (Web) + adapter `start()` | Keep adapter shim; migrate tests incrementally. |
| Routing | manual `AppRoutes` + `routePaths` | file-based routes + generated manifest | Migrate example routes; remove manual allowlist once manifest is authoritative. |
| Route modules | plain React components | route modules (`default`, `loader`, `action`, etc.) | Document conventions; codemod/migrate examples. |
| Client entry | manual `BrowserRouter` + `hydrateRoot` | framework client runtime / generated router | Preserve hydration behavior; test for mismatch. |
| Build/dev | Vite middleware inside Express app | Vite plugin + framework dev/build orchestration | Keep dev UX; update scripts. |
| Dependencies | Express required | Express optional (Node adapter only) | Move Express to adapter; core uses Web APIs. |
| Tests | import internal src paths | import package/public APIs where appropriate | Update tests alongside moves; keep regression coverage. |

## Testing strategy

### Baseline (already present)
- Unit: config, template, routes (jsdom), server SSR (supertest).
- E2E: Playwright smoke for home/404.

### Required by phase

**Phase 1**
- Existing unit tests stay green.
- Add/adjust tests for extracted core contracts (config/types/runtime helpers) as code is moved.
- Smoke test example app build/start path.

**Phase 2**
- Route discovery: static/dynamic/index/layout/404/conflicts/deterministic order.
- Manifest generation snapshot/unit tests.
- SSR + client nav tests for generated routes.

**Phase 3**
- Loader execution (server/client navigation), serialization, error states, typegen compile checks.

**Phase 4**
- Streaming/Suspense integration tests.
- Abort/timeout behavior.
- Hydration E2E with console/error checks.

**Phase 5**
- SSG output tests (files, HTML content, assets, 404, dynamic params).
- Static serve smoke (Playwright against static server).

**Phase 6**
- Adapter Node request/response bridge tests.
- Graceful shutdown test.

**Phase 7**
- CLI smoke tests (create/build/dev/preview/generate) in temp dirs.

### Quality gates (every phase)
- `typecheck` passes.
- lint passes.
- unit/integration tests pass.
- relevant E2E tests pass.
- docs updated for behavior changes.

## Phase 0 next action

Proceed to Phase 1: add pnpm workspace and initial package skeletons with real contracts, then wire the existing example app through those boundaries without breaking current behavior.
