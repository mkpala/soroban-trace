import assert from "node:assert/strict";
import test from "node:test";
import {
  Account,
  Address,
  Asset,
  BASE_FEE,
  Contract,
  Keypair,
  Memo,
  Networks,
  Operation,
  TransactionBuilder,
  nativeToScVal,
  xdr,
} from "@stellar/stellar-sdk";
import { decodeEnvelope, decodeMemo } from "./envelope.js";
import { summarizeLedgerKey } from "./footprint.js";
import { formatScVal, stringifyScVal } from "./scval.js";

const SAMPLE_CONTRACT = "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC";

function buildPaymentTxXdr(memo: Memo): string {
  const kp = Keypair.random();
  const account = new Account(kp.publicKey(), "100");
  return new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: Networks.TESTNET })
    .addOperation(
      Operation.payment({ destination: kp.publicKey(), asset: Asset.native(), amount: "1" }),
    )
    .addMemo(memo)
    .setTimeout(60)
    .build()
    .toXDR();
}

function buildSampleSorobanTxXdr(): string {
  const kp = Keypair.random();
  const account = new Account(kp.publicKey(), "100");
  const contract = new Contract(SAMPLE_CONTRACT);
  const tx = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(
      contract.call(
        "transfer",
        new Address(kp.publicKey()).toScVal(),
        new Address(kp.publicKey()).toScVal(),
        nativeToScVal(1_000_000n, { type: "i128" }),
      ),
    )
    .addMemo(Memo.text("trace-test"))
    .setTimeout(60)
    .build();
  return tx.toXDR();
}

test("formatScVal decodes primitives, collections, and addresses", () => {
  assert.deepEqual(formatScVal(xdr.ScVal.scvVoid()), { type: "void" });
  assert.deepEqual(formatScVal(xdr.ScVal.scvBool(true)), { type: "bool", value: true });
  assert.deepEqual(formatScVal(xdr.ScVal.scvU32(42)), { type: "u32", value: 42 });
  assert.equal(stringifyScVal(formatScVal(xdr.ScVal.scvSymbol("transfer"))), ":transfer");
  assert.equal(stringifyScVal(formatScVal(nativeToScVal(123n, { type: "i128" }))), "123 (i128)");

  const kp = Keypair.random();
  const addrSummary = formatScVal(new Address(kp.publicKey()).toScVal());
  assert.deepEqual(addrSummary, { type: "address", value: kp.publicKey() });
});

test("formatScVal decodes scvContractInstance executables", () => {
  const instance = (executable: xdr.ContractExecutable) =>
    formatScVal(xdr.ScVal.scvContractInstance(new xdr.ScContractInstance({ executable, storage: null })));

  const wasm = instance(xdr.ContractExecutable.contractExecutableWasm(Buffer.alloc(32, 0xab)));
  assert.deepEqual(wasm, { type: "contractInstance", executable: "wasm", wasmHash: "ab".repeat(32) });
  assert.equal(stringifyScVal(wasm), "instance(wasm 0xabababababababab…)");

  const asset = instance(xdr.ContractExecutable.contractExecutableStellarAsset());
  assert.deepEqual(asset, { type: "contractInstance", executable: "stellarAsset" });
  assert.equal(stringifyScVal(asset), "instance(stellarAsset)");
});

test("decodeEnvelope parses Soroban invokeHostFunction transaction", () => {
  const xdrStr = buildSampleSorobanTxXdr();
  const decoded = decodeEnvelope(xdrStr, Networks.TESTNET);

  assert.equal(decoded.envelopeType, "envelopeTypeTx");
  assert.equal(decoded.memo?.type, "text");
  assert.equal(decoded.memo?.value, "trace-test");
  assert.equal(decoded.operations.length, 1);
  assert.equal(decoded.operations[0]?.type, "invokeHostFunction");
  assert.equal(decoded.operations[0]?.contractId, SAMPLE_CONTRACT);
  assert.equal(decoded.operations[0]?.functionName, "transfer");
  assert.equal(decoded.operations[0]?.args?.length, 3);
  assert.ok(decoded.hash && decoded.hash.length === 64);
});

test("decodeEnvelope rejects empty XDR input", () => {
  assert.throws(() => decodeEnvelope("   "), /empty/);
});

test("summarizeLedgerKey includes keySummary for contractData keys", () => {
  const contractAddr = new Address(SAMPLE_CONTRACT).toScAddress();
  const ledgerKey = xdr.LedgerKey.contractData(
    new xdr.LedgerKeyContractData({
      contract: contractAddr,
      key: xdr.ScVal.scvSymbol("balance"),
      durability: xdr.ContractDataDurability.persistent(),
    }),
  );

  const summary = summarizeLedgerKey(ledgerKey);
  assert.equal(summary.kind, "contractData");
  assert.equal(summary.durability, "persistent");
  assert.equal(summary.contractId, SAMPLE_CONTRACT);
  assert.deepEqual(summary.keySummary, { type: "symbol", value: "balance" });
});

test("decodeEnvelope includes the hex hash of a memoReturn", () => {
  const hash = "cd".repeat(32);
  const decoded = decodeEnvelope(buildPaymentTxXdr(Memo.return(hash)), Networks.TESTNET);
  assert.deepEqual(decoded.memo, { type: "return", value: hash });
});

test("decodeEnvelope includes the hex hash of a memoHash", () => {
  const hash = "ab".repeat(32);
  const decoded = decodeEnvelope(buildPaymentTxXdr(Memo.hash(hash)), Networks.TESTNET);
  assert.deepEqual(decoded.memo, { type: "hash", value: hash });
});

test("decodeEnvelope keeps a memoId as a decimal string", () => {
  // Above Number.MAX_SAFE_INTEGER, so it must not pass through a JS number.
  const id = "18446744073709551615";
  const decoded = decodeEnvelope(buildPaymentTxXdr(Memo.id(id)), Networks.TESTNET);
  assert.deepEqual(decoded.memo, { type: "id", value: id });
});

test("decodeMemo returns undefined for memoNone", () => {
  assert.equal(decodeMemo(xdr.Memo.memoNone()), undefined);
  assert.equal(decodeEnvelope(buildPaymentTxXdr(Memo.none()), Networks.TESTNET).memo, undefined);
});

test("decodeEnvelope decodes the memo of a legacy v0 envelope", () => {
  const hash = "ef".repeat(32);
  const v1 = xdr.TransactionEnvelope.fromXDR(buildPaymentTxXdr(Memo.return(hash)), "base64").v1().tx();
  const v0 = xdr.TransactionEnvelope.envelopeTypeTxV0(
    new xdr.TransactionV0Envelope({
      tx: new xdr.TransactionV0({
        sourceAccountEd25519: v1.sourceAccount().ed25519(),
        fee: v1.fee(),
        seqNum: v1.seqNum(),
        timeBounds: null,
        memo: v1.memo(),
        operations: v1.operations(),
        // The typings declare no constructor for this void-only union.
        ext: new (xdr.TransactionV0Ext as unknown as new (arm: number) => xdr.TransactionV0Ext)(0),
      }),
      signatures: [],
    }),
  );
  const decoded = decodeEnvelope(v0.toXDR("base64"), Networks.TESTNET);
  assert.equal(decoded.envelopeType, "envelopeTypeTxV0");
  assert.deepEqual(decoded.memo, { type: "return", value: hash });
});
