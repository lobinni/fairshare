/**
 * Live wallet provider. Owns connection, source verification, the write path and
 * the operation journal. Nothing here substitutes stored data for chain state.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createAccount, createClient } from "genlayer-js";
import { studionet } from "genlayer-js/chains";
import { connectWallet, readClient, verifySource, FairShareApi, type Client, type Provider } from "../../sdk/client.js";
import { CHAIN_ID, NETWORK_NAME, RPC, isDeployedRelease, releaseAddress, RELEASE } from "./release.js";
import { hasOutstanding, loadEntries, saveEntry, intentBook, type LiveEntry } from "./liveJournal.js";
import type { Address, Book, VerifiedWrite, WriteIntent } from "../../sdk/types.js";

const reader = readClient(RPC);

interface WalletState {
  signer: Address | null;
  isSession: boolean;
  client: Client;
  sourceReady: boolean;
  checking: boolean;
  busy: boolean;
  error: string;
  entries: LiveEntry[];
  connect: () => Promise<void>;
  createSession: () => Promise<void>;
  disconnect: () => void;
  checkSource: () => Promise<void>;
  send: (intent: WriteIntent, bookIdFor?: string) => Promise<VerifiedWrite>;
  recheck: (entryId: string) => Promise<VerifiedWrite>;
  forget: (entryId: string) => void;
  readBook: (id: string) => Promise<Book | null>;
  readBooks: (owner: Address) => Promise<Book[]>;
  explorer: string | null;
}

const Context = createContext<WalletState | null>(null);

export function useWallet(): WalletState {
  const value = useContext(Context);
  if (!value) throw new Error("useWallet must be used inside WalletProvider");
  return value;
}

function ethereumProvider(): Provider | null {
  const candidate = (window as unknown as { ethereum?: Provider }).ethereum;
  return candidate ?? null;
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const [wallet, setWallet] = useState<{ signer: Address; client: Client; isSession: boolean } | null>(null);
  const [sourceReady, setSourceReady] = useState(false);
  const [checking, setChecking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [entries, setEntries] = useState<LiveEntry[]>(() => loadEntries());
  const lock = useRef(false);

  const refresh = useCallback(() => setEntries(loadEntries()), []);

  const checkSource = useCallback(async () => {
    setChecking(true);
    setSourceReady(false);
    try {
      if (!isDeployedRelease()) throw new Error("NOT_DEPLOYED: no verified deployment configured");
      const address = releaseAddress();
      if (!address || !RELEASE.sourceSha256) throw new Error("NOT_DEPLOYED: the release record is incomplete");
      await verifySource(reader, address, RELEASE.sourceSha256);
      setSourceReady(true);
      setError("");
    } catch (e) {
      setError(String((e as Error).message ?? e));
      throw e;
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    void checkSource().catch(() => undefined);
  }, [checkSource]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === "fairshare.live.operations.v1") refresh();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [refresh]);

  useEffect(() => {
    const provider = (window as unknown as { ethereum?: { on?: (n: string, f: () => void) => void; removeListener?: (n: string, f: () => void) => void } }).ethereum;
    const invalidate = () => {
      setWallet(null);
      setError("The wallet changed or disconnected. Reconnect before signing; recorded hashes are retained.");
    };
    for (const name of ["chainChanged", "accountsChanged", "disconnect"]) provider?.on?.(name, invalidate);
    return () => {
      for (const name of ["chainChanged", "accountsChanged", "disconnect"]) provider?.removeListener?.(name, invalidate);
    };
  }, []);

  const store = useCallback(
    (entry: LiveEntry) => {
      saveEntry(entry);
      refresh();
    },
    [refresh],
  );

  const poll = useCallback(
    async (entry: LiveEntry) => {
      if (!entry.pending) throw new Error("No hash recorded for this operation. Reconcile the wallet history before retrying.");
      const pending = entry.pending;
      let current: LiveEntry = { ...entry, phase: "RECHECKING", error: undefined };
      store(current);
      const address = releaseAddress();
      if (!address) throw new Error("NOT_DEPLOYED: no address configured");
      const api = new FairShareApi(reader, address, RELEASE.sourceSha256, pending.intent.method === "seal" ? entry.signer as Address : entry.signer as Address);
      const verified = await api.resume(pending, (phase) => {
        current = { ...current, phase: "WAITING", error: undefined };
        store({ ...current, error: phase === "WAITING" ? undefined : current.error });
      });
      store({ ...current, verified, phase: "VERIFIED", error: undefined });
      return verified;
    },
    [store],
  );

  const recheck = useCallback(
    async (entryId: string) => {
      const found = loadEntries(true).find((e) => e.id === entryId);
      if (!found) throw new Error("That operation is no longer in the journal.");
      if (lock.current) throw new Error("One operation at a time.");
      lock.current = true;
      setBusy(true);
      try {
        await checkSource();
        return await poll(found);
      } catch (e) {
        const code = String((e as { code?: string }).code ?? "");
        store({
          ...found,
          phase: ["TX_FAILED", "CONSENSUS_FAILED"].includes(code) ? "FAILED" : "UNVERIFIED",
          error: String((e as Error).message ?? e),
        });
        throw e;
      } finally {
        lock.current = false;
        setBusy(false);
      }
    },
    [checkSource, poll, store],
  );

  const send = useCallback(
    async (intent: WriteIntent) => {
      const address = releaseAddress();
      if (lock.current || !wallet || !sourceReady || !address) {
        throw new Error("Connect a wallet and verify the release source before submitting.");
      }
      const bookId = intentBook(intent, wallet.signer);
      if (hasOutstanding(loadEntries(true), bookId, address)) {
        throw new Error("An unresolved operation already targets this book. Resume its original hash; do not submit again.");
      }
      lock.current = true;
      setBusy(true);
      setError("");
      let entry: LiveEntry = {
        id: crypto.randomUUID(),
        contract: address,
        signer: wallet.signer,
        intent: structuredClone(intent),
        phase: "SUBMITTING",
        createdAt: new Date().toISOString(),
      };
      try {
        store(entry);
        const api = new FairShareApi(wallet.client, address, RELEASE.sourceSha256, wallet.signer);
        entry = { ...entry, pending: await api.submit(intent), phase: "SUBMITTED" };
        store(entry);
        return await poll(entry);
      } catch (e) {
        const code = (e as { code?: number | string }).code;
        const message = String((e as Error).message ?? e);
        if (!entry.pending) {
          const rejected =
            code === 4001 || ["REJECTED", "WRONG_NETWORK", "SIGNER_CHANGED", "SOURCE_MISMATCH", "NOT_DEPLOYED"].includes(String(code));
          entry = { ...entry, phase: rejected ? "REJECTED" : "SUBMISSION_UNKNOWN", error: message };
          store(entry);
        }
        setError(message);
        throw e;
      } finally {
        lock.current = false;
        setBusy(false);
      }
    },
    [checkSource, poll, sourceReady, store, wallet],
  );

  const connect = useCallback(async () => {
    const provider = ethereumProvider();
    if (!provider) throw new Error("Install an EIP-1193 wallet to sign with your own account.");
    const connected = await connectWallet(provider, { chainId: CHAIN_ID, rpc: RPC, name: NETWORK_NAME });
    await checkSource();
    setWallet({ signer: connected.signer, client: connected.client, isSession: false });
    setError("");
  }, [checkSource]);

  const createSession = useCallback(async () => {
    await checkSource();
    const account = createAccount();
    setWallet({
      signer: account.address.toLowerCase() as Address,
      client: createClient({ chain: studionet, endpoint: RPC, account }),
      isSession: true,
    });
    setError("");
  }, [checkSource]);

  const readBook = useCallback(async (id: string) => {
    const address = releaseAddress();
    if (!address) return null;
    const { readBook: fetchBook } = await import("../../sdk/client.js");
    return fetchBook(reader, address, id);
  }, []);

  const readBooks = useCallback(async (owner: Address) => {
    const address = releaseAddress();
    if (!address) return [];
    const { listBooks, readBook: fetchBook } = await import("../../sdk/client.js");
    const ids = await listBooks(reader, address, owner);
    const books = await Promise.all(ids.map((id) => fetchBook(reader, address, id)));
    return books.filter((b): b is Book => b !== null);
  }, []);

  const value = useMemo<WalletState>(
    () => ({
      signer: wallet?.signer ?? null,
      isSession: wallet?.isSession ?? false,
      client: reader,
      sourceReady,
      checking,
      busy,
      error,
      entries,
      connect,
      createSession,
      disconnect: () => {
        setWallet(null);
        setError("");
      },
      checkSource,
      send,
      recheck,
      forget: (id: string) => {
        import("./liveJournal.js").then(({ forgetEntry }) => {
          forgetEntry(id);
          refresh();
        });
      },
      readBook,
      readBooks,
      explorer: RELEASE.explorer ?? null,
    }),
    [busy, checking, connect, createSession, checkSource, entries, error, readBook, readBooks, recheck, refresh, send, sourceReady],
  );

  return <Context.Provider value={value}>{children}</Context.Provider>;
}
