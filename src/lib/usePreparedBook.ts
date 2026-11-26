/**
 * Shared live state and the seal action for the prepared book.
 *
 * Both the overview section and the live catalogue use this hook, so the two
 * always agree on the identifier, on whether the connected wallet may sign, and
 * on what sealing does.
 */
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useWallet } from "./wallet.js";
import { DEMO, demoBookId, isDemoMember } from "./demo.js";
import type { Book } from "../../sdk/types.js";

export interface PreparedBookState {
  id: string;
  /** `undefined` while the first read is in flight, `null` when nothing is sealed. */
  book: Book | null | undefined;
  busy: boolean;
  error: string;
  maySign: boolean;
  sourceReady: boolean;
  refresh: () => Promise<void>;
  sealLive: () => Promise<void>;
}

export function usePreparedBook(): PreparedBookState {
  const wallet = useWallet();
  const navigate = useNavigate();
  const id = demoBookId();
  const [book, setBook] = useState<Book | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    try {
      setBook(await wallet.readBook(id));
      setError("");
    } catch (e) {
      setBook(null);
      setError(String((e as Error).message ?? e));
    }
  }, [id, wallet.readBook]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const sealLive = async () => {
    setBusy(true);
    setError("");
    try {
      await wallet.send({ method: "seal", tag: DEMO.tag, specification: DEMO.specification });
      await refresh();
      navigate(`/live/${DEMO.owner.toLowerCase()}/${DEMO.tag}`);
    } catch (e) {
      setError(String((e as Error).message ?? e));
    } finally {
      setBusy(false);
    }
  };

  return {
    id,
    book,
    busy,
    error,
    maySign: isDemoMember(wallet.signer),
    sourceReady: wallet.sourceReady,
    refresh,
    sealLive,
  };
}
