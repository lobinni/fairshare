/**
 * The one place a contract address is decided.
 *
 * Resolution order:
 *   1. FAIRSHARE_CONTRACT_ADDRESS environment variable (scripts and CLI runs)
 *   2. deployment.json `address` field (the committed source of truth)
 *
 * Nothing else in this repository may hardcode an address. Change the deployment
 * by editing deployment.json, and every script, SDK call and browser view follows.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import type { Address, DeploymentManifest } from "./types.js";
import { FairShareApi, readClient as readClientBase, verifySource } from "./client.js";
import type { Client } from "./net.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const manifestPath = path.resolve(here, "..", "deployment.json");

let cached: DeploymentManifest | null = null;

export function loadDeployment(): DeploymentManifest {
  if (cached) return cached;
  const raw = readFileSync(manifestPath, "utf8");
  cached = JSON.parse(raw) as DeploymentManifest;
  return cached;
}

export function overrideAddress(): string | null {
  const value = process.env.FAIRSHARE_CONTRACT_ADDRESS;
  return value && value.trim() ? value.trim() : null;
}

export function contractAddress(): Address {
  const fromEnv = overrideAddress();
  if (fromEnv) {
    if (!/^0x[0-9a-fA-F]{40}$/.test(fromEnv)) {
      throw new Error("FAIRSHARE_CONTRACT_ADDRESS is not a 20-byte hex address");
    }
    return fromEnv as Address;
  }
  const manifest = loadDeployment();
  if (manifest.status !== "DEPLOYED" || !manifest.address) {
    throw new Error("NOT_DEPLOYED: run scripts/deploy.ts and record the address in deployment.json");
  }
  return manifest.address;
}

export function isDeployed(): boolean {
  try {
    contractAddress();
    return true;
  } catch {
    return false;
  }
}

export function network(): { name: string; chainId: number; rpc: string; sdk: string } {
  const manifest = loadDeployment();
  return { name: manifest.network, chainId: manifest.chainId, rpc: manifest.rpc, sdk: manifest.sdk };
}

export function manifestPathOnDisk(): string {
  return manifestPath;
}

/** Script-side convenience: a read client pointed at the recorded RPC. */
export function readClient(): Client {
  return readClientBase(loadDeployment().rpc);
}

/** The address every script read and write uses. */
export function configuredContract(): Address {
  return contractAddress();
}

/** Builds an API bound to the recorded address and release digest. */
export function createApi(client: Client, signer: Address): FairShareApi {
  const deployment = loadDeployment();
  return new FairShareApi(client, contractAddress(), deployment.sourceSha256, signer);
}

export { verifySource };
