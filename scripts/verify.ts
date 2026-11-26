import { protocolInfo, sameSource } from "../sdk/client.js";
import { configuredContract, loadDeployment, readClient, verifySource } from "../sdk/config.js";
/** Read-only verification of the configured deployment. Nothing is signed or sent. */
import { readFile } from "node:fs/promises";

const deployment = loadDeployment();
const client = readClient();
const contract = configuredContract();

if (!deployment.sourceSha256) {
  throw Error("deployment.json has no sourceSha256; record it after deploying");
}

// Half one: the local release source must be the deployed document.
const local = (await readFile(deployment.contract)).toString("utf8");
const deployed = await client.getContractCode(contract);
if (typeof deployed !== "string" || deployed.length === 0) {
  throw Error("The configured address returned no contract source");
}
if (!sameSource(deployed, local)) {
  throw Error("Local contract source differs from the deployed source after line-ending normalisation");
}

// Half two: the recorded digest must be the digest of the deployed bytes, unchanged.
const verified = await verifySource(client, contract, deployment.sourceSha256);
const info = await protocolInfo(client, contract);

console.log(
  JSON.stringify(
    {
      network: deployment.network,
      chainId: deployment.chainId,
      contract,
      sourceSha256: verified,
      matchesManifest: verified === deployment.sourceSha256,
      localMatchesDeployed: true,
      lineEndings: deployment.lineEndings ?? "LF",
      protocol: info.version,
      maxMembers: info.max_members,
      currencyDecimals: info.currency_decimals,
      rulesLength: String(info.rules ?? "").length,
    },
    null,
    2,
  ),
);
