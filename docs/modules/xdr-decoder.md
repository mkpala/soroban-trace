# Module 1: XDR Decoder & Footprint (`module:xdr-decoder`)

Files: `src/decoder/envelope.ts`, `src/decoder/footprint.ts`, `src/decoder/scval.ts`, `src/decoder/decoder.test.ts`.
Exports: `decodeEnvelope`, `decodeMemo`, `decodeFootprint`, `decodeAuthEntries`, `summarizeLedgerKey`, `formatScVal`, `stringifyScVal`.

## Memos

`decodeEnvelope` fills `memo` with `decodeMemo(tx.memo())`, for v1, fee-bump and legacy v0 envelopes alike:

| XDR memo | `memo.type` | `memo.value` |
|---|---|---|
| `memoNone` | (no `memo`) | |
| `memoText` | `text` | the text, decoded as UTF-8 |
| `memoId` | `id` | the u64 as a decimal string |
| `memoHash` | `hash` | 64-character hex |
| `memoReturn` | `return` | 64-character hex of the refunded transaction's hash |
