import { PRINT_FLOOR } from "../lib/protocol";

export function Band() {
  return (
    <section className="band" id="protocol">
      <img className="band-img" src={PRINT_FLOOR} alt="" aria-hidden="true" />
      <div className="shell">
        <div className="band-inner">
          <span className="hero-kicker eyebrow">Shared print runs · exhibitions · workshops</span>
          <h2 className="display">
            A shared run is fair only when <span className="accent">every subgroup agrees</span>.
          </h2>
          <p>
            One organizer holds the quotation. Three other wallets need proof that grouping up did not cost them more
            than ordering on their own. FairShare prices the whole coalition structure out of that single quotation,
            splits the total exactly in integer minor units, and shows each subgroup the price of leaving.
          </p>
        </div>
      </div>
    </section>
  );
}

const STEPS = [
  {
    title: "Price every coalition",
    body: "For a roster of four the contract reads fifteen standalone prices out of one quotation. Each accepted figure is grounded in a literal excerpt, so a validator can audit the anchor rather than the prose.",
  },
  {
    title: "Split the total exactly",
    body: "Integer Shapley numerators over n factorial, with efficiency asserted before anything is stored. Shares are floored and the remaining minor units go to the largest fractional remainders, ties to the lower roster index.",
  },
  {
    title: "Check the exit price",
    body: "Every proper subgroup's share is compared with what that subgroup would have paid alone, in both the exact and the rounded representation. A strict excess becomes a blocking witness with the arithmetic attached.",
  },
  {
    title: "Recover, or block",
    body: "If the split fails the benchmark, the solver searches for any nonnegative minor-unit allocation that keeps every subgroup at or below its own price. If none exists the quote is blocked instead of quietly shared out.",
  },
];

export function Benchmark() {
  return (
    <section className="section" id="benchmark">
      <div className="section-head reveal">
        <span className="eyebrow accent-dark">The benchmark</span>
        <h2 className="display" style={{ fontSize: "clamp(32px, 4vw, 54px)", marginTop: 16 }}>
          Would this subgroup pay <span className="accent-dark">less alone</span>?
        </h2>
        <p style={{ color: "var(--t-muted)", marginTop: 18, fontSize: 15, maxWidth: "62ch" }}>
          Cost sharing fails quietly when nobody checks the alternative. FairShare makes the alternative the test: a
          split is only offered once every subgroup is at or below its own standalone price.
        </p>
      </div>

      <div className="steps">
        {STEPS.map((step, index) => (
          <article className="step reveal" key={step.title} data-stagger={index * 70}>
            <div className="step-index num">{String(index + 1).padStart(2, "0")}</div>
            <h3>{step.title}</h3>
            <p>{step.body}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

const GO_LIVE = [
  {
    title: "Deploy deliberately",
    body: "The deployment command refuses to run without an explicit guard variable and a local signer. It hashes the contract source, resumes any outstanding broadcast instead of re-sending, waits for a final receipt and verifies the deployed bytes against that hash.",
  },
  {
    title: "Record the address once",
    body: "The verified address is written into the deployment manifest by a single writer. That file is the only place an address lives in this project, so a diff of it is a complete account of every address change.",
  },
  {
    title: "Verify without signing",
    body: "Two read-only commands re-hash the local source, read the deployed code back, compare digests and report the on-chain protocol record. Neither of them signs or sends a transaction.",
  },
  {
    title: "Run live acceptance",
    body: "A real sequence seals a quotation supplied for the run, assesses it, then collects approvals from every named wallet until the book commits. Each pending hash is persisted before polling, so an interruption resumes the original transaction rather than sending a second one.",
  },
];

const NOTES = [
  "Every script, SDK call and browser view resolves the address through the same reader.",
  "Environment overrides exist for pointing a single run at a different deployment; they are never committed.",
  "Retargeting after a redeploy is a one-field edit — nothing else in the project needs to change.",
  "Negative paths are worth running live: approving twice, approving a sealed book, a stale revision, cancelling a committed book.",
  "Stored evidence is a transcript of what happened, never a source of truth for current state.",
];

export function GoLive() {
  return (
    <section className="section" id="live">
      <div className="section-head reveal">
        <span className="eyebrow accent-dark">Go live</span>
        <h2 className="display" style={{ fontSize: "clamp(32px, 4vw, 54px)", marginTop: 16 }}>
          Four steps from source to a <span className="accent-dark">signed split</span>.
        </h2>
        <p style={{ color: "var(--t-muted)", marginTop: 18, fontSize: 15, maxWidth: "62ch" }}>
          Nothing below reads a stored result. Each step either talks to the configured deployment or refuses to run,
          and the operator guide carries the full command sequence plus the failure-handling table.
        </p>
      </div>

      <div className="golive">
        <ol className="ordered reveal">
          {GO_LIVE.map((item) => (
            <li key={item.title}>
              <div>
                <h4>{item.title}</h4>
                <p>{item.body}</p>
              </div>
            </li>
          ))}
        </ol>

        <div className="notes reveal" data-stagger="90">
          <span className="eyebrow accent-dark">One address, one file</span>
          <h3>Changing a deployment should not be a search</h3>
          <ul>
            {NOTES.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
