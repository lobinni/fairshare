import { DEPLOYMENT } from "../lib/protocol";
import { SectionLink } from "./SectionLink";

function StateNode({
  index,
  name,
  description,
  muted = false,
}: {
  index: string;
  name: string;
  description: string;
  muted?: boolean;
}) {
  return (
    <div className="state-node">
      <div className={muted ? "state-node-mark state-node-mark--muted" : "state-node-mark"}>{index}</div>
      <div>
        <div className="state-node-name">{name}</div>
        <p className="state-node-desc">{description}</p>
      </div>
    </div>
  );
}

export function Hero() {
  return (
    <section className="t-hero" id="top">
      <div className="hero-grid">
        <div>
          <span className="hero-kicker eyebrow">
            {DEPLOYMENT.protocol} · {DEPLOYMENT.network}
          </span>
          <h1 className="hero-title display">
            Every subgroup pays <span>no more</span> than ordering alone.
          </h1>
          <p className="hero-sub">
            Seal a shared quotation · price every coalition of the roster · agree one exact split · sign it together
          </p>
          <div className="hero-stats">
            <span className="hero-stat">
              <i />4 members maximum
            </span>
            <span className="hero-stat">
              <i />15 coalitions priced
            </span>
            <span className="hero-stat">
              <i />2 minor units of precision
            </span>
            <span className="hero-stat">
              <i />0 floating point
            </span>
          </div>
          <div className="hero-actions">
            <SectionLink id="workspace" className="btn btn--accent">
              Open the workspace
            </SectionLink>
            <SectionLink id="protocol" className="btn btn--dark">
              Read the protocol
            </SectionLink>
          </div>
        </div>

        <div className="pathpanel" aria-label="How a book moves">
          <div className="pathpanel-head">
            <span className="eyebrow">State path</span>
            <span className="t-chip t-chip--dark">One direction</span>
          </div>

          <StateNode
            index="01"
            name="Sealed"
            description="The quotation, the currency and the wallet roster are fixed on-chain. Nothing can be edited afterwards."
          />
          <div className="state-connector" />
          <StateNode
            index="02"
            name="Assessed"
            description="Leader and validators price every nonempty coalition, then the contract checks each share against that coalition's own price."
          />
          <div className="branch-row" style={{ marginLeft: "48px" }}>
            <span className="t-chip t-chip--dark">Goes to review</span>
            <span className="t-chip t-chip--dark">Or blocked</span>
          </div>
          <div className="state-connector" />
          <StateNode
            index="03"
            name="Committed"
            description="Every named wallet approves the digest of the same split. All signatures are required; any member may cancel first."
          />
          <div className="state-connector state-connector--muted" />
          <div className="branch-row" style={{ marginLeft: "48px" }}>
            <span className="t-chip t-chip--dark">Cancel available before commitment</span>
          </div>
        </div>
      </div>
    </section>
  );
}
