/**
 * Browser-side release adapter. The single source of truth is still
 * deployment.json; it is imported directly so the bundle carries the recorded
 * address without any file access. No component may hardcode an address.
 */
import manifest from "../../deployment.json";
import { CHAIN_ID, NETWORK_NAME, RPC, SDK_VERSION } from "../../sdk/net.js";
import type { Address } from "../../sdk/types.js";

export interface ReleaseManifest {
  protocol: string;
  status: string;
  network: string;
  chainId: number;
  rpc: string;
  sdk: string;
  contract: string;
  address: Address | null;
  explorer?: string;
  sourceSha256: string | null;
  lineEndings?: "CRLF" | "LF";
  deployTransaction: string | null;
  updatedAt: string | null;
}

export const RELEASE = manifest as unknown as ReleaseManifest;

export const isDeployedRelease = (release: ReleaseManifest = RELEASE): boolean =>
  release.status === "DEPLOYED" && typeof release.address === "string" && /^0x[0-9a-fA-F]{40}$/.test(release.address);

/**
 * A build-time address override, if any. Vite injects `import.meta.env`; a plain
 * Node run has no such global, so the override is simply absent there.
 */
function envOverride(): string | null {
  const scope = import.meta as unknown as { env?: Record<string, string | undefined> };
  const value = scope.env?.VITE_FAIRSHARE_CONTRACT_ADDRESS?.trim();
  return value ? value : null;
}

/** Browser override wins, then the recorded manifest. Same order as sdk/config.ts. */
export function releaseAddress(): Address | null {
  const override = envOverride();
  if (override && /^0x[0-9a-fA-F]{40}$/.test(override)) return override as Address;
  return isDeployedRelease() ? (RELEASE.address as Address) : null;
}

export function explorerUrl(): string | null {
  if (RELEASE.explorer) return RELEASE.explorer;
  const address = releaseAddress();
  return address ? `https://explorer-studio.genlayer.com/address/${address}` : null;
}

/** Replaces the address inside an owner-qualified book ID with a readable label. */
export function shortAddress(value: string): string {
  return value.length > 14 ? `${value.slice(0, 8)}…${value.slice(-6)}` : value;
}

/** Where the configured contract can be inspected. Rendered as a link, never as a raw address. */
export const EXPLORER = explorerUrl();

export { CHAIN_ID, NETWORK_NAME, RPC, SDK_VERSION };
