# Routing (Phase 2)

## Convention

Routes are discovered from `src/routes/` (file-based). The route manifest is the source of truth for server and client.

Supported file conventions:

- `index.tsx` -> index route (`/` at that directory level)
- `about.tsx` -> static segment (`/about`)
- `[id].tsx` -> dynamic segment (`/:id`)
- `users/index.tsx` -> nested index (`/users`)
- `users/[id].tsx` -> nested dynamic route (`/users/:id`)
- `_layout.tsx` -> layout route wrapping sibling routes in the same directory
- `_404.tsx` -> catch-all not-found route (`*`)

## Ordering (deterministic)

Routes are sorted per directory:

1. Index routes
2. Layout/pathless routes
3. Static routes
4. Dynamic param routes
5. Catch-all (`*`)

Ties are broken alphabetically by path/id.

## Conflicts

The scanner throws on conflicting sibling routes that resolve to the same match key, for example:

- `about.tsx` and `about.ts` (duplicate route file for same path)
- `[id].tsx` and `[slug].tsx` in the same directory (ambiguous dynamic param)
- duplicate index/catch-all routes at the same level

Conflict errors include the directory and the conflicting route IDs.

## Validated search params

A route may export a synchronous `validateSearch(searchParams: URLSearchParams)`
function. Its return type is available to loaders through
`RouteLoaderArgs<typeof validateSearch>`, actions through
`RouteActionArgs<typeof validateSearch>`, and the route component through
`RouteSearchProps<typeof validateSearch>`. The server and client route objects
run the validator before loaders/actions; the component receives the parsed
value as its `search` prop. Vite type generation emits `RouteSearchByPath` and
`RouteSearch<"/route">` keyed by route path.

Validators should be deterministic and side-effect-free because they run before
data functions and when rendering the route component. Throw a `Response` with
status 400 to reject invalid input; the router renders the route error boundary
with that status.

## Current runtime (migration state)

- Server: scans routes from filesystem at runtime (`src/server/route-loader.ts`) and renders with React Router Data APIs.
- Client: discovers route modules via Vite `import.meta.glob` and hydrates with React Router Data APIs.
- Canonical scanner (framework package): `packages/vite-plugin/src/routes/scan.ts`.
- Note: scan logic is temporarily duplicated across runtime/package locations during migration; consolidate in a later Phase 2/3 cleanup.
