/**
 * Compact card for the prepared book. It is the entry point from the live
 * catalogue: it shows the identifier's current chain state and offers exactly
 * the live action that state allows.
 */
import { useWallet } from "../../lib/wallet.js";
import { usePreparedBook } from "../../lib/usePreparedBook.js";
import { DEMO, demoBookLabel, demoMembers } from "../../lib/demo.js";
import { SectionLink } from "../SectionLink.js";
import { stateChipClass, stateNote } from "../../lib/protocol.js";
import { shortAddress } from "../../lib/release.js";

export function PreparedCard() {
  const wallet = useWallet();
  const prepared = usePreparedBook();
  const members = demoMembers();
  const sealed = !!prepared.book;

  const stateLabel = prepared.book ? prepared.book.state : "PREPARED";

  return (
    <section className="preparedcard" aria-label="Prepared book">
      <div className="preparedcard-head">
        <div>
          <span className="eyebrow accent-dark">Prepared book · {members.length} default wallets</span>
          <h3>{DEMO.specification.title}</h3>
          <p className="mono preparedcard-id">{demoBookLabel()}</p>
        </div>
        <div style={{ display: "grid", gap: 8, justifyItems: "end" }}>
          <span className={prepared.book ? stateChipClass(prepared.book.state) : "t-chip t-chip--flat"} data-live-status={stateLabel}>
            {stateLabel}
          </span>
          <span className="t-chip t-chip--flat">{sealed ? `Live · revision ${prepared.book!.revision}` : "Not sealed yet"}</span>
        </div>
      </div>

      <div className="preparedcard-roster">
        {members.map((member) => {
          const you = !!wallet.signer && wallet.signer.toLowerCase() === member.address.toLowerCase();
          return (
            <span key={member.address} className={you ? "t-chip" : "t-chip t-chip--flat"} title={member.address}>
              {member.name} · {shortAddress(member.address)}
            </span>
          );
        })}
      </div>

      <p className="prepared-note">
        {sealed
          ? stateNote(prepared.book!.state)
          : "Nothing has been priced yet. Sealing fixes the quotation and roster on chain and is a live transaction."}
      </p>

      {prepared.error ? (
        <p role="alert" className="form-error">
          {prepared.error}
        </p>
      ) : null}

      <div className="preparedcard-actions">
        {sealed ? (
          <>
            <a className="btn btn--accent" href={`#/live/${DEMO.owner.toLowerCase()}/${DEMO.tag}`}>
              Open the live book
            </a>
            <a className="btn btn--small" href="#/live">
              Live catalogue
            </a>
          </>
        ) : prepared.maySign && prepared.sourceReady ? (
          <>
            <button className="btn btn--accent" disabled={prepared.busy} onClick={() => void prepared.sealLive()}>
              {prepared.busy ? "Signing…" : "Seal this book live"}
            </button>
            <a className="btn btn--small" href="#/live">
              Live catalogue
            </a>
          </>
        ) : (
          <>
            <a className="btn btn--accent" href="#/live/new">
              Open the prepared form
            </a>
            <SectionLink id="prepared" className="btn btn--small">
              See the full preview
            </SectionLink>
          </>
        )}
        {!prepared.maySign && !sealed ? (
          <span className="t-chip t-chip--flat">Connect a roster wallet to seal</span>
        ) : null}
        {!prepared.sourceReady ? <span className="t-chip t-chip--warn">Verify the source first</span> : null}
      </div>
    </section>
  );
}
