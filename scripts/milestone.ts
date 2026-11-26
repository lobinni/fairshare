/**
 * Read-only live verification: confirms the configured deployment, re-reads every
 * book this signer created and checks the recorded source digest. Nothing is signed.
 *
 *   npx tsx scripts/milestone.ts
 */
import { readFile } from "node:fs/promises";
import { listBooks, readBook, protocolInfo, sameSource } from "../sdk/client.js";
import { configuredContract, contractAddress, loadDeployment, readClient, verifySource } from "../sdk/config.js";
import type { Address, Book } from "../sdk/types.js";
import type { Address, Book } from "../sdk/types.js";

const deployment = loadDeployment();
const contract = configuredContract();
const client = readClient();

if (!deployment.sourceSha256) throw Error("Record sourceSha256 in deployment.json first");
const local = (await readFile(deployment.contract)).toString("utf8");
const deployed = await client.getContractCode(contract);
if (typeof deployed !== "string" || !sameSource(deployed, local)) {
  throw Error("Local source differs from the deployed source after line-ending normalisation");
}

const verified = await verifySource(client, contract, deployment.sourceSha256);
const info = await protocolInfo(client, contract);

let owner: Address | null = null;
try {
  const stored = await readFile(".local/actors.json", "utf8");
  owner = (JSON.parse(stored).owner ?? null) as Address | null;
} catch {
  owner = null;
}

const books: Book[] = [];
if (owner) {
  for (const id of await listBooks(client, contract, owner)) {
    const book = await readBook(client, contract, id);
    if (book) books.push(book);
  }
}

const summary = books.reduce<Record<string, number>>((acc, book) => {
  acc[book.state] = (acc[book.state] ?? 0) + 1;
  return acc;
}, {});

console.log(
  JSON.stringify(
    {
      protocol: deployment.protocol,
      network: deployment.network,
      chainId: deployment.chainId,
      contract,
      sourceVerified: verified === deployment.sourceSha256,
      onChainVersion: info.version,
      booksRead: books.length,
      states: summary,
      terminal: books.filter((b) => b.state === "COMMITTED" || b.state === "CANCELLED").length,
      addressFrom: deployment.address ? "deployment.json" : "environment override",
      resolvedWith: contractAddress() === contract,
    },
    null,
    2,
  ),
);
