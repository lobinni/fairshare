/**
 * Read-only receipt inspector.
 *
 *   npx tsx scripts/tx.ts <transaction-hash> [<transaction-hash> ...]
 *
 * Prints the normalised receipt, the decoded call and the fee fields for each
 * hash, so a failed transaction can be diagnosed without signing anything.
 */
import { createClient } from "genlayer-js";
import { studionet } from "genlayer-js/chains";
import { transactionsStatusNumberToName } from "genlayer-js/types";
import { loadDeployment } from "../sdk/config.js";
import { receiptStatus } from "../sdk/client.js";

const deployment = loadDeployment();
const hashes = process.argv.slice(2);
if (hashes.length === 0) {
  console.error("usage: npx tsx scripts/tx.ts <transaction-hash> [...]");
  process.exit(2);
}
if (!/^0x[0-9a-fA-F]{64}$/.test(hashes[0])) {
  console.error("expected a 32-byte hex transaction hash");
  process.exit(2);
}

const client = createClient({ chain: studionet, endpoint: deployment.rpc });

const pick = (o: Record<string, any>, keys: string[]) => {
  const out: Record<string, unknown> = {};
  for (const k of keys) if (o?.[k] !== undefined) out[k] = o[k];
  return out;
};

for (const hash of hashes) {
  let raw: any;
  try {
    raw = await client.getTransaction({ hash: hash as `0x${string}` });
  } catch (e) {
    console.log(JSON.stringify({ hash, error: String((e as Error).message ?? e) }, null, 2));
    continue;
  }
  const r = (raw ?? {}) as Record<string, any>;
  const decoded = r.txDataDecoded ?? r.data ?? {};
  const consensus = r.consensus_data ?? r.consensusData ?? {};
  const leaders = Array.isArray(consensus.leader_receipt) ? consensus.leader_receipt : [];
  const leader = leaders.filter((x: any) => x?.mode === "leader").at(-1);

  console.log(
    JSON.stringify(
      {
        hash,
        status: receiptStatus(r),
        statusRaw: pick(r, ["status", "statusName", "txExecutionResultName", "execution_result_name", "resultName", "result_name"]),
        sender: r.from_address ?? r.sender,
        decoded: pick(decoded as Record<string, any>, ["functionName", "function_name", "leaderOnly", "leader_only", "args", "value", "gasLimit", "gasPrice", "fees", "fee"]),
        fees: pick(r, ["fees", "fee", "fee_distribution", "feeDistribution", "fee_value", "feeValue", "gas_price", "gasPrice"]),
        gas: pick(r, ["gas", "gas_used", "gasUsed", "gas_limit", "gasLimit", "effective_gas_price"]),
        error: r.error ?? r.error_message ?? r.errorMessage ?? r.revert_reason ?? null,
        leader: leader
          ? pick(leader, ["mode", "execution_result", "execution_result_name", "error", "result", "gas_used", "fee", "return_value"])
          : null,
        consensusResult: pick(consensus as Record<string, any>, ["result", "result_name", "agreement"]),
        rawKeys: Object.keys(r).slice(0, 60),
        statusNames: Object.keys(transactionsStatusNumberToName ?? {}).slice(0, 8),
      },
      null,
      2,
    ),
  );
}
