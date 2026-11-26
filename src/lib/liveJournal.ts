/** Operation journal. Every broadcast hash is persisted before it is polled. */
import type { PendingWrite, VerifiedWrite, WriteIntent } from "../../sdk/types.js";

export type EntryPhase = "SUBMITTING" | "SUBMITTED" | "WAITING" | "RECHECKING" | "VERIFIED" | "REJECTED" | "FAILED" | "UNVERIFIED" | "SUBMISSION_UNKNOWN";

export interface LiveEntry {
  id: string;
  contract: string;
  signer: string;
  intent: WriteIntent;
  phase: EntryPhase;
  pending?: PendingWrite;
  verified?: VerifiedWrite;
  error?: string;
  createdAt: string;
}

export const LIVE_KEY = "fairshare.live.operations.v1";

const TERMINAL = new Set(["REJECTED", "FAILED", "VERIFIED"]);

export function loadEntries(strict = false): LiveEntry[] {
  const storage = typeof window === "undefined" ? null : window.localStorage;
  if (!storage) return [];
  const raw = storage.getItem(LIVE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) throw new Error("bad journal");
    return parsed as LiveEntry[];
  } catch {
    if (strict) throw new Error("Transaction journal is unreadable. Reconcile the original hashes before signing again.");
    return [];
  }
}

export function saveEntry(entry: LiveEntry): void {
  const storage = typeof window === "undefined" ? null : window.localStorage;
  if (!storage) throw new Error("No local storage available; refusing to broadcast without a persistent journal.");
  const entries = loadEntries(true);
  const at = entries.findIndex((e) => e.id === entry.id);
  if (at < 0) entries.push(entry);
  else entries[at] = entry;
  storage.setItem(LIVE_KEY, JSON.stringify(entries, (_, v) => (typeof v === "bigint" ? v.toString() : v)));
}

export function forgetEntry(id: string): void {
  const storage = typeof window === "undefined" ? null : window.localStorage;
  if (!storage) return;
  storage.setItem(
    LIVE_KEY,
    JSON.stringify(loadEntries(true).filter((e) => e.id !== id), (_, v) => (typeof v === "bigint" ? v.toString() : v)),
  );
}

/** The book an intent targets, in owner-qualified form. */
export function intentBook(intent: WriteIntent, signer: string): string {
  if (intent.method === "seal") return `${signer.toLowerCase()}:${intent.tag}`;
  return intent.bookId;
}

/** True when another unresolved operation already targets the same book. */
export function hasOutstanding(entries: LiveEntry[], bookId: string, contract: string): boolean {
  return entries.some(
    (e) =>
      e.contract.toLowerCase() === contract.toLowerCase() &&
      intentBook(e.intent, e.signer) === bookId &&
      !e.verified &&
      !TERMINAL.has(e.phase),
  );
}

/** Splits a `owner:tag` identifier, or a pasted workspace link, into its parts. */
export function parseInvitation(value: string): { ok: true; owner: string; tag: string } | { ok: false; error: string } {
  const cleaned = value.trim();
  const fromLink = cleaned.match(/(?:owner=|\/)(0x[0-9a-fA-F]{40})[/:]([a-z0-9-]{3,32})/i);
  const candidate = fromLink ? `${fromLink[1]}:${fromLink[2]}` : cleaned;
  const parts = candidate.split(":");
  if (parts.length !== 2) return { ok: false, error: "Use the owner-qualified form <wallet address>:<tag>." };
  const [owner, tag] = parts;
  if (!/^0x[0-9a-fA-F]{40}$/.test(owner)) return { ok: false, error: "ADDRESS: the owner part is not a 20-byte hex address." };
  if (!/^[a-z0-9-]{3,32}$/.test(tag)) return { ok: false, error: "TAG: use 3 to 32 lowercase letters, digits or hyphens." };
  return { ok: true, owner: owner.toLowerCase(), tag };
}
