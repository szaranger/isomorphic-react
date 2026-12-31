---
name: release-packages
description: Prepare and publish isomorphic-react workspace packages to npm. Use only when the user explicitly asks to release/publish.
---

## When to use
Use only when the user explicitly requests publishing/releasing packages. **Never publish accidentally.**

## Read first
- `README.md` ("Publishing" section)
- Root `package.json` (`build:packages`, `publish:packages`)
- `pnpm-workspace.yaml` and relevant `packages/*/package.json` versions

## Safety checks (before publishing)
1. Confirm the user explicitly asked to publish and which scope (all packages / specific packages).
2. Confirm npm auth/access (`npm whoami`) and target registry are correct.
3. Review working tree (`git status`, `git diff`) and ensure only intended release changes are included.
4. Ensure versions are bumped for every package that changed (published versions cannot be replaced).
5. Run validation: `npm run check` and `pnpm build:packages` (or at least confirm `publish:packages` will build).
6. Confirm package contents/exports look right (especially `files`, `exports`, `types`, versions, dependency ranges).

## Publish command (repo default)
```bash
pnpm publish:packages
```

What it does (per root script): builds packages in dependency order, then publishes `@szaranger/isomorphic-react...` packages and `create-isomorphic-react-app` with `--access public --no-git-checks`.

## Notes / cautions
- This publishes the current working tree without Git checks; review first.
- A failed release may leave some packages published; resolve the error and rerun carefully (only packages not already published at that version will succeed).
- Do not publish from a dirty/unreviewed tree. Do not bump/publish unrelated packages.
- If the user asked to "prepare" a release but not publish, stop after version/docs/changelog/check steps and report what remains.
