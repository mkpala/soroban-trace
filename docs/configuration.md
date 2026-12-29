# Configuration

`soroban-budget.json` is loaded by `loadBudgetConfig()` (`src/budget/rules.ts`):

```json
{
  "name": "my-contract-budget",
  "maxCpuInstructions": 100000000,
  "maxReadBytes": 131072,
  "maxWriteBytes": 65536,
  "maxResourceFee": "5000000",
  "maxReadOnlyKeys": 20,
  "maxReadWriteKeys": 10,
  "maxEventCount": 8,
  "perContract": {
    "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC": {
      "maxCpuInstructions": 50000000
    }
  }
}
```

Every limit is optional; a missing one is not checked. `maxEventCount` caps the number of contract events the call emits (`eventCount` in the simulation summary), which catches a loop that starts publishing an event per item. Like the other numeric limits it must be a non-negative number and can be overridden per contract.
