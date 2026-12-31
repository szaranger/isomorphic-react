# isomorphic-javascript

A boilerplate for an isomorphic React app (TypeScript, React 19, React Router, Vite, Express).

## Requirements

- Node.js >= 20.11

## Setup

```bash
npm install
```

## Create a new app

```bash
npx create-isomorphic-react-app my-app
cd my-app
npm install
npm run dev
```

To add isomorphic-react files to an existing (non-empty) project:

```bash
npx create-isomorphic-react-app --init
npm install
```

`--init` skips files that already exist and merges missing `package.json` scripts/dependencies, so review the result (especially `vite.config.ts`, scripts, and server entry) before running.

For an existing generated app that repeatedly restarts, update its `package.json`:

```json
"dev": "tsx watch --clear-screen=false --exclude \"**/vite.config.ts.timestamp-*.mjs\" src/server/server.tsx"
```

## Development

Starts the Express server with `tsx watch` and Vite middleware (HMR) on the same port:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Route API

The intended adoption model is `@szaranger/isomorphic-react` plus React,
React DOM, and the `react-router-dom` peer. Route files are the primary route
API; the framework owns the manifest and creates the data routers. Import
framework APIs from the umbrella package and its `/client`, `/server`, `/node`,
and `/vite` entrypoints. The individual packages remain available for advanced
integration.

Route modules import `Link`, `Outlet`, `Form`, `useLoaderData`, `useActionData`,
and the `LoaderFunctionArgs` and `ActionFunctionArgs` types from
`react-router-dom`:

```tsx
import { Link, useLoaderData, type LoaderFunctionArgs } from "react-router-dom";

export function loader({ params }: LoaderFunctionArgs) {
  return { id: params.id };
}

export default function User() {
  const { id } = useLoaderData<typeof loader>();
  return <Link to="/">User {id}</Link>;
}
```

React Router remains the routing engine. The client and server packages both
declare `react-router-dom` 7 as a peer; applications must install a compatible
version. Applications do not need to install `react-router` separately or
construct a data router. Framework integration code may use lower-level React
Router APIs directly.

The umbrella package and updated scaffold must be published before a new app
can install these versions from npm.

To try the current unpublished packages from this repository, run:

```bash
pnpm create:my-app
pnpm install:my-app
pnpm dev:my-app
```

The local install links the workspace packages and builds them without reading
or updating the workspace lockfile. It does not publish them or make the
generated app independently installable from npm.

## Publishing

After signing in to npm with permission to publish the packages, run:

```bash
pnpm publish:packages
```

This builds and publishes the framework packages in dependency order, then
publishes the scaffold. It publishes the current working tree without Git
checks; review changes first and increment versions for changed packages,
because published versions cannot be replaced. A failed release may leave
some packages published; rerun the command after resolving the failure.

## Quality checks

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Run the full local check:

```bash
npm run check
```

## Production

Build client and server:

```bash
npm run build
```

Start the production server:

```bash
npm start
```

## E2E smoke test

```bash
npx playwright install chromium
npm run test:e2e
```

## Environment variables

- `PORT` (default: `3000`)
- `NODE_ENV` (`development` | `test` | `production`, default: `development`)
- `LOG_LEVEL` (default: `debug` in dev/test, `info` in production)

## Project structure

- `src/client/entry.tsx` - client hydration entry (Vite)
- `src/shared/` - shared React routes/components
- `src/server/` - Express app, SSR streaming, config/logging
- `tests/unit/` - Vitest + RTL + Supertest tests
- `tests/e2e/` - Playwright smoke tests

## AI / agent workflow

The repo includes agent-friendly context and reusable workflows:

- [`AGENTS.md`](AGENTS.md) - repo runbook (commands, boundaries, validation, conventions)
- [`.agents/skills/`](.agents/skills/) - portable project skills (`add-route`, `add-package`, `release-packages`, `triage-issue`) with compatibility symlinks for OpenCode/Claude-style skill discovery
- [`docs/agents/architecture.md`](docs/agents/architecture.md) - quick "where to change what" map

## Docs

- [Website](https://szaranger.github.io/isomorphic-react/) - project overview and quick start
- [Usage guide](docs/usage.md) - create an app, run dev, build for SSR, and generate static output
- [Architecture](docs/architecture/) - routing, current state, and target architecture notes
- [Agent architecture map](docs/agents/architecture.md) - quick package/runtime navigation for contributors and agents
- [Migration roadmap](docs/migration/roadmap.md) - planned migration and framework evolution
- [ADRs](docs/adr/) - architecture decisions and tradeoffs

The docs site is also served inside the app at `/docs/` (`npm run dev`, or `npm run build && npm start`). `npm run build` copies `docs/` into `dist/client/docs/`.

## License

[MIT](http://isekivacenz.mit-license.org/)
