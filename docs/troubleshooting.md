# Troubleshooting

- **`Transaction XDR input cannot be empty`**: Pass a base64 string or path to a `.xdr`/`.json` file containing `envelopeXdr`.
- **`Soroban RPC HTTP 4xx/5xx`**: Verify `--rpc-url` matches the selected network (`testnet`, `mainnet`, or `futurenet`).
- **`Budget config not found`**: Run `node dist/cli/index.js init` to generate `soroban-budget.json`.
- **`npm WARN EBADENGINE` or syntax errors on install**: soroban-trace needs Node.js 20 or newer (`engines.node`). Run `node --version` and upgrade, for example with `nvm install 20`.
- **`README.md Node.js badge says ... but package.json engines.node is ...`** (from `npm run docs:check`): update the Node.js badge in `README.md` whenever `engines.node` changes.
