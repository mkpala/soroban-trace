# Module 5: Fixtures, Docs & DX (`module:docs-dx`)

Files: `fixtures/`, `docs/`, `scripts/`, `.github/`, `.devcontainer/`.
Checks: `npm run lint`, `npm run docs:check`, `npm run generate:fixtures`.

`npm run docs:check` runs two scripts: `scripts/check-doc-links.mjs` checks every relative Markdown link, and `scripts/check-badges.mjs` checks that the README's Node.js badge matches `engines.node` and that its package version badge reads this repository's `package.json`. Update the badge in the same PR as any change to `engines.node`.
