# Module 5: Fixtures, Docs & DX (`module:docs-dx`)

Files: `fixtures/`, `docs/`, `scripts/`, `.github/`, `.devcontainer/`.
Checks: `npm run lint`, `npm run docs:check`, `npm run generate:fixtures`.

`npm run docs:check` runs two scripts: `scripts/check-doc-links.mjs` checks every relative Markdown link, and `scripts/check-badges.mjs` checks that the README's Node.js badge matches `engines.node` and that its package version badge reads this repository's `package.json`. Update the badge in the same PR as any change to `engines.node`.

## Releasing

Pushing a tag such as `v0.1.0` runs `.github/workflows/release.yml`:

1. `verify` checks that the tag matches `package.json`, then runs `npm run lint`, `npm run typecheck`, `npm test` and `node scripts/release-smoke.mjs`.
2. The smoke test runs `npm pack`, asserts the tarball contains `dist/` and `fixtures/`, installs it into a temp project and decodes `fixtures/sample-invoke.json` offline with the packed CLI.
3. `publish` runs `npm publish --provenance --access public` (job permissions: `contents: read`, `id-token: write`). Without the `NPM_TOKEN` repository secret it only performs `--dry-run`.

Run the smoke test locally with `npm run build && node scripts/release-smoke.mjs`.

