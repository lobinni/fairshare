import { sameSource } from "../sdk/client.js";
import { configuredContract, loadDeployment, manifestPathOnDisk, readClient } from "../sdk/config.js";
/**
 * Refreshes deployment.json from the chain. Read only: it never signs or sends.
 *
 *   npx tsx scripts/record.ts
 *
 * Use it when the contract was deployed outside this repository, or after a
 * redeploy. It reads the deployed source, hashes it, compares the digest with
 * the local release source and writes the verified values back into the single
 * manifest every other reader uses.
 */
import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const deployment = loadDeployment();
const client = readClient();
const contract = configuredContract();

const onChain = await client.getContractCode(contract);
if (typeof onChain !== "string" || onChain.length === 0) {
  throw Error("The configured address returned no contract source");
}

const chainSha256 = createHash("sha256").update(onChain).digest("hex");
const local = (await readFile(deployment.contract)).toString("utf8");

if (!sameSource(onChain, local)) {
  throw Error(
    `Deployed source differs from ${deployment.contract} beyond line endings. ` +
      "Restore the release source before recording, otherwise every verification will fail.",
  );
}

const updated = {
  ...deployment,
  status: "DEPLOYED",
  address: contract,
  explorer: `https://explorer-studio.genlayer.com/address/${contract}`,
  sourceSha256: chainSha256,
  updatedAt: new Date().toISOString(),
};

await writeFile(manifestPathOnDisk(), JSON.stringify(updated, null, 2) + "\n");
console.log(
  JSON.stringify(
    { address: contract, sourceSha256: chainSha256, matchesLocalSource: true, writtenTo: manifestPathOnDisk() },
    null,
    2,
  ),
);
