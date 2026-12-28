# Nested layouts example

This repo demonstrates nested layouts in the root app:

- `src/routes/users/_layout.tsx` is a layout route.
- `src/routes/users/[id].tsx` is a child dynamic route (`/users/:id`).

The layout renders shared UI and an `<Outlet />` for child routes.
