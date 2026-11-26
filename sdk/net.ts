/**
 * Isomorphic network surface. Safe to import from the browser and from Node:
 * it holds only chain constants and client factories, and never reads the
 * filesystem. Address resolution lives in sdk/config.ts for scripts and in
 * src/lib/release.ts for the browser.
 */
import { createClient } from "genlayer-js";
import { studionet } from "genlayer-js/chains";

export const CHAIN_ID = 61999;
export const RPC = "https://studio.genlayer.com/api";
export const NETWORK_NAME = "Stable Studionet";
export const SDK_VERSION = "genlayer-js@2.0.0-rc.3";

export type Client = ReturnType<typeof createClient>;
export type Provider = NonNullable<Parameters<typeof createClient>[0]>["provider"];

export { createClient, studionet };

export function readClient(endpoint: string = RPC): Client {
  return createClient({ chain: studionet, endpoint });
}
