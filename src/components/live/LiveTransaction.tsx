/** Transaction view: the recorded phase and what the receipt proved, nothing more. */
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useWallet } from "../../lib/wallet.js";
import { shortAddress } from "../../lib/release.js";
import type { Book } from "../../../sdk/types.js";

export function LiveTransaction() {
  const wallet = useWallet();
  const { hash } = useParams();
  const entry = wallet.entries.find((e) => e.pending?.hash === hash);
  const [book, setBook] = useState<Book | null>(null);

  useEffect(() => {
    const intent = entry?.intent;
    const id = intent
      ? intent.method === "seal"
        ? `${entry.signer.toLowerCase()}:${intent.tag}`
        : intent.bookId
      : null;
    if (!id) return;
    void wallet
      .readBook(id)
      .then(setBook)
      .catch(() => setBook(null));
  }, [entry, wallet.readBook]);

  if (!entry) {
    return (
      <div className="livepage">
        <div className="empty">
          <span className="t-chip t-chip--flat">Unknown operation</span>
          <h3>Nothing recorded for that hash</h3>
          <p>
            This browser's journal has no entry for it. The transaction may still exist on chain — check the explorer
            rather than resubmitting.
          </p>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <Link className="btn btn--small" to="/live">
              Back to the live catalogue
            </Link>
            {wallet.explorer ? (
              <a className="btn btn--small" href={wallet.explorer} target="_blank" rel="noreferrer">
                Contract on explorer
              </a>
            ) : null}
          </div>
        </div>
      </div>
    );
  }

  const intent = entry.intent;
  const bookId =
    intent.method === "seal" ? `${entry.signer.toLowerCase()}:${intent.tag}` : intent.bookId;

  return (
    <div className="livepage">
      <header className="livepage-head">
        <Link className="crumb" to="/live">
          ← Live catalogue
        </Link>
        <div className="ws-title-row" style={{ marginTop: 14 }}>
          <div>
            <span className="eyebrow accent-dark">Operation record</span>
            <h2 className="ws-title" style={{ textTransform: "capitalize" }}>
              {entry.intent.method}
            </h2>
            <p className="ws-meta mono">{hash}</p>
          </div>
          <span className="t-chip t-chip--flat">{entry.phase}</span>
        </div>
      </header>

      <div className="txgrid">
        <div className="livecard">
          <h3>What was signed</h3>
          <div className="txmeta">
            <div>
              <span>Signer</span>
              <b className="mono">{shortAddress(entry.signer)}</b>
            </div>
            <div>
              <span>Book</span>
              <b className="mono">{shortAddress(bookId)}</b>
            </div>
            <div>
              <span>Recorded at</span>
              <b>{entry.createdAt ? new Date(entry.createdAt).toLocaleString() : "—"}</b>
            </div>
            {entry.verified ? (
              <>
                <div>
                  <span>State after</span>
                  <b>{entry.verified.state}</b>
                </div>
                <div>
                  <span>Revision</span>
                  <b>{entry.verified.revision}</b>
                </div>
              </>
            ) : null}
          </div>
          {bookId ? (
            <Link className="btn btn--small" to={`/live/${bookId.replace(":", "/")}`}>
              Open the book
            </Link>
          ) : null}
        </div>

        <div className="livecard">
          <h3>What the receipt proved</h3>
          {entry.verified ? (
            <ul className="txchecks">
              <li>Receipt reached finalized status.</li>
              <li>The receipt hash matched the broadcast hash.</li>
              <li>The decoded method matched the intent.</li>
              <li>State was read back in latest-final form.</li>
            </ul>
          ) : entry.pending ? (
            <ul className="txchecks">
              <li>Broadcast recorded; the hash is retained.</li>
              <li>Execution success is not yet proven.</li>
              <li>Recheck resumes this hash. It never sends again.</li>
            </ul>
          ) : (
            <ul className="txchecks">
              <li>No hash was returned.</li>
              <li>Do not resubmit: the broadcast outcome is unknown.</li>
              <li>Reconcile the wallet history before signing again.</li>
            </ul>
          )}
          {entry.error ? <p className="form-error">{entry.error}</p> : null}
          {["SUBMITTED", "UNVERIFIED", "SUBMISSION_UNKNOWN", "WAITING"].includes(entry.phase) && entry.pending ? (
            <button className="btn btn--small" disabled={wallet.busy} onClick={() => void wallet.recheck(entry.id).catch(() => undefined)}>
              Recheck this hash
            </button>
          ) : null}
        </div>
      </div>

      {book ? (
        <div className="livecard">
          <h3>Current final state</h3>
          <p>
            {book.input.title} · {book.state} · revision {book.revision} · {book.approvals.length}/
            {book.input.members.length} approvals
          </p>
        </div>
      ) : null}
    </div>
  );
}
