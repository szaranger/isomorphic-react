# ADR-0001: Public contract and compatibility policy

Status: Accepted

## Context

The project is migrating from a single application into a reusable
TypeScript-first meta-framework. The migration must preserve the existing app
while establishing one clear adoption model and public boundary.

## Decisions

- `@szaranger/isomorphic-react` is the primary umbrella package.
- Lower-level workspace packages remain public implementation/integration
  boundaries, but are not required for normal adoption.
- The root npm scripts remain the user-facing workflow; pnpm remains the
  internal workspace implementation.
- Route files are the canonical framework route API.
- `defineRoutes()` is supported as an escape hatch or programmatic route API.
- The framework owns the generated route manifest and bridges framework route
  data to SSR, hydration, and type generation.
- React Router APIs may be imported directly for UI and navigation.
- Direct React Router router construction and framework route data ownership
  are outside the supported application-facing model.
- React Router `loader` and `action` exports are supported, but framework
  serialization and type generation govern their behavior.
- `react-router-dom` is the recommended application-facing peer dependency.
  Framework internals may use lower-level `react-router` APIs, but normal apps
  should not need to install or coordinate both packages themselves.
- The Node adapter owns Node deployment and may be re-exported as a convenience
  from the umbrella package.
- `createApp()` remains supported through a compatibility adapter, including
  existing Express middleware, static serving, and Vite behavior.

## Consequences

- Documentation and examples must distinguish framework-owned routing from
  React Router UI/navigation escape hatches.
- Package exports need a stable umbrella entrypoint plus implementation
  packages.
- Migration work must not remove or silently change legacy `createApp()` behavior.
- Direct React Router imports do not imply support for arbitrary router
  construction or data-router ownership.
