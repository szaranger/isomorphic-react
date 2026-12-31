---
name: add-route
description: Add or modify a file-based route in the isomorphic-react app with correct loader/action/search conventions and tests.
---

## When to use
Use when adding a page/endpoint route, changing route params/layouts, or fixing route loader/action behavior.

## Read first
- `docs/usage.md` (route conventions, loader/search rules)
- `docs/architecture/routing.md` (design constraints)
- Existing examples in `src/routes/` (e.g. `index.tsx`, `users/[id].tsx`, `_layout.tsx`, `_404.tsx`)

## Route conventions (this repo)
- Routes live in `src/routes/`.
- File mapping: `index.tsx` -> `/`, `about.tsx` -> `/about`, `users/[id].tsx` -> `/users/:id`, `_layout.tsx` -> directory layout, `_404.tsx` -> not found.
- `*.server.ts(x)` is a server-only companion module (loader/action) merged on server; not a client route.
- Route modules may export `default`, `loader`, `action`, `validateSearch`, `ErrorBoundary`.
- Import route UI/data APIs and types from `react-router-dom` (`Link`, `useLoaderData`, `LoaderFunctionArgs`, etc.). Do not hand-roll routers; framework owns manifest/router wiring.

## Implementation checklist
1. Add/update the route file under `src/routes/` following existing naming.
2. For data routes, implement `loader`/`action` with JSON-serializable return values (no `undefined`/`Date`/`Set` unless explicitly serialized).
3. For query params, add a synchronous `validateSearch(URLSearchParams)` and throw `new Response(..., { status: 400 })` for invalid input.
4. If behavior affects SSR/hydration/data loading, update/add tests (`tests/`); prefer the smallest relevant test.
5. If route conventions or public behavior changed, update `docs/usage.md` / README as needed.

## Validate
Run the smallest relevant set, then broaden if needed:
- `npm run lint`
- `npm run typecheck`
- `npm test` (or a focused vitest command)
- `npm run build` / `npm run check` for non-trivial changes
