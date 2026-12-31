# Architecture Map (for agents)

Quick map for navigating this repo. For full design intent, read `docs/architecture/target-architecture.md` and `docs/architecture/routing.md`.

## Runtime shape
- **Reference app**: `src/` (example isomorphic React app).
- **Routes**: file-based routes in `src/routes/` (`index.tsx`, `_layout.tsx`, `users/[id].tsx`, `_404.tsx`, `*.server.ts(x)` companions). Route modules use `react-router-dom` data/router APIs; framework owns discovery/manifest/router wiring.
- **Client entry**: `src/client/entry.tsx` hydrates using the generated/virtual client manifest.
- **Server**: `src/server/server.tsx` (dev/prod Node entry), `src/server/app.tsx`/`ssg.ts`/`generate.ts` for web handler + static generation. Node-specific serving lives behind the Node adapter boundary.

## Package boundaries
- `packages/core` (`@szaranger/isomorphic-react-core`): shared contracts/types/runtime-agnostic primitives.
- `packages/routing` (`@szaranger/isomorphic-react-routing`): route matching/manifest/runtime helpers shared across client/server.
- `packages/server` (`@szaranger/isomorphic-react-server`): web-standard SSR request handling (`Request -> Response`), rendering/data/document logic.
- `packages/client` (`@szaranger/isomorphic-react-client`): browser hydration/data-router client setup.
- `packages/adapter-node` (`@szaranger/isomorphic-react-adapter-node`): Node HTTP listen/static/dev glue, Node<->Web bridges.
- `packages/vite-plugin` (`@szaranger/isomorphic-react-vite`): route scan/manifest/virtual modules/typegen/build integration.
- `packages/isomorphic-react` (`@szaranger/isomorphic-react`): umbrella package (stable app-facing entrypoints).
- `packages/create-app` (`create-isomorphic-react-app`): scaffold CLI.

## Where to change what
- **Route convention / route module behavior**: `packages/routing/`, `packages/server/`, `packages/vite-plugin/`, `packages/core/` (types/contracts), plus example routes in `src/routes/` and docs/tests.
- **SSR/rendering/data loading**: `packages/server/` and sometimes `packages/core/`/`packages/routing/`.
- **Hydration/client navigation**: `packages/client/` and `src/client/entry.tsx`.
- **Node serving/static/dev server wiring**: `packages/adapter-node/` and `src/server/`.
- **Vite/virtual modules/typegen**: `packages/vite-plugin/`.
- **Public app API surface**: `packages/isomorphic-react/` (and docs/scaffold).
- **Scaffold for new apps**: `packages/create-app/src/index.js` (+ README/docs).

## Validation
Use `npm run check` for cross-cutting changes. For package-only work, run targeted package build/typecheck first, then full check when appropriate.
