# Glossary

## Adoption Model

The primary unit of adoption is the umbrella package
`@szaranger/isomorphic-react`. Individual workspace packages remain available
for lower-level integration and internal package boundaries.

## Framework Route API

The framework route API is framework-owned file conventions and/or
`defineRoutes()` configuration that produces the generated route manifest.

Route files are canonical; `defineRoutes()` is an escape hatch. Pass its
manifest to both the Vite plugin and server handler.

## React Router API

Applications may install `react-router-dom` directly. Direct React Router
imports are for UI and navigation APIs only. Applications must not construct
framework routers or define framework route loading outside the framework route
API.

The umbrella package recommends `react-router-dom` as the application-facing
peer dependency. Package internals may use lower-level `react-router` APIs,
but applications should not need to install or coordinate both packages.

## Route Data

Route modules use React Router `loader` and `action` exports. The framework
owns their SSR, hydration, serialization, and type-generation behavior.

## Compatibility Adapter

The compatibility adapter preserves `createApp()` and the existing Express
middleware, static serving, and Vite behavior during migration. It is not the
recommended framework runtime.

## Node Adapter

The Node adapter owns Node HTTP/Web bridging, listening, static assets, and
graceful shutdown. The umbrella package may re-export Node start conveniences.
