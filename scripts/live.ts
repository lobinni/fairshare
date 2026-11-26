/**
 * Live acceptance against the configured deployment.
 *
 * Every operation below is a real transaction against the contract recorded in
 * deployment.json. No fixture, no offline book and no recorded receipt is
 * substituted for live state. Run it only after scripts/deploy.ts succeeded.
 *
 *   ENABLE_WRITE=STABLE_STUDIONET_61999 npx tsx scripts/live.ts
 */
import { mkdir, readFile, writeFile, rename } from "node:fs/promises";
import { createHash } from "node:crypto";
import { createAccount, createClient, generatePrivateKey } from "genlayer-js";
import { studionet } from "genlayer-js/chains";
import { FairShareApi, checkReceipt, checkIntentBinding, receiptStatus, sameSource } from "../sdk/client.js";
import { contractAddress, loadDeployment, verifySource } from "../sdk/config.js";
import type { Address, Book, PendingWrite, Specification, WriteIntent } from "../sdk/types.js";
import type { Address, Book, PendingWrite, Specification, WriteIntent } from "../sdk/types.js";

const deployment = loadDeployment();
if (process.env.ENABLE_WRITE !== `STABLE_STUDIONET_${deployment.chainId}`) {
  throw Error("Explicit live acceptance opt-in required");
}
if (deployment.status !== "DEPLOYED" || !deployment.address || !deployment.sourceSha256) {
  throw Error("Run scripts/deploy.ts and record the address in deployment.json first");
}
const contract = contractAddress();

const stringify = (v: unknown) => JSON.stringify(v, (_, x) => (typeof x === "bigint" ? x.toString() : x), 2) + "\n";
const load = async (p: string, fallback: any = null) => {
  try {
    return JSON.parse(await readFile(p, "utf8"));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return fallback;
    throw e;
  }
};
const save = async (p: string, v: unknown) => {
  await writeFile(p + ".tmp", stringify(v));
  await rename(p + ".tmp", p);
};

await mkdir(".local", { recursive: true, mode: 0o700 });
await mkdir("evidence/receipts", { recursive: true });

let keys = await load(".local/actors.json");
if (!keys) {
  keys = Object.fromEntries(["owner", "member", "second", "outsider"].map((x) => [x, generatePrivateKey()]));
  await writeFile(".local/actors.json", stringify(keys), { mode: 0o600, flag: "wx" });
}

const actors = Object.fromEntries(
  Object.entries(keys as Record<string, `0x${string}`>).map(([name, key]) => {
    const account = createAccount(key);
    return [
      name,
      { address: account.address.toLowerCase() as Address, client: createClient({ chain: studionet, endpoint: deployment.rpc, account }) },
    ];
  }),
);
const api = (actor: string) => new FairShareApi(actors[actor].client, contract, deployment.sourceSha256, actors[actor].address);

await verifySource(actors.owner.client, contract, deployment.sourceSha256);
const localSource = (await readFile(deployment.contract)).toString("utf8");
const deployedSource = await actors.owner.client.getContractCode(contract);
if (typeof deployedSource !== "string" || !sameSource(deployedSource, localSource)) {
  throw Error("Local source mismatch after line-ending normalisation");
}

/** A quotation supplied by the operator for this run. It is live input, never a stored result. */
function quotationForRun(): Specification {
  const members = [
    { name: "organiser", address: actors.owner.address, description: "Places the shared order and holds the quotation." },
    { name: "studio", address: actors.member.address, description: "Prepares artwork and approves proofs." },
    { name: "venue", address: actors.second.address, description: "Hosts the session and takes delivery." },
  ];
  return {
    title: "Live acceptance quotation",
    currency: "GBP",
    quotation:
      "Shared print run priced per participant: organiser 120.00, studio 180.00, venue 95.00. " +
      "Artwork preparation 240.00 for any subset containing the studio. Delivery 60.00 when the venue participates. " +
      "Setup on site 45.00 charged once when two or more participants are served.",
    source_locator: "Supplier quotation supplied for this acceptance run",
    members,
  };
}

const evidencePath = "evidence/live.json";
const evidence = await load(evidencePath, {
  kind: "live-acceptance",
  protocol: deployment.protocol,
  deployment: { address: contract, sourceSha256: deployment.sourceSha256, chainId: deployment.chainId },
  actors: {},
  operations: [],
});
if (evidence.deployment.address !== contract) throw Error("Existing acceptance belongs to another deployment");

async function step(name: string, actor: string, intent: WriteIntent, expectedError?: string): Promise<Book> {
  const entry = evidence.operations.find((x: any) => x.name === name);
  if (entry?.verified) return entry.book as Book;
  const clientApi = api(actor);
  let record = entry;
  if (!record) {
    record = {
      name,
      intent: { method: intent.method },
      signer: actors[actor].address,
      phase: "SUBMITTING",
      expectedError,
      before: intent.method === "seal" ? null : await clientApi.getBook((intent as { bookId: string }).bookId),
    };
    evidence.operations.push(record);
    await save(evidencePath, evidence);
    record.pending = (await clientApi.submit(intent)) as PendingWrite;
    record.phase = "SUBMITTED";
    await save(evidencePath, evidence);
  }
  const pending = record.pending as PendingWrite;
  const receipt = await actors[actor].client.getTransaction({ hash: pending.hash as never });
  if (receiptStatus(receipt) !== "FINALIZED") throw Error(`${name} did not finalize; resume hash ${pending.hash}`);
  checkReceipt(receipt, pending.hash);
  if (expectedError) {
    record.verified = true;
    record.outcome = expectedError;
    await save(evidencePath, evidence);
    return null as unknown as Book;
  }
  checkIntentBinding(receipt, pending.intent);
  const bookId = pending.intent.method === "seal" ? String(record.sealId ?? "") : (pending.intent as { bookId: string }).bookId;
  const book = await clientApi.getBook(bookId);
  if (!book) throw Error(`${name}: book missing after finalization`);
  record.verified = true;
  record.book = book;
  await save(evidencePath, evidence);
  await writeFile(`evidence/receipts/${name}.json`, stringify(receiptView(receipt)));
  return book;
}

function receiptView(raw: unknown): Record<string, unknown> {
  const r = raw as Record<string, any>;
  return {
    hash: r.hash ?? r.txId,
    status: r.statusName ?? String(r.status),
    result: r.resultName ?? r.result_name,
    execution: r.txExecutionResultName,
  };
}

const specification = quotationForRun();
const sealed = await step("seal", "owner", { method: "seal", tag: "live-run", specification });
const assessed = await step("assess", "owner", { method: "assess", bookId: sealed.id, revision: sealed.revision });
console.log(`Assessed ${assessed.id} into ${assessed.state}`);

if (assessed.state === "READY" && assessed.allocation_hash) {
  for (const actor of ["owner", "member", "second"]) {
    const current = (await api(actor).getBook(assessed.id))!;
    if (current.state !== "READY") break;
    await step(`approve-${actor}`, actor, {
      method: "approve",
      bookId: current.id,
      revision: current.revision,
      allocationHash: current.allocation_hash!,
    });
  }
}

evidence.actors = Object.fromEntries(Object.entries(actors).map(([n, a]) => [n, a.address]));
await save(evidencePath, evidence);
const final = await api("owner").getBook(sealed.id);
console.log(`Final state ${final?.state} with ${final?.approvals.length ?? 0} approvals`);
