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
version and ensure their router providers and route modules resolve the same
React Router instance. Framework integration code may still use React Router
directly.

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

## Docs

- [Website](https://szaranger.github.io/isomorphic-react/) - project overview and quick start
- [Usage guide](docs/usage.md) - create an app, run dev, build for SSR, and generate static output
- [Architecture](docs/architecture/) - routing, current state, and target architecture notes
- [Migration roadmap](docs/migration/roadmap.md) - planned migration and framework evolution
- [ADRs](docs/adr/) - architecture decisions and tradeoffs

## License

[MIT](http://isekivacenz.mit-license.org/)
