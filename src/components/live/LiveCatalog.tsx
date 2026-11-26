/** Live catalogue: opens a book by invitation or lists every book an owner created. */
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import type { Address, Book } from "../../../sdk/types.js";
import { useWallet } from "../../lib/wallet.js";
import { parseInvitation } from "../../lib/liveJournal.js";
import { shortAddress } from "../../lib/release.js";
import { stateChipClass } from "../../lib/protocol.js";
import { PreparedCard } from "./PreparedCard.js";

export function LiveCatalog() {
  const wallet = useWallet();
  const navigate = useNavigate();
  const [owner, setOwner] = useState("");
  const [invitation, setInvitation] = useState("");
  const [items, setItems] = useState<Book[] | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const open = (value: string) => {
    const parsed = parseInvitation(value);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    navigate(`/live/${parsed.owner}/${parsed.tag}`);
  };

  const lookup = async () => {
    setItems(null);
    setError("");
    setLoading(true);
    try {
      if (!wallet.sourceReady) throw new Error("Verify the release source before a live read.");
      if (!/^0x[0-9a-fA-F]{40}$/.test(owner.trim())) throw new Error("ADDRESS: enter a valid organiser wallet address.");
      const books = await wallet.readBooks(owner.trim().toLowerCase() as Address);
      setItems(books);
    } catch (e) {
      setError(String((e as Error).message ?? e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="livepage">
      <header className="livepage-head">
        <span className="eyebrow accent-dark">Live catalogue</span>
        <h2 className="display" style={{ fontSize: "clamp(28px, 3.4vw, 44px)", marginTop: 14 }}>
          Open a book in <span className="accent-dark">latest-final</span> state
        </h2>
        <p className="livepage-sub">
          The prepared book is listed first, so you can seal it straight away. Everything below reads the configured
          contract after the release source is verified; a failed read shows an error and never falls back to a stored
          example.
        </p>
      </header>

      <div className="preparedwrap">
        <div className="rosterhead" style={{ marginBottom: 12 }}>
          <span className="eyebrow accent-dark">Prepared books · ready to seal</span>
          <span className="t-chip t-chip--flat">1 available</span>
        </div>
        <PreparedCard />
      </div>

      <div className="livegrid">
        <form
          className="livecard"
          onSubmit={(event) => {
            event.preventDefault();
            open(invitation);
          }}
        >
          <h3>Open by identifier</h3>
          <p>Paste the owner-qualified identifier or a link to the book.</p>
          <label className="field">
            <span>Owner-qualified identifier</span>
            <input
              className="input mono"
              value={invitation}
              placeholder="0x…:shared-print-run"
              onChange={(e) => setInvitation(e.target.value)}
            />
          </label>
          <button className="btn btn--accent" disabled={!wallet.sourceReady}>
            Open book
          </button>
        </form>

        <form
          className="livecard"
          onSubmit={(event) => {
            event.preventDefault();
            void lookup();
          }}
        >
          <h3>List by organiser</h3>
          <p>Every book the address created, up to the contract's per-owner limit.</p>
          <label className="field">
            <span>Organiser wallet address</span>
            <input className="input mono" value={owner} placeholder="0x…" onChange={(e) => setOwner(e.target.value)} />
          </label>
          <div className="livecard-actions">
            <button type="button" className="btn btn--small" disabled={!wallet.signer} onClick={() => setOwner(wallet.signer ?? "")}>
              Use connected wallet
            </button>
            <button className="btn btn--accent" disabled={loading || !wallet.sourceReady}>
              {loading ? "Reading…" : "Query catalogue"}
            </button>
          </div>
        </form>
      </div>

      {error ? (
        <p role="alert" className="form-error">
          {error}
        </p>
      ) : null}

      {items ? (
        items.length === 0 ? (
          <div className="empty">
            <span className="t-chip t-chip--flat">Empty catalogue</span>
            <h3>No books for that address</h3>
            <p>The contract returned no identifier for this owner. Seal a book first, or check the address.</p>
          </div>
        ) : (
          <div className="livebooks">
            {items.map((book) => (
              <button key={book.id} className="livebook" onClick={() => open(book.id)}>
                <span className={stateChipClass(book.state)}>{book.state}</span>
                <h4>{book.input.title}</h4>
                <p>
                  {book.input.members.length} members · {book.approvals.length}/{book.input.members.length} approvals ·
                  revision {book.revision}
                </p>
                <span className="livebook-id mono">{shortAddress(book.owner)}:{book.id.split(":")[1]}</span>
              </button>
            ))}
          </div>
        )
      ) : null}
    </div>
  );
}
