/** Normalizes an RPC receipt into the public evidence shape used by every acceptance run. */
export function publicReceipt(raw: unknown): Record<string, unknown> {
  const r = (raw ?? {}) as Record<string, any>;
  const keep = [
    "hash",
    "txId",
    "status",
    "statusName",
    "from_address",
    "sender",
    "to_address",
    "recipient",
    "resultName",
    "result_name",
    "txExecutionResultName",
    "execution_mode",
    "leader_only",
  ];
  const out: Record<string, unknown> = {};
  for (const key of keep) if (r[key] !== undefined) out[key] = r[key];
  const decoded = r.txDataDecoded ?? r.data;
  if (decoded && typeof decoded === "object") {
    out.decoded = {
      functionName: decoded.functionName ?? decoded.function_name,
      args: Array.isArray(decoded.args) ? decoded.args.length : undefined,
      leaderOnly: decoded.leaderOnly ?? decoded.leader_only,
    };
  }
  const consensus = r.consensus_data ?? r.consensusData;
  if (consensus && typeof consensus === "object") {
    const leaders = (consensus as Record<string, any>).leader_receipt;
    out.consensus = {
      leaderReceipts: Array.isArray(leaders) ? leaders.length : 0,
      leaderMode: Array.isArray(leaders) ? leaders.filter((x: any) => x?.mode === "leader").length : 0,
    };
  }
  return out;
}
