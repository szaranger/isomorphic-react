# Usage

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
} from "@szaranger/isomorphic-react-core";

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

## Project layout

- `packages/core` - route scan/types/runtime contracts
- `packages/server` - web SSR handler (Request -> Response)
- `packages/client` - client hydration helpers
- `packages/adapter-node` - Node adapter + static/dev Node HTTP glue
- `packages/vite-plugin` - route manifest virtual module + typegen
- `src/` - example app (basic)
