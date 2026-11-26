/**
 * Prepared book on the overview: the roster and split a visitor sees before
 * anything is signed, with its live state read from the chain and every action
 * routed to a real transaction.
 */
import { useEffect, useState } from "react";
import { useWallet } from "../lib/wallet.js";
import { DEMO, demoBookLabel, demoMembers } from "../lib/demo.js";
import { usePreparedBook } from "../lib/usePreparedBook.js";
import { avatarFor, money, stateChipClass, stateNote, useCountUp } from "../lib/protocol.js";
import { shortAddress } from "../lib/release.js";

function PreviewRow({
  mask,
  label,
  cost,
  charge,
  grand,
  grown,
  people,
}: {
  mask: number;
  label: string;
  cost: number;
  charge: number;
  grand: number;
  grown: boolean;
  people: number;
}) {
  const shown = useCountUp(charge, grown);
  const pct = grand ? Math.min(100, (charge / grand) * 100) : 0;
  return (
    <div className="lrow">
      <span className="lrow-bar" style={{ width: grown ? `${pct}%` : "0%" }} />
      <span className="lmask num">{String(mask).padStart(2, "0")}</span>
      <span className="lcoal">
        {people} {people === 1 ? "wallet" : "wallets"}
        <span style={{ fontWeight: 500, color: "var(--t-muted)", fontSize: 12.5 }}>· {label}</span>
      </span>
      <span className="lcell">
        <span className="lkey">Alone</span>
        <span className="lval lval--muted">{money(cost, DEMO.specification.currency)}</span>
      </span>
      <span className="lcell">
        <span className="lkey">Prepared</span>
        <span className="lval">{money(shown, DEMO.specification.currency)}</span>
      </span>
      <span className="lcell lverdict">
        <span className="t-chip">Within limit</span>
      </span>
    </div>
  );
}

export function PreparedBook() {
  const wallet = useWallet();
  const prepared = usePreparedBook();
  const [grown, setGrown] = useState(false);
  const book = prepared.book;
  const signer = wallet.signer;

  useEffect(() => {
    const frame = requestAnimationFrame(() => setGrown(true));
    return () => cancelAnimationFrame(frame);
  }, [prepared.book]);

  const members = demoMembers();
  const preview = DEMO.preview;
  const grand = preview.costs ? preview.costs[preview.costs.length - 1] : 0;
  const sealed = !!book;
  const stateLabel = book ? book.state : "PREPARED";

  return (
    <section className="prepared reveal" id="prepared">
      <div className="prepared-head">
        <div>
          <span className="eyebrow accent-dark">Prepared book · ready to sign</span>
          <h2 className="display" style={{ fontSize: "clamp(28px, 3.4vw, 44px)", marginTop: 14 }}>
            {DEMO.specification.title}
          </h2>
          <p className="ws-meta mono">{demoBookLabel()}</p>
        </div>
        <div style={{ display: "grid", gap: 10, justifyItems: "end" }}>
          <span className={book ? stateChipClass(book.state) : "t-chip t-chip--flat"} data-live-status={stateLabel}>
            {stateLabel}
          </span>
          <span className="t-chip t-chip--flat">
            {book ? `Live read · revision ${book.revision}` : "Not yet sealed on this deployment"}
          </span>
        </div>
      </div>

      <p className="ws-meta">{book ? stateNote(book.state) : stateNote("SEALED").replace("Nothing priced yet.", "The roster and quotation below are prepared; nothing has been priced yet.")}</p>

      <div className="prepared-grid">
        <div className="prepared-left">
          <div className="rosterhead">
            <span className="eyebrow accent-dark">Default roster · three wallets</span>
          </div>
          <div className="prepared-roster">
            {members.map((member, index) => (
              <div className="prepared-member" key={member.address}>
                <img src={avatarFor(index)} alt="" />
                <div style={{ minWidth: 0 }}>
                  <div className="roster-name">{member.name}</div>
                  <div className="roster-role mono" title={member.address}>
                    {shortAddress(member.address)}
                  </div>
                </div>
                <span className={prepared.maySign && signer?.toLowerCase() === member.address.toLowerCase() ? "t-chip" : "t-chip t-chip--flat"}>
                  {signer && signer.toLowerCase() === member.address.toLowerCase() ? "You" : index === 0 ? "Owner" : "Member"}
                </span>
              </div>
            ))}
          </div>

          <div className="prepared-quote">
            <span className="eyebrow">Sealed quotation</span>
            <blockquote>{DEMO.specification.quotation}</blockquote>
          </div>

          {prepared.error ? (
            <p role="alert" className="form-error">
              {prepared.error}
            </p>
          ) : null}

          <div className="livetoolrow">
            {sealed ? (
              <a className="btn btn--accent" href={`#/live/${DEMO.owner.toLowerCase()}/${DEMO.tag}`}>
                Open the live book
              </a>
            ) : prepared.maySign && prepared.sourceReady ? (
              <button className="btn btn--accent" disabled={prepared.busy} onClick={() => void prepared.sealLive()}>
                {prepared.busy ? "Signing…" : "Seal this book live"}
              </button>
            ) : (
              <a className="btn btn--accent" href="#/live/new?prepared=1">
                Open the prepared form
              </a>
            )}
            <a className="btn btn--small" href="#/live">
              Live catalogue
            </a>
            {DEMO.preview.status ? <span className="t-chip t-chip--flat">Preview · {DEMO.preview.method}</span> : null}
          </div>

          <p className="prepared-note">
            {sealed
              ? "The book exists on chain. Actions on the live page sign real transactions with capped testnet fees."
              : prepared.maySign && prepared.sourceReady
                ? "This roster's own wallet is connected, so the book can be sealed now. Sealing is a live transaction."
                : "Connect one of the three roster wallets to seal this book, or open the form to run the same quotation under your own roster."}
          </p>
        </div>

        <div className="prepared-right">
          <div className="rosterhead">
            <span className="eyebrow accent-dark">Prepared split · {preview.status}</span>
            <span className="t-chip t-chip--flat num">
              {grand ? money(grand, DEMO.specification.currency) : "—"} total
            </span>
          </div>

          <div className="ledger-wrap">
            <div className="lrow lrow--head" aria-hidden="true">
              <span className="lhead">Ref</span>
              <span className="lhead">Coalition</span>
              <span className="lhead">Alone</span>
              <span className="lhead">Prepared</span>
              <span className="lhead">Verdict</span>
            </div>
            {DEMO.accepted.rows
              .slice()
              .sort((a, b) => a.mask - b.mask)
              .map((row) => {
                const people = members.filter((_, i) => (row.mask >> i) & 1);
                const charge =
                  preview.charges && people.length
                    ? people.reduce((sum, p) => sum + (preview.charges![members.indexOf(p)] ?? 0), 0)
                    : 0;
                return (
                  <PreviewRow
                    key={row.mask}
                    mask={row.mask}
                    label={people.map((p) => p.name).join(" + ")}
                    cost={row.cost ?? 0}
                    charge={charge}
                    grand={grand}
                    grown={grown}
                    people={people.length}
                  />
                );
              })}
          </div>

          <p className="prepared-note" data-example-only="true">
            {preview.note} The authoritative split appears on the live book once a roster wallet runs the assessment.
          </p>
        </div>
      </div>
    </section>
  );
}
