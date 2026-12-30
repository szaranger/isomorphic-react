# isomorphic-javascript

A boilerplate for an isomorphic React app (TypeScript, React 19, React Router, Vite, Express).

## Requirements

- Node.js >= 20.11

## Setup

```bash
npm install
```

## Create a new app

The `create-isomorphic-react-app` CLI must be published before this command is available:

```bash
npx create-isomorphic-react-app my-app
cd my-app
npm install
npm run dev
```

## Development

Starts the Express server with `tsx watch` and Vite middleware (HMR) on the same port:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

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

## License

[MIT](http://isekivacenz.mit-license.org/)
