import { Address, Networks, TransactionBuilder, xdr } from "@stellar/stellar-sdk";
import type { DecodedEnvelope, DecodedOperation, ResourceFootprint } from "../types.js";
import { decodeAuthEntries, decodeFootprint } from "./footprint.js";
import { formatScVal, stringifyScVal } from "./scval.js";

/**
 * Decodes a base64-encoded Stellar TransactionEnvelope XDR into a structured summary
 * covering operations, Soroban host-function calls, authorization entries, and footprint.
 */
export function decodeEnvelope(
  base64Xdr: string,
  networkPassphrase: string = Networks.TESTNET,
): DecodedEnvelope {
  const trimmed = base64Xdr.trim();
  if (!trimmed) {
    throw new Error("Transaction XDR input cannot be empty.");
  }

  const envelope = xdr.TransactionEnvelope.fromXDR(trimmed, "base64");
  const envType = envelope.switch().name;

  // Attempt high-level parse for hash and convenience fields.
  let hash: string | undefined;
  try {
    const parsed = TransactionBuilder.fromXDR(trimmed, networkPassphrase);
    hash = parsed.hash().toString("hex");
  } catch {
    // Low-level XDR decoding still works even if network passphrase differs.
  }

  let rawOps: xdr.Operation[] = [];
  let sourceAccount: string | undefined;
  let sequence: string | undefined;
  let fee = "0";
  let memo: { type: string; value?: string } | undefined;
  let footprint: ResourceFootprint | undefined;
  let signatureCount = 0;

  if (envType === "envelopeTypeTx" || envType === "envelopeTypeTxFeeBump") {
    const v1 = envType === "envelopeTypeTxFeeBump" ? envelope.feeBump().tx().innerTx().v1() : envelope.v1();
    const tx = v1.tx();
    signatureCount = v1.signatures().length;
    fee = envType === "envelopeTypeTxFeeBump" ? envelope.feeBump().tx().fee().toString() : String(tx.fee());
    sequence = tx.seqNum().toString();
    rawOps = tx.operations();

    const src = tx.sourceAccount();
    if (src.switch().name === "keyTypeEd25519") {
      sourceAccount = Address.account(src.ed25519()).toString();
    } else if (src.switch().name === "keyTypeMuxedEd25519") {
      sourceAccount = Address.account(src.med25519().ed25519()).toString();
    }

    memo = decodeMemo(tx.memo());

    const ext = tx.ext();
    if (ext.switch() === 1) {
      footprint = decodeFootprint(ext.sorobanData());
    }
  } else if (envType === "envelopeTypeTxV0") {
    const v0 = envelope.v0();
    const tx = v0.tx();
    fee = String(tx.fee());
    sequence = tx.seqNum().toString();
    rawOps = tx.operations();
    signatureCount = v0.signatures().length;
    memo = decodeMemo(tx.memo());
  }

  const operations = rawOps.map((op, index) => decodeOperation(op, index));

  return {
    envelopeType: envType,
    networkPassphrase,
    hash,
    sourceAccount,
    sequence,
    fee,
    memo,
    operations,
    footprint,
    signatureCount,
  };
}

/**
 * Summarizes a transaction memo. Text is decoded as UTF-8, ids as decimal
 * strings, and hash and return memos as 64-character hex. Returns undefined
 * for memoNone.
 */
export function decodeMemo(txMemo: xdr.Memo): { type: string; value?: string } | undefined {
  const memoKind = txMemo.switch().name;
  if (memoKind === "memoText") {
    return { type: "text", value: txMemo.text().toString("utf-8") };
  } else if (memoKind === "memoId") {
    return { type: "id", value: txMemo.id().toString() };
  } else if (memoKind === "memoHash") {
    return { type: "hash", value: Buffer.from(txMemo.hash()).toString("hex") };
  } else if (memoKind === "memoReturn") {
    return { type: "return", value: Buffer.from(txMemo.retHash()).toString("hex") };
  } else if (memoKind !== "memoNone") {
    return { type: memoKind };
  }
  return undefined;
}

function decodeOperation(op: xdr.Operation, index: number): DecodedOperation {
  const body = op.body();
  const type = body.switch().name;
  let source: string | undefined;
  const opSrc = op.sourceAccount();
  if (opSrc && opSrc.switch().name === "keyTypeEd25519") {
    source = Address.account(opSrc.ed25519()).toString();
  }

  if (type === "invokeHostFunction") {
    const invokeOp = body.invokeHostFunctionOp();
    const hostFn = invokeOp.hostFunction();
    const fnSwitch = hostFn.switch().name;
    const auth = decodeAuthEntries(invokeOp.auth());

    if (fnSwitch === "hostFunctionTypeInvokeContract") {
      const invokeContract = hostFn.invokeContract();
      const contractId = Address.fromScAddress(invokeContract.contractAddress()).toString();
      const functionName = invokeContract.functionName().toString();
      const args = invokeContract.args().map(formatScVal);
      return {
        index,
        type,
        source,
        contractId,
        functionName,
        args,
        auth,
        summary: `invoke ${contractId.slice(0, 8)}…::${functionName}(${args.map(stringifyScVal).join(", ")})`,
      };
    }

    return {
      index,
      type,
      source,
      auth,
      summary: `hostFunction:${fnSwitch}`,
    };
  }

  return {
    index,
    type,
    source,
    summary: type,
  };
}
