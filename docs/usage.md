# Usage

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
- `ErrorBoundary`

## Project layout

- `packages/core` - route scan/types/runtime contracts
- `packages/server` - web SSR handler (Request -> Response)
- `packages/client` - client hydration helpers
- `packages/adapter-node` - Node adapter + static/dev Node HTTP glue
- `packages/vite-plugin` - route manifest virtual module + typegen
- `src/` - example app (basic)
