# AGENTS.md

## Project
`isomorphic-react` is a TypeScript-first isomorphic React framework/boilerplate (React 19, React Router 7 data APIs, Vite, Node adapter).
- `packages/*`: publishable framework packages (`core`, `routing`, `server`, `client`, `adapter-node`, `vite-plugin`, umbrella `isomorphic-react`, `create-app`).
- `src/`: reference/example app (SSR + route conventions).
- `docs/`: architecture, usage, ADRs, agent docs. `docs/` also contains the website (`docs/index.html`).
- `tests/`: vitest/playwright tests.

## Read first (when relevant)
- `docs/usage.md` for route/framework behavior and public usage.
- `docs/architecture/target-architecture.md` and `docs/architecture/routing.md` for design boundaries.
- `docs/agents/architecture.md` for a quick "where to change what" map.
- `GLOSSARY.md` for domain terms; use glossary vocabulary (avoid synonyms it rejects).
- `docs/adr/` for decisions touching the area you change.
- `docs/agents/issue-tracker.md` for GitHub issue workflow (`gh` CLI, repo `szaranger/isomorphic-react`).
- `docs/agents/domain.md` for how to consume domain docs.

## Setup / common commands
Use pnpm for workspace operations (`pnpm-lock.yaml` present); npm scripts are the canonical entrypoints.

- Install: `npm install` (or `pnpm install`)
- Dev (example app): `npm run dev`
- Lint: `npm run lint`
- Format: `npm run format`
- Typecheck (app): `npm run typecheck`
- Typecheck (packages): `npm run typecheck:packages`
- Unit tests: `npm test`
- E2E tests: `npm run test:e2e`
- Build (app): `npm run build`
- Full local gate: `npm run check` (lint + typecheck + package typecheck + tests + build)
- Build packages: `pnpm build:packages`

## Working conventions
- Keep changes small and consistent with existing package boundaries (see architecture docs). Core/runtime contracts stay web-standard; Node specifics belong in `adapter-node`.
- Route modules live in `src/routes/` and use `react-router-dom` for route UI/data APIs (`loader`, `action`, `useLoaderData`, `Link`, etc.). Framework owns route discovery/manifest/router wiring.
- Route loader/action data must be JSON-serializable; throw `Response` for expected HTTP errors (e.g. invalid search params).
- Prefer editing source in `src/` and `packages/*/src/`; do not hand-edit generated output (`dist/`, `lib/`, `coverage/`, `playwright-report/`, `test-results/`, `my-app/`) unless explicitly requested.
- When changing public behavior/APIs, update relevant docs (`README.md`, `docs/usage.md`, architecture/ADR/glossary) in the same change.
- Before finishing, run the smallest relevant checks; for non-trivial changes run `npm run check`.

## Agent skills
Project-local skills are harness-agnostic (canonical: `.agents/skills/`, with compatibility symlinks at `.opencode/skills/`, `.claude/skills/`, and `skills/`). Use them for repeatable workflows:
- `add-route`: add/modify file-based routes safely.
- `add-package`: add or change a workspace package with correct boundaries/scripts.
- `release-packages`: publish workflow (requires explicit user intent; never publish accidentally).
- `triage-issue`: work an issue from GitHub using the repo's issue-tracker conventions.
