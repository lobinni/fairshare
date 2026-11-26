/**
 * Single-operation acceptance: seal one quotation against the configured deployment.
 * Run it when you want one real transaction rather than the whole live sequence.
 *
 *   ENABLE_WRITE=STABLE_STUDIONET_61999 npx tsx scripts/accept.ts
 */
import { readFile } from "node:fs/promises";
import { createAccount, createClient, generatePrivateKey } from "genlayer-js";
import { studionet } from "genlayer-js/chains";
import { FairShareApi, readBook } from "../sdk/client.js";
import { contractAddress, loadDeployment, verifySource } from "../sdk/config.js";
import type { Address, Specification, WriteIntent } from "../sdk/types.js";
import type { Address, Specification, WriteIntent } from "../sdk/types.js";

const deployment = loadDeployment();
if (process.env.ENABLE_WRITE !== `STABLE_STUDIONET_${deployment.chainId}`) {
  throw Error("Explicit live write opt-in required");
}
const contract = contractAddress();
if (!deployment.sourceSha256) throw Error("Record sourceSha256 in deployment.json first");

const key = process.env.STUDIO_PRIVATE_KEY ?? generatePrivateKey();
const account = createAccount(key);
const client = createClient({ chain: studionet, endpoint: deployment.rpc, account });
await verifySource(client, contract, deployment.sourceSha256);

/** The quotation is read from disk so the operator supplies live input for the run. */
const raw = await readFile("examples/cooperative-print.json", "utf8");
const input = JSON.parse(raw) as { specification: Specification; tag: string };
// The signing account becomes the first roster member; the remaining roster
// addresses stay as supplied so the roster stays distinct.
input.specification.members = input.specification.members.map((m, index) =>
  index === 0 ? { ...m, address: account.address.toLowerCase() as Address } : m,
);

const api = new FairShareApi(client, contract, deployment.sourceSha256, account.address.toLowerCase() as Address);
const intent: WriteIntent = { method: "seal", tag: input.tag, specification: input.specification };

console.log(`Signing as ${account.address} against ${contract}`);
const pending = await api.submit(intent);
console.log(`Broadcast ${pending.hash}; persist it before polling`);
const verified = await api.resume(pending, (phase) => console.log(`phase ${phase}`));
const book = await readBook(client, contract, verified.hash);
console.log(JSON.stringify({ state: book?.state, revision: book?.revision, id: book?.id }, null, 2));
