# Data loading example

This repo demonstrates data loading in the root app:

- `src/routes/users/[id].tsx` exports a `loader` and reads data with `useLoaderData()`.
- SSR executes loaders and serializes `window.__STATIC_ROUTER_DATA__` for hydration.
- Client navigation reuses React Router data APIs.

Try:

```bash
npm run dev
# open /users/42
```
