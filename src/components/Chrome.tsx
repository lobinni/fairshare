import { DEPLOYMENT, EXPLORER, isLive } from "../lib/protocol";
import { SectionLink } from "./SectionLink";

export function BrandMark({ className = "brand-mark" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <path d="M1.5 1.5 H30.5 V30.5 H1.5 Z" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M30.5 1.5 L1.5 30.5 H1.5 V1.5 Z" fill="#35d5b4" />
      <path d="M1.5 16 H16" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

export function TopStrip() {
  const live = isLive();
  return (
    <div className="topstrip">
      <div className="shell topstrip-inner">
        <div className="topstrip-group">
          <span>
            {DEPLOYMENT.network} · Chain {DEPLOYMENT.chainId}
          </span>
          <span className="hide-sm">Protocol {DEPLOYMENT.protocol}</span>
        </div>
        <div className="topstrip-group">
          <span className="inline-row">
            <i className={live ? "dot dot--live" : "dot"} style={{ background: live ? undefined : "#f0a74b" }} />
            {live ? "Contract configured" : "Awaiting deployment"}
          </span>
        </div>
      </div>
    </div>
  );
}

export function Masthead() {
  return (
    <header className="masthead">
      <div className="shell masthead-inner">
        <SectionLink id="top" className="brand" ariaLabel="Back to the top">
          <BrandMark />
          <span>
            <span className="brand-name">FairShare</span>
            <span className="brand-sub">Quotation to agreement</span>
          </span>
        </SectionLink>
        <nav className="nav" aria-label="Primary">
          <SectionLink id="prepared">Prepared</SectionLink>
          <SectionLink id="benchmark">Benchmark</SectionLink>
          <a href="#/live">Live catalogue</a>
          <a href="#/live/new">New book</a>
        </nav>
        <a className="btn btn--small btn--accent" href="#/live">
          Connect &amp; interact
        </a>
      </div>
    </header>
  );
}

export function Rail() {
  const live = isLive();
  return (
    <aside className="rail" aria-label="Section index">
      <nav className="rail-nav">
        <a className="rail-link" href="#/">
          Overview
        </a>
        <SectionLink id="prepared" className="rail-link">
          Prepared book
        </SectionLink>
        <a className="rail-link" href="#/live">
          Live catalogue
        </a>
        <a className="rail-link" href="#/live/new">
          New book
        </a>
        <SectionLink id="benchmark" className="rail-link">
          Benchmark
        </SectionLink>
        <SectionLink id="live" className="rail-link">
          Go-live guide
        </SectionLink>
      </nav>
      <div className="rail-card">
        <span className="t-chip t-chip--flat">
          <i className={live ? "dot dot--live" : "dot"} style={{ background: live ? undefined : "#f0a74b" }} />
          {live ? "Configured" : "Not deployed"}
        </span>
        <h3>{live ? "Address on record" : "No address yet"}</h3>
        <p>
          {live
            ? `The manifest carries a verified address for ${DEPLOYMENT.network}. Every view in this workspace resolves it from that single file.`
            : "The manifest is committed without an address so nothing can read a stale deployment. Deploy, record the address, and this card turns live."}
        </p>
        {live && EXPLORER ? (
          <p style={{ marginTop: 10 }}>
            <a
              href={EXPLORER}
              target="_blank"
              rel="noreferrer"
              style={{ color: "var(--t-accent-dark)", fontWeight: 600 }}
            >
              Open the block explorer →
            </a>
          </p>
        ) : null}
      </div>
      <div className="rail-card">
        <span className="t-chip t-chip--flat">Release</span>
        <h3>{DEPLOYMENT.protocol}</h3>
        <p>
          {DEPLOYMENT.network} · chain {DEPLOYMENT.chainId}. Minor units carry two decimals; protocol arithmetic never
          sees a floating point value.
        </p>
      </div>
    </aside>
  );
}

export function Footer() {
  return (
    <footer className="t-footer">
      <div className="shell">
        <div className="t-footer-inner">
          <div>
            <div className="brand" style={{ color: "#f8fcf9" }}>
              <BrandMark />
              <span className="brand-name">FairShare</span>
            </div>
            <p>
              A shared quotation becomes an exact Shapley allocation that every subgroup can compare against the price of
              going it alone — before anyone signs.
            </p>
          </div>
          <div className="foot-col">
            <h4>Protocol</h4>
            <SectionLink id="protocol">How a book moves</SectionLink>
            <SectionLink id="benchmark">Subgroup benchmark</SectionLink>
            <a href="#/">Inspect a stored split</a>
          </div>
          <div className="foot-col">
            <h4>Live access</h4>
            <a href="#/live">Live catalogue</a>
            <a href="#/live/new">Seal a new book</a>
            <SectionLink id="prepared">Connect a wallet</SectionLink>
          </div>
          <div className="foot-col">
            <h4>Network</h4>
            <span>{DEPLOYMENT.network}</span>
            <span className="num">Chain {DEPLOYMENT.chainId}</span>
            <span>{DEPLOYMENT.sdk}</span>
          </div>
        </div>
        <div className="foot-base">
          <span>{DEPLOYMENT.protocol} · quotation to agreement</span>
          <span>Only public quotation data belongs on-chain</span>
        </div>
      </div>
    </footer>
  );
}
