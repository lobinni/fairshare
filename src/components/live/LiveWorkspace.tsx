/** Live workspace: reads one book in latest-final state and signs its actions. */
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import type { WriteIntent } from "../../../sdk/types.js";
import { useWallet } from "../../lib/wallet.js";
import { EXPLORER, avatarFor, maskLabel, money, stateChipClass, stateNote, type UiBook } from "../../lib/protocol.js";
import { shortAddress } from "../../lib/release.js";

function ActionButton({
  label,
  confirm,
  disabled,
  onAct,
}: {
  label: string;
  confirm?: string;
  disabled: boolean;
  onAct: () => void;
}) {
  return (
    <button
      className="btn btn--accent"
      disabled={disabled}
      onClick={() => {
        if (!confirm || window.confirm(confirm)) onAct();
      }}
    >
      {label}
    </button>
  );
}

export function LiveWorkspace() {
  const wallet = useWallet();
  const params = useParams();
  const id = `${(params.owner ?? "").toLowerCase()}:${params.tag ?? ""}`;
  const [book, setBook] = useState<UiBook | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!wallet.sourceReady) return;
    setLoading(true);
    setError("");
    try {
      const result = await wallet.readBook(id);
      if (!result) throw new Error("Book not found in latest-final state.");
      setBook(result);
    } catch (e) {
      setBook(null);
      setError(String((e as Error).message ?? e));
    } finally {
      setLoading(false);
    }
  }, [id, wallet.readBook, wallet.sourceReady]);

  useEffect(() => {
    setBook(null);
    void refresh();
  }, [refresh]);

  const act = async (intent: WriteIntent) => {
    setError("");
    try {
      await wallet.send(intent);
      await refresh();
    } catch (e) {
      setError(String((e as Error).message ?? e));
    }
  };

  const member = book?.input.members.some((m) => m.address.toLowerCase() === wallet.signer?.toLowerCase()) ?? false;
  void wallet.readBooks;
  const alreadyApproved = book?.approvals.some((a) => a.toLowerCase() === wallet.signer?.toLowerCase()) ?? false;
  const charges = book?.proof ? (book.proof.selected_charges ?? book.proof.charges) ?? null : null;
  const digest = book?.allocation_hash;
  const operations = wallet.entries.filter((e) => e.contract === wallet.entries[0]?.contract && e.intent.method !== "seal" && (e.intent as { bookId?: string }).bookId === id);

  return (
    <div className="livepage">
      <header className="livepage-head">
        <Link className="crumb" to="/live">
          ← Live catalogue
        </Link>
        <div className="ws-title-row" style={{ marginTop: 14 }}>
          <div>
            <span className="eyebrow accent-dark">Latest-final read</span>
            <h2 className="ws-title">{book?.input.title ?? "Live book"}</h2>
            <p className="ws-meta mono">{id}</p>
          </div>
          <div style={{ display: "grid", gap: 10, justifyItems: "end" }}>
            <span className={book ? stateChipClass(book.state) : "t-chip t-chip--flat"}>{book?.state ?? "Reading"}</span>
            <span className="t-chip t-chip--flat">
              Revision {book?.revision ?? "—"} · {book?.input.currency ?? ""}
            </span>
          </div>
        </div>
        <p className="ws-meta">{book ? stateNote(book.state) : "Connect a wallet to interact; reads work without one."}</p>
      </header>

      <div className="livetoolrow">
        <button className="btn btn--small" disabled={loading || !wallet.sourceReady} onClick={() => void refresh()}>
          Refresh final state
        </button>
        {member ? (
          <span className="t-chip">You are a roster member</span>
        ) : (
          <span className="t-chip t-chip--flat">
            {wallet.signer ? "Connected wallet is not on the roster" : "Connect a roster wallet to sign"}
          </span>
        )}
        {EXPLORER ? (
          <a className="btn btn--small" href={EXPLORER} target="_blank" rel="noreferrer">
            Contract on explorer
          </a>
        ) : null}
      </div>

      {loading ? <p role="status">Reading latest-final state…</p> : null}
      {error ? (
        <p role="alert" className="form-error">
          {error}
        </p>
      ) : null}

      {book ? (
        <>
          <div className="roster">
            {book.input.members.map((m, index) => (
              <div className="roster-item" key={m.address}>
                <img src={avatarFor(index)} alt="" />
                <div style={{ minWidth: 0 }}>
                  <div className="roster-name">{m.name}</div>
                  <div className="roster-role mono" title={m.address}>
                    {shortAddress(m.address)}
                  </div>
                </div>
                <div className="roster-charge">
                  <b>{charges ? money(charges[index] ?? 0, book.input.currency) : "—"}</b>
                  <span>{book.approvals.some((a) => a.toLowerCase() === m.address.toLowerCase()) ? "approved" : "share"}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="ledger-wrap">
            <div className="lrow lrow--head" aria-hidden="true">
              <span className="lhead">Ref</span>
              <span className="lhead">Coalition</span>
              <span className="lhead">Standalone</span>
              <span className="lhead">Signed charge</span>
              <span className="lhead">Verdict</span>
            </div>
            {book.accepted?.rows?.map((row) => {
              const people = book.input.members.filter((_, i) => (row.mask >> i) & 1);
              const charge = charges
                ? people.reduce((sum, p) => sum + (charges[book.input.members.indexOf(p)] ?? 0), 0)
                : null;
              const blocking = (book.proof?.blockers ?? []).some((b: { mask: number }) => b.mask === row.mask);
              return (
                <div className="lrow" key={row.mask}>
                  <span className="lmask num">{String(row.mask).padStart(2, "0")}</span>
                  <span className="lcoal">{maskLabel(book.input.members, row.mask)}</span>
                  <span className="lcell">
                    <span className="lkey">Standalone</span>
                    <span className="lval">{row.cost != null ? money(row.cost, book.input.currency) : "—"}</span>
                  </span>
                  <span className="lcell">
                    <span className="lkey">Signed charge</span>
                    <span className="lval">{charge != null ? money(charge, book.input.currency) : "—"}</span>
                  </span>
                  <span className="lcell lverdict">
                    {row.status !== "KNOWN" ? (
                      <span className="t-chip t-chip--warn">Unresolved</span>
                    ) : blocking ? (
                      <span className="t-chip t-chip--danger">Over limit</span>
                    ) : (
                      <span className="t-chip">Within limit</span>
                    )}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="livetoolrow">
            {book.state === "SEALED" ? (
              <ActionButton
                label="Assess with consensus"
                disabled={!member || wallet.busy}
                onAct={() => void act({ method: "assess", bookId: id, revision: book.revision })}
              />
            ) : null}
            {book.state === "READY" && charges?.length && digest ? (
              <ActionButton
                label="Approve exact allocation"
                disabled={!member || wallet.busy || alreadyApproved}
                confirm={`Approve ${book.input.members
                  .map((m, i) => `${m.name} ${money(charges[i] ?? 0, book.input.currency)}`)
                  .join(", ")}?`}
                onAct={() => void act({ method: "approve", bookId: id, revision: book.revision, allocationHash: digest })}
              />
            ) : null}
            {!["COMMITTED", "CANCELLED"].includes(book.state) ? (
              <ActionButton
                label="Cancel book"
                disabled={!member || wallet.busy}
                confirm="Cancel this book permanently for every member?"
                onAct={() => void act({ method: "cancel", bookId: id, revision: book.revision })}
              />
            ) : null}
            {alreadyApproved && book.state === "READY" ? <span className="t-chip">Already approved by this wallet</span> : null}
          </div>

          <details className="livequote">
            <summary>Sealed quotation and allocation digest</summary>
            <blockquote>{book.input.quotation}</blockquote>
            <p className="mono">{digest ?? "Awaiting assessment"}</p>
          </details>

          {operations.length ? (
            <div className="journal">
              <div className="journal-head">
                <span className="eyebrow">Operations recorded for this book</span>
              </div>
              <ul className="journal-list">
                {operations.map((entry) => (
                  <li key={entry.id} className="journal-item">
                    <span className="t-chip t-chip--flat">{entry.phase}</span>
                    <span className="journal-method">{entry.intent.method}</span>
                    {entry.pending ? (
                      <a className="journal-hash" href={`#/live/transactions/${entry.pending.hash}`}>
                        {shortAddress(entry.pending.hash)}
                      </a>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <p className="ws-meta">
            Standalone prices come from the accepted rows; the signed charge is the contract's selected split. 
          </p>
        </>
      ) : null}
    </div>
  );
}
