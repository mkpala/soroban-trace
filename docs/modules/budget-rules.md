# Module 3: Budget Rules & Diffing (`module:budget-rules`)

Files: `src/budget/rules.ts`, `src/budget/rules.test.ts`.
Exports: `loadBudgetConfig`, `evaluateBudget`, `diffResources`, `formatBudgetReport`.

Limits checked: `maxCpuInstructions`, `maxReadBytes`, `maxWriteBytes`, `maxResourceFee`, `maxReadOnlyKeys`, `maxReadWriteKeys` and `maxEventCount`, each optionally overridden in `perContract`.
