# Module 3: Budget Rules & Diffing (`module:budget-rules`)

Files: `src/budget/rules.ts`, `src/budget/rules.test.ts`.
Exports: `loadBudgetConfig`, `evaluateBudget`, `diffResources`, `formatBudgetReport`.

Limits checked: `maxCpuInstructions`, `maxReadBytes`, `maxWriteBytes`, `maxResourceFee`, `maxReadOnlyKeys`, `maxReadWriteKeys` and `maxEventCount`, each optionally overridden in `perContract`.

## Reusable GitHub Action (`action.yml`)

Use the root composite action in downstream Soroban workflows to enforce budget checks and export formatted reports for PR comments or job summaries:

```yaml
- uses: soroban-relay-labs/soroban-trace@main
  id: budget
  with:
    xdr-file: fixtures/sample-invoke.json
    budget-file: fixtures/soroban-budget.example.json
    network: testnet
    format: markdown
```

### Inputs
- `xdr-file` *(required)*: Path to a JSON fixture (`envelopeXdr`) or raw base64 XDR file.
- `budget-file` *(default: `soroban-budget.json`)*: Budget policy file path.
- `network` *(default: `testnet`)*: `testnet`, `mainnet`, or `futurenet`.
- `format` *(default: `markdown`)*: `markdown`, `text`, or `json`.
- `node-version` *(default: `"20"`)*: Node.js version for running the CLI.

### Outputs
- `pass`: `"true"` when all checks pass, otherwise `"false"`.
- `report`: Formatted budget report (also appended to `GITHUB_STEP_SUMMARY` when `format` is `markdown`).
