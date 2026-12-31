---
name: add-package
description: Add or modify a workspace package in the isomorphic-react monorepo with correct boundaries, tsconfig, scripts, and dependency wiring.
---

## When to use
Use when creating a new `packages/*` package, changing package exports/public API, or wiring inter-package dependencies.

## Read first
- `docs/architecture/target-architecture.md` (package responsibilities/boundaries)
- `package.json` (root scripts) and `pnpm-workspace.yaml`
- A similar existing package (e.g. `packages/routing/`, `packages/server/`)

## Repo conventions
- Packages live under `packages/<name>/` with `src/`, `dist/` (generated), `package.json`, `tsconfig.json`, `tsconfig.build.json`.
- Package names use `@szaranger/isomorphic-react-*` (or `create-isomorphic-react-app` for the scaffold).
- Typical scripts: `"typecheck": "tsc --noEmit -p tsconfig.json"`, `"build": "tsc -p tsconfig.build.json"`.
- `exports`/`types` point at `dist/*`; `files` usually includes `dist` and `src`.
- Respect boundaries from architecture docs:
  - `core`: contracts only (no Node/Express/Vite runtime deps).
  - `server`: web Request/Response SSR/runtime (no Node HTTP/Express).
  - `adapter-node`: Node/HTTP/static glue.
  - `vite-plugin`: Vite/build-time integration.
  - `client`: browser hydration/runtime.
  - `isomorphic-react` (umbrella): re-exports stable entrypoints.

## Implementation checklist
1. Create the package folder by copying the closest existing package pattern.
2. Set `package.json` (name, version, type=module, exports, types, files, engines, scripts, deps/peerDeps).
3. Add `tsconfig.json` and `tsconfig.build.json` consistent with sibling packages.
4. Implement source in `src/` with a clear public `index.ts` (or explicit subpath exports).
5. Wire workspace/root integration as needed:
   - root `package.json` scripts (`typecheck:packages`, `build:packages`, prebuild hooks) if required.
   - `packages/isomorphic-react` exports/deps if it should be part of the umbrella API.
   - `packages/create-app` template if scaffold users need it.
6. Update docs (`README.md`, `docs/usage.md`, architecture docs) when public API/structure changes.

## Validate
- `npm run --prefix packages/<name> build` (or `pnpm --filter <pkg> build`)
- `npm run typecheck:packages`
- `npm run check` for cross-package changes
