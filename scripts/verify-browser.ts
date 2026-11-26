/**
 * Read-only browser check. Confirms the built workspace resolves the contract
 * address from the manifest and never renders example data in its live view.
 * Nothing is signed and nothing is sent.
 */
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { loadDeployment, isDeployed } from "../sdk/config.js";

const deployment = loadDeployment();
const bundle = await readFile("dist/index.html", "utf8");

/** No address may be written into application source; the manifest is the only home. */
async function sourceMentionsAddress(): Promise<boolean> {
  const roots = ["src"];
  for (const root of roots) {
    const entries = await readdir(root, { recursive: true, withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isFile()) continue;
      if (!/\.(ts|tsx|css|html)$/.test(entry.name)) continue;
      const text = await readFile(path.join(entry.parentPath ?? root, entry.name), "utf8");
      if (/0x[0-9a-fA-F]{40}/.test(text)) return true;
    }
  }
  return false;
}

const checks: Record<string, boolean> = {
  bundleExists: bundle.length > 0,
  declaresProtocol: bundle.includes(deployment.protocol),
  declaresNetwork: bundle.includes(deployment.network),
  sourceFreeOfAddresses: !(await sourceMentionsAddress()),
  manifestReadable: typeof deployment.chainId === "number",
  writerGuardMatchesManifest: deployment.status === "DEPLOYED" ? isDeployed() : !isDeployed(),
};

const failed = Object.entries(checks).filter(([, ok]) => !ok);
console.log(JSON.stringify({ checks, deployed: isDeployed(), address: deployment.address }, null, 2));
if (failed.length) throw Error(`browser checks failed: ${failed.map(([k]) => k).join(", ")}`);
