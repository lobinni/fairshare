import { useEffect, useMemo, useState } from "react";
import {
  DEPLOYMENT,
  EXAMPLES,
  EXPLORER,
  avatarFor,
  isBlocking,
  isLive,
  maskLabel,
  maskOf,
  money,
  rowFor,
  stateChipClass,
  stateNote,
  useCountUp,
  type UiBook,
} from "../lib/protocol";

function useGrown(key: string): boolean {
  const [grown, setGrown] = useState(false);
  useEffect(() => {
    setGrown(false);
    const frame = requestAnimationFrame(() => setGrown(true));
    return () => cancelAnimationFrame(frame);
  }, [key]);
  return grown;
}

function LedgerRow({
  book,
  mask,
  grown,
  selected,
  onSelect,
}: {
  book: UiBook;
  mask: number;
  grown: boolean;
  selected: boolean;
  onSelect: (mask: number) => void;
}) {
  const members = book.input.members;
  const row = rowFor(book, mask);
  const people = maskOf(members, mask);
  const grand = book.proof?.costs ? book.proof.costs[book.proof.costs.length - 1] : 0;

  const charge = useMemo(() => {
    const charges = book.proof?.selected_charges ?? book.proof?.charges;
    if (!charges) return null;
    return people.reduce((sum, person) => sum + (charges[members.indexOf(person)] ?? 0), 0);
  }, [book, mask]);

  const shownStandalone = useCountUp(row?.cost ?? 0, grown && row?.cost != null);
  const shownCharge = useCountUp(charge ?? 0, grown && charge != null);

  const pct = charge && grand ? Math.min(100, (charge / grand) * 100) : 0;
  const unknown = row?.status !== "KNOWN";
  const blocking = isBlocking(book, mask);

  const verdict = unknown ? (
    <span className="t-chip t-chip--warn">Unresolved</span>
  ) : blocking ? (
    <span className="t-chip t-chip--danger">Over limit</span>
  ) : (
    <span className="t-chip">Within limit</span>
  );

  return (
    <div
      className={selected ? "lrow is-selected" : "lrow"}
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      onClick={() => onSelect(mask)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect(mask);
        }
      }}
    >
      <span className="lrow-bar" style={{ width: grown ? `${pct}%` : "0%" }} />
      <span className="lmask num">{String(mask).padStart(2, "0")}</span>
      <span className="lcoal">
        <span className="stack" aria-hidden="true">
          {people.map((person) => (
            <img key={person.address} src={avatarFor(members.indexOf(person))} alt="" />
          ))}
        </span>
        {maskLabel(members, mask)}
      </span>
      <span className="lcell">
        <span className="lkey">Standalone</span>
        <span className="lval">{row?.cost != null ? money(shownStandalone, book.input.currency) : "—"}</span>
      </span>
      <span className="lcell">
        <span className="lkey">Signed charge</span>
        <span className="lval">{charge != null ? money(shownCharge, book.input.currency) : "—"}</span>
      </span>
      <span className="lcell lverdict">
        <span className="lkey">Verdict</span>
        {verdict}
      </span>
    </div>
  );
}

function Inspector({ book, mask }: { book: UiBook; mask: number }) {
  const members = book.input.members;
  const row = rowFor(book, mask);
  const people = maskOf(members, mask);
  const currency = book.input.currency;

  const exact = book.proof?.numerators && book.proof.denominator
    ? people.reduce((sum, person) => sum + (book.proof!.numerators![members.indexOf(person)] ?? 0), 0) / book.proof.denominator
    : null;
  const charge = (() => {
    const charges = book.proof?.selected_charges ?? book.proof?.charges;
    if (!charges) return null;
    return people.reduce((sum, person) => sum + (charges[members.indexOf(person)] ?? 0), 0);
  })();
  const standalone = row?.cost ?? null;
  const difference = exact != null && standalone != null ? Math.round(exact) - standalone : null;

  return (
    <div className="inspector">
      <div className="inspector-head">
        <span className="eyebrow accent-dark">Subgroup inspector</span>
        <div style={{ marginTop: 8, fontWeight: 600, fontSize: 15 }}>{maskLabel(members, mask)}</div>
      </div>
      <div className="inspector-body">
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {people.map((person) => (
            <span key={person.address} className="t-chip t-chip--flat">
              {person.name}
            </span>
          ))}
        </div>

        <div style={{ marginTop: 14 }}>
          <div className="inspector-metric">
            <span>Standalone</span>
            <b>{standalone != null ? money(standalone, currency) : "Not established"}</b>
          </div>
          <div className="inspector-metric">
            <span>Exact share</span>
            <b>{exact != null ? money(Math.round(exact), currency) : "—"}</b>
          </div>
          <div className="inspector-metric">
            <span>Signed charge</span>
            <b>{charge != null ? money(charge, currency) : "—"}</b>
          </div>
          <div className="inspector-metric">
            <span>Versus alone</span>
            <b style={{ color: difference == null ? undefined : difference > 0 ? "#c45b3e" : "#087f71" }}>
              {difference == null ? "—" : difference > 0 ? `+${money(difference, currency)}` : money(difference, currency)}
            </b>
          </div>
        </div>

        <div className={isBlocking(book, mask) ? "excerpt" : "excerpt"} style={{ borderLeftColor: isBlocking(book, mask) ? "#c45b3e" : undefined }}>
          {row?.quote ? row.quote : "No price term was established for exactly this subgroup, so it cannot be split."}
          <cite>{row?.status === "KNOWN" ? "Sealed quotation excerpt" : "Unresolved coalition"}</cite>
        </div>
      </div>
    </div>
  );
}

function RosterItem({
  member,
  index,
  charge,
  currency,
  grown,
}: {
  member: UiBook["input"]["members"][number];
  index: number;
  charge: number | null;
  currency: UiBook["input"]["currency"];
  grown: boolean;
}) {
  const shown = useCountUp(charge ?? 0, grown && charge != null);
  return (
    <div className="roster-item">
      <img src={avatarFor(index)} alt="" />
      <div style={{ minWidth: 0 }}>
        <div className="roster-name">{member.name}</div>
        <div className="roster-role">{member.description}</div>
      </div>
      <div className="roster-charge">
        <b>{charge != null ? money(shown, currency) : "—"}</b>
        <span>share</span>
      </div>
    </div>
  );
}

function Roster({ book, grown }: { book: UiBook; grown: boolean }) {
  const members = book.input.members;
  const charges = book.proof?.selected_charges ?? book.proof?.charges ?? null;
  return (
    <div className="roster">
      {members.map((member, index) => (
        <RosterItem
          key={member.address}
          member={member}
          index={index}
          charge={charges ? (charges[index] ?? null) : null}
          currency={book.input.currency}
          grown={grown}
        />
      ))}
    </div>
  );
}

function LivePanel({ onShowExample }: { onShowExample: () => void }) {
  const live = isLive();
  return (
    <div data-view="live" data-live-status={live ? "Live reads enabled" : "Not deployed — awaiting deployment"}>
      {live ? (
        <div className="empty">
          <span className="t-chip">
            <i className="dot dot--live" /> Contract configured
          </span>
          <h3>Reading latest-final state</h3>
          <p>
            An address is recorded for {DEPLOYMENT.network}, chain {DEPLOYMENT.chainId}. This view resolves it from the
            deployment manifest and reads book state directly from the network; it never falls back to a stored example.
            Connecting a roster wallet enables assessment, approval and cancellation.
          </p>
          <div className="empty-facts">
            <span className="t-chip t-chip--flat">{DEPLOYMENT.protocol}</span>
            <span className="t-chip t-chip--flat">{DEPLOYMENT.sdk}</span>
            <span className="t-chip t-chip--flat">Leader final state</span>
          </div>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 6 }}>
            <a className="btn btn--small btn--accent" href="#/live">
              Connect and interact
            </a>
            <button className="btn btn--small" onClick={onShowExample}>
              View a stored example
            </button>
            {EXPLORER ? (
              <a className="btn btn--small" href={EXPLORER} target="_blank" rel="noreferrer">
                Open the block explorer
              </a>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="empty">
          <span className="t-chip t-chip--warn">
            <i className="dot" style={{ background: "#f0a74b" }} /> Not deployed
          </span>
          <h3>No contract configured yet</h3>
          <p>
            The deployment manifest is committed without an address on purpose, so this view cannot present an old
            deployment as current. Deploy the contract, record the address in the manifest, and this panel switches to
            live reads of final book state.
          </p>
          <div className="empty-facts">
            <span className="t-chip t-chip--flat">{DEPLOYMENT.network}</span>
            <span className="t-chip t-chip--flat num">Chain {DEPLOYMENT.chainId}</span>
            <span className="t-chip t-chip--flat">{DEPLOYMENT.protocol}</span>
          </div>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 6 }}>
            <a className="btn btn--small" href="#/live">
              Live catalogue
            </a>
            <button className="btn btn--small btn--accent" onClick={onShowExample}>
              View a stored example
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function Workspace() {
  const [tab, setTab] = useState<"example" | "live">("example");
  const [exampleIndex, setExampleIndex] = useState(0);
  const [mask, setMask] = useState(1);

  const book = EXAMPLES[exampleIndex];
  const grown = useGrown(`${tab}:${exampleIndex}`);
  const total = book.accepted?.rows.length ?? 0;

  useEffect(() => {
    setMask(1);
  }, [exampleIndex]);

  return (
    <section className="workspace reveal" id="workspace">
      <div className="ws-bar">
        <div className="tabs" role="tablist" aria-label="Workspace source">
          <button
            className="tab"
            role="tab"
            aria-selected={tab === "example"}
            onClick={() => setTab("example")}
          >
            Stored example
          </button>
          <button className="tab" role="tab" aria-selected={tab === "live"} onClick={() => setTab("live")}>
            Live ledger
          </button>
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <span className={tab === "example" ? stateChipClass(book.state) : "t-chip t-chip--flat"}>
            {tab === "example" ? book.state : isLive() ? "Configured" : "Not deployed"}
          </span>
          <span className="t-chip t-chip--flat">{tab === "example" ? "Offline · read only" : "Network read"}</span>
        </div>
      </div>

      {tab === "example" ? (
        <div className="ws-body" data-view="example" data-example-only="true">
          <div className="ws-title-row">
            <div>
              <span className="eyebrow accent-dark">Coalition ledger</span>
              <h3 className="ws-title">{book.input.title}</h3>
              <p className="ws-meta">
                {stateNote(book.state)} Every nonempty coalition of the roster is priced against the sealed quotation, then
                checked against what that coalition would have paid alone.
              </p>
            </div>
            <div style={{ display: "grid", gap: 10, justifyItems: "end" }}>
              <div className="approval-strip" aria-label={`${book.approvals.length} of ${book.input.members.length} approvals`}>
                {book.input.members.map((member, index) => (
                  <span
                    key={member.address}
                    className={index < book.approvals.length ? "approval-cell is-on" : "approval-cell"}
                  >
                    {index + 1}
                  </span>
                ))}
              </div>
              <span className="eyebrow" style={{ color: "var(--t-faint)" }}>
                {book.approvals.length} of {book.input.members.length} signed
              </span>
            </div>
          </div>

          <div className="tabs tabs--sm" role="tablist" aria-label="Stored examples">
            {EXAMPLES.map((item, index) => (
              <button
                key={item.id}
                className="tab"
                role="tab"
                aria-selected={index === exampleIndex}
                onClick={() => setExampleIndex(index)}
              >
                {item.label}
              </button>
            ))}
          </div>

          <Roster book={book} grown={grown} />

          <div className="ws-grid">
            <div className="ledger-wrap">
              <div className="lrow lrow--head" aria-hidden="true">
                <span className="lhead">Ref</span>
                <span className="lhead">Coalition</span>
                <span className="lhead">Standalone</span>
                <span className="lhead">Signed charge</span>
                <span className="lhead">Verdict</span>
              </div>
              {Array.from({ length: total }, (_, i) => i + 1).map((value) => (
                <LedgerRow
                  key={value}
                  book={book}
                  mask={value}
                  grown={grown}
                  selected={value === mask}
                  onSelect={setMask}
                />
              ))}
            </div>
            <Inspector book={book} mask={mask} />
          </div>

          <p className="ws-meta" style={{ marginTop: 22 }}>
            Stored examples are derived from the contract's own arithmetic and are labelled as offline. The live view
            never substitutes them for network state.
          </p>
        </div>
      ) : (
        <div className="ws-body">
          <LivePanel onShowExample={() => setTab("example")} />
        </div>
      )}
    </section>
  );
}
