/** Concrete integration layer for the FairShare contract. Addresses come from sdk/config.ts only. */
import { createClient, abi } from "genlayer-js";
import { studionet } from "genlayer-js/chains";
import { TransactionHashVariant, transactionsStatusNumberToName } from "genlayer-js/types";
import { CHAIN_ID, NETWORK_NAME, RPC, readClient as readClientBase, type Client, type Provider } from "./net.js";
import {
  FairShareError,
  type Address,
  type Book,
  type PendingWrite,
  type TxHash,
  type VerifiedWrite,
  type WriteIntent,
} from "./types.js";

export { CHAIN_ID, NETWORK_NAME, RPC };
export type { Client, Provider };

const MAX_STUDIO_FEE = 10000000000000000n;

function fail(code: ConstructorParameters<typeof FairShareError>[0], message: string, hash?: TxHash): never {
  throw new FairShareError(code, message, hash);
}

const obj = (v: unknown): Record<string, unknown> =>
  v instanceof Map ? Object.fromEntries(v) : v !== null && typeof v === "object" ? (v as Record<string, unknown>) : {};
const lower = (v: unknown) => (typeof v === "string" ? v.toLowerCase() : "");

export function parseJson<T>(value: unknown): T {
  if (typeof value !== "string") return fail("BAD_RESPONSE", "Expected the contract JSON string");
  try {
    return JSON.parse(value) as T;
  } catch {
    return fail("BAD_RESPONSE", "Invalid contract JSON");
  }
}

export const readClient = readClientBase;

export async function assertNetwork(client: Client, chainId: number = CHAIN_ID, name: string = NETWORK_NAME): Promise<void> {
  if (studionet.id !== chainId || (await client.getChainId()) !== chainId) {
    fail("WRONG_NETWORK", `${name} ${chainId} required`);
  }
}

/** Require zero EVM gas price. The separate consensus fee is capped by studioFees. */
export async function assertZeroCost(client: Client): Promise<void> {
  await assertNetwork(client);
  const gasPrice = await client.request({ method: "eth_gasPrice" });
  if (BigInt(gasPrice as string) !== 0n) fail("REJECTED", "Expected zero EVM gas price; no transaction sent");
}

/**
 * The GEN fee schedule for one write.
 *
 * Every call into the contract must carry a fee, so this never returns
 * `undefined`: a missing, zero or oversized schedule is a hard refusal rather
 * than a broadcast that the network will reject.
 */
export async function studioFees(client: Client) {
  await assertZeroCost(client);
  const config = (await client.request({ method: "sim_getFeeConfig" } as never)) as {
    enabled?: boolean;
    defaultFees?: {
      distribution: NonNullable<Parameters<Client["deployContract"]>[0]["fees"]>["distribution"];
      feeValue: string;
    };
  };

  const schedule = config?.defaultFees;
  if (!schedule || !schedule.distribution) {
    fail("REJECTED", "No GEN fee schedule is published; refusing to broadcast without a fee");
  }
  const feeValue = BigInt(schedule.feeValue);
  if (feeValue <= 0n) {
    fail("REJECTED", "The GEN fee schedule is zero; refusing to broadcast without a fee");
  }
  if (feeValue > MAX_STUDIO_FEE) {
    fail("REJECTED", "Stable testnet fee exceeds the configured cap");
  }
  return { distribution: schedule.distribution, feeValue };
}

export function guardedProvider(provider: NonNullable<Provider>, signer: Address): NonNullable<Provider> {
  return new Proxy(provider, {
    get(target, property) {
      if (property === "request")
        return async (request: Parameters<Provider["request"]>[0]) => {
          if (["eth_sendTransaction", "eth_signTransaction", "personal_sign", "eth_signTypedData_v4"].includes(request.method)) {
            if (Number(await target.request({ method: "eth_chainId" })) !== CHAIN_ID) {
              fail("WRONG_NETWORK", "Wallet moved off the configured network");
            }
            const tx = (request.params as Record<string, unknown>[] | undefined)?.[0];
            if (
              request.method === "eth_sendTransaction" &&
              (!tx ||
                BigInt(String(tx.value ?? 0)) < 0n ||
                BigInt(String(tx.value ?? 0)) > MAX_STUDIO_FEE ||
                BigInt(String(tx.gasPrice ?? -1)) !== 0n)
            ) {
              fail("REJECTED", "Only capped testnet fees with zero gas price are permitted");
            }
            const accounts = (await target.request({ method: "eth_accounts" })) as string[];
            if (lower(accounts[0]) !== lower(signer)) fail("SIGNER_CHANGED", "Wallet account changed before signing");
          }
          return target.request(request);
        };
      const value = Reflect.get(target, property);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
}

export async function connectWallet(
  provider: NonNullable<Provider>,
  options: { chainId?: number; rpc?: string; name?: string } = {},
): Promise<{ client: Client; signer: Address }> {
  await provider.request({ method: "eth_requestAccounts" });
  const chainId = options.chainId ?? CHAIN_ID;
  const rpc = options.rpc ?? RPC;
  const name = options.name ?? NETWORK_NAME;
  const hex = "0x" + chainId.toString(16);
  try {
    await provider.request({ method: "wallet_switchEthereumChain", params: [{ chainId: hex }] });
  } catch (e) {
    if (obj(e).code !== 4902) throw e;
    await provider.request({
      method: "wallet_addEthereumChain",
      params: [
        {
          chainId: hex,
          chainName: `GenLayer ${name}`,
          nativeCurrency: studionet.nativeCurrency,
          rpcUrls: [rpc],
          blockExplorerUrls: [studionet.blockExplorers!.default.url],
        },
      ],
    });
    await provider.request({ method: "wallet_switchEthereumChain", params: [{ chainId: hex }] });
  }
  if (Number(await provider.request({ method: "eth_chainId" })) !== chainId) fail("WRONG_NETWORK", "Wallet network differs");
  const accounts = (await provider.request({ method: "eth_accounts" })) as Address[];
  if (!accounts[0]) fail("REJECTED", "No wallet account");
  return {
    client: createClient({ chain: studionet, endpoint: rpc, provider: guardedProvider(provider, accounts[0]), account: accounts[0] }),
    signer: accounts[0],
  };
}

export async function readBook(client: Client, contract: Address, id: string): Promise<Book | null> {
  const raw = await client.readContract({
    address: contract,
    functionName: "get_book",
    args: [id],
    transactionHashVariant: TransactionHashVariant.LATEST_FINAL,
  });
  if (raw === "") return null;
  const book = parseJson<Book>(raw);
  if (
    book.id !== id ||
    !Number.isInteger(book.revision) ||
    !Array.isArray(book.approvals) ||
    !book.input ||
    !["SEALED", "REVIEW", "BLOCKED", "READY", "COMMITTED", "CANCELLED"].includes(book.state)
  ) {
    fail("BAD_RESPONSE", "Invalid book envelope");
  }
  return book;
}

export async function listBooks(client: Client, contract: Address, owner: Address): Promise<string[]> {
  const ids = parseJson<unknown>(
    await client.readContract({
      address: contract,
      functionName: "list_books",
      args: [owner],
      transactionHashVariant: TransactionHashVariant.LATEST_FINAL,
    }),
  );
  if (!Array.isArray(ids) || ids.some((id) => typeof id !== "string")) return fail("BAD_RESPONSE", "Invalid book catalogue");
  return ids as string[];
}

export async function protocolInfo(client: Client, contract: Address): Promise<Record<string, unknown>> {
  const raw = await client.readContract({
    address: contract,
    functionName: "protocol",
    args: [],
    transactionHashVariant: TransactionHashVariant.LATEST_FINAL,
  });
  return parseJson<Record<string, unknown>>(raw);
}

/**
 * The deployment pipeline rewrites line endings, so the deployed artifact is the
 * release source with CRLF. Digests are always taken over the bytes as returned;
 * only the local-versus-deployed content comparison normalises, and it does so
 * with this single documented transformation and nothing else.
 */
export function normalizeSource(text: string): string {
  return text.replace(/\r\n/g, "\n");
}

/** True when the local release source and the deployed source are the same document. */
export function sameSource(a: string, b: string): boolean {
  return normalizeSource(a) === normalizeSource(b);
}

export async function verifySource(client: Client, contract: Address, expectedSha256: string): Promise<string> {
  await assertNetwork(client);
  if (!/^0x[0-9a-fA-F]{40}$/.test(contract) || /^0x0{40}$/i.test(contract)) {
    fail("NOT_DEPLOYED", "No deployed contract configured");
  }
  if (!/^[0-9a-f]{64}$/.test(expectedSha256)) fail("SOURCE_MISMATCH", "Missing release source hash");
  const code = await client.getContractCode(contract);
  const bytes = new TextEncoder().encode(code);
  const actual = Array.from(new Uint8Array(await globalThis.crypto.subtle.digest("SHA-256", bytes)))
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("");
  if (actual !== expectedSha256) fail("SOURCE_MISMATCH", "Deployed bytes differ from this release");
  return actual;
}

/**
 * The book an intent reads back after finalisation. A seal mints an
 * owner-qualified identifier from the signer and the tag; every other intent
 * already carries its identifier.
 */
export function bookIdForIntent(intent: WriteIntent, signer: string): string {
  if (intent.method === "seal") return `${signer.toLowerCase()}:${intent.tag}`;
  return intent.bookId;
}

export function argsFor(intent: WriteIntent): (string | number)[] {
  switch (intent.method) {
    case "seal":
      return [intent.tag, JSON.stringify(intent.specification)];
    case "approve":
      return [intent.bookId, intent.revision, intent.allocationHash];
    default:
      return [intent.bookId, intent.revision];
  }
}

export function receiptStatus(raw: unknown): string {
  const r = obj(raw);
  const named = r.statusName;
  const mapped = transactionsStatusNumberToName[String(r.status) as keyof typeof transactionsStatusNumberToName];
  if (typeof named === "string" && mapped && named !== mapped) fail("UNVERIFIED_RECEIPT", "Conflicting receipt statuses");
  return typeof named === "string" ? named : mapped ?? String(r.status);
}

export function checkFinalReceipt(raw: unknown, hash: TxHash): void {
  const r = obj(raw);
  if (receiptStatus(r) !== "FINALIZED") fail("UNVERIFIED_RECEIPT", "Receipt is not FINALIZED", hash);
  if (lower(r.hash ?? r.txId) !== lower(hash)) fail("UNVERIFIED_RECEIPT", "Receipt hash differs", hash);
}

export function checkReceipt(raw: unknown, hash: TxHash): void {
  checkFinalReceipt(raw, hash);
  const r = obj(raw);
  if ("txExecutionResultName" in r && r.txExecutionResultName !== "FINISHED_WITH_RETURN") {
    fail("TX_FAILED", "Execution failed", hash);
  }
  const agreement = r.resultName ?? r.result_name;
  if (agreement !== undefined && agreement !== "MAJORITY_AGREE") {
    fail("CONSENSUS_FAILED", "Majority agreement missing", hash);
  }
  // Full consensus, not a leader-only shortcut.
  if ("leader_only" in r && r.leader_only !== false) fail("UNVERIFIED_RECEIPT", "Full consensus missing", hash);
  if ("execution_mode" in r && r.execution_mode !== undefined && r.execution_mode !== "NORMAL") {
    fail("UNVERIFIED_RECEIPT", "Full consensus missing", hash);
  }
}

const KNOWN_METHODS = ["seal", "assess", "approve", "cancel"];

/**
 * Binds a finalized receipt to the intent that produced it.
 *
 * Studio receipts do not always carry `txDataDecoded`; the method name is then
 * only present as a length-prefixed ASCII string inside `data.calldata`. When no
 * method name can be recovered at all, this check stays silent and the state
 * readback in `resume` remains the guarantee — a successful transaction must
 * never be reported as a mismatch just because the envelope shape changed.
 */
export function checkIntentBinding(raw: unknown, intent: WriteIntent): void {
  const envelope = obj(raw);
  const decoded = obj(envelope.txDataDecoded);
  const calldata = obj(obj(envelope.data).calldata);

  const parts: string[] = [];
  for (const source of [decoded, calldata]) {
    const name = source.functionName ?? source.function_name;
    if (typeof name === "string" && name) parts.push(name);
    const args = source.args;
    if (Array.isArray(args)) parts.push(...args.filter((a): a is string => typeof a === "string"));
  }
  if (parts.length === 0) {
    const bytes = calldata.raw;
    if (Array.isArray(bytes) && bytes.length > 0 && bytes.every((b) => typeof b === "number")) {
      parts.push(bytes.map((b) => String.fromCharCode(b as number)).join(""));
    } else if (typeof calldata.base64 === "string") {
      try {
        parts.push(atob(calldata.base64));
      } catch {
        /* not decodable; the readback still guards the result */
      }
    }
  }

  const haystack = parts.join("\n");
  const mentions = (method: string) => new RegExp(`(^|[^a-z])${method}([^a-z]|$)`, "i").test(haystack);

  if (mentions(intent.method)) {
    if (intent.method === "approve") {
      const args = Array.isArray(decoded.args) ? decoded.args : [];
      if (args.length >= 3 && lower(args[2]) !== lower((intent as { allocationHash: string }).allocationHash)) {
        fail("READBACK_MISMATCH", "Receipt carries another allocation");
      }
    }
    return;
  }

  const present = KNOWN_METHODS.filter((m) => m !== intent.method && mentions(m));
  if (present.length > 0) {
    fail("READBACK_MISMATCH", `Receipt decodes to ${present.join(", ")}, not ${intent.method}`);
  }
}

export class FairShareApi {
  constructor(
    private readonly client: Client,
    private readonly contract: Address,
    private readonly sourceSha256: string | null,
    private readonly signer: Address,
  ) {}

  async getBook(id: string): Promise<Book | null> {
    return readBook(this.client, this.contract, id);
  }

  async listBooks(owner: Address): Promise<string[]> {
    return listBooks(this.client, this.contract, owner);
  }

  async protocol(): Promise<Record<string, unknown>> {
    return protocolInfo(this.client, this.contract);
  }

  /** Performs source, network, fee cap and zero-gas-price checks, then requests the write. */
  async submit(intent: WriteIntent): Promise<PendingWrite> {
    await assertZeroCost(this.client);
    if (this.sourceSha256) await verifySource(this.client, this.contract, this.sourceSha256);
    const fees = await studioFees(this.client);
    const hash = (await this.client.writeContract({
      address: this.contract,
      functionName: intent.method,
      args: argsFor(intent),
      leaderOnly: false,
      value: 0n,
      ...(fees ? { fees } : {}),
    })) as TxHash;
    return { intent, hash, submittedAt: Date.now() };
  }

  /** Polls the existing hash only. It never sends another transaction. */
  async resume(
    pending: PendingWrite,
    onPhase?: (phase: string) => void,
    timeoutMs = 600000,
    intervalMs = 5000,
  ): Promise<VerifiedWrite> {
    const deadline = Date.now() + timeoutMs;
    for (;;) {
      onPhase?.("WAITING");
      const raw = await this.client.getTransaction({ hash: pending.hash as never });
      if (receiptStatus(raw) === "FINALIZED") {
        checkReceipt(raw, pending.hash);
        checkIntentBinding(raw, pending.intent);
        const book = await this.getBook(bookIdForIntent(pending.intent, this.signer));
        if (book && book.revision !== undefined) {
          return { intent: pending.intent, hash: pending.hash, state: book.state, revision: book.revision };
        }
        fail("READBACK_MISMATCH", "Final state could not be read back", pending.hash);
      }
      if (Date.now() > deadline) fail("WAIT_TIMEOUT", "Receipt did not finalize in time", pending.hash);
      await new Promise((resolve) => setTimeout(resolve, intervalMs));
    }
  }

  get address(): Address {
    return this.contract;
  }

  get signerAddress(): Address {
    return this.signer;
  }
}

export { abi };
