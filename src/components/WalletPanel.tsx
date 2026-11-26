import { useState } from "react";
import { useWallet } from "../lib/wallet.js";
import { NETWORK_NAME, CHAIN_ID, shortAddress } from "../lib/release.js";

const PHASE_TONE: Record<string, string> = {
  VERIFIED: "t-chip",
  WAITING: "t-chip t-chip--warn",
  RECHECKING: "t-chip t-chip--warn",
  SUBMITTED: "t-chip t-chip--warn",
  SUBMITTING: "t-chip t-chip--warn",
  REJECTED: "t-chip t-chip--danger",
  FAILED: "t-chip t-chip--danger",
  UNVERIFIED: "t-chip t-chip--danger",
  SUBMISSION_UNKNOWN: "t-chip t-chip--danger",
};

/** Connection, source verification and the live operation journal. */
export function WalletPanel() {
  const wallet = useWallet();
  const [open, setOpen] = useState(false);
  const live = wallet.sourceReady;

  return (
    <section className="walletpanel" aria-label="Live wallet and network">
      <div className="walletpanel-head">
        <div className="inline-row">
          <i className={live ? "dot dot--live" : "dot"} style={{ background: live ? undefined : "#f0a74b" }} />
          <span className="eyebrow" style={{ color: live ? "var(--t-accent-dark)" : "var(--t-muted)" }}>
            {live ? "Release source verified" : "Live access locked"}
          </span>
          <span className="t-chip t-chip--flat">
            {NETWORK_NAME} · {CHAIN_ID}
          </span>
        </div>

        <div className="walletpanel-actions">
          {wallet.signer ? (
            <>
              <span className="t-chip t-chip--flat" data-testid="wallet-address" title={wallet.signer}>
                {wallet.isSession ? "Session" : "Wallet"} · {shortAddress(wallet.signer)}
              </span>
              <button className="btn btn--small" disabled={wallet.busy} onClick={wallet.disconnect}>
                Disconnect
              </button>
            </>
          ) : (
            <>
              <button className="btn btn--small btn--accent" onClick={() => void wallet.connect().catch(() => undefined)}>
                Connect wallet
              </button>
              <button className="btn btn--small" onClick={() => void wallet.createSession().catch(() => undefined)}>
                Create session signer
              </button>
            </>
          )}
          <button className="btn btn--small" disabled={wallet.checking} onClick={() => void wallet.checkSource().catch(() => undefined)}>
            Verify source
          </button>
          <button className="btn btn--small" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
            {open ? "Hide journal" : "Journal"}
            {wallet.entries.length ? ` (${wallet.entries.length})` : ""}
          </button>
        </div>
      </div>

      <p className="walletpanel-note">
        {wallet.isSession
          ? "A session signer creates real transactions with capped testnet fees. Its key lives in this tab only and is lost on reload."
          : "Your wallet signs with its own account on the configured chain. Approval records agreement to the exact allocation digest."}
      </p>

      {wallet.error ? (
        <p role="alert" className="form-error">
          {wallet.error}
        </p>
      ) : null}

      {open ? (
        <div className="journal">
          <div className="journal-head">
            <span className="eyebrow">Operations recorded in this browser</span>
            {wallet.entries.length ? (
              <button className="btn btn--small" onClick={() => wallet.entries.forEach((e) => wallet.forget(e.id))}>
                Clear all
              </button>
            ) : null}
          </div>
          {wallet.entries.length === 0 ? (
            <p className="journal-empty">Nothing has been broadcast from this browser yet.</p>
          ) : (
            <ul className="journal-list">
              {wallet.entries
                .slice()
                .reverse()
                .map((entry) => (
                  <li key={entry.id} className="journal-item">
                    <span className={PHASE_TONE[entry.phase] ?? "t-chip t-chip--flat"}>{entry.phase}</span>
                    <span className="journal-method">{entry.intent.method}</span>
                    {entry.pending ? (
                      <a className="journal-hash" href={`#/live/transactions/${entry.pending.hash}`}>
                        {shortAddress(entry.pending.hash)}
                      </a>
                    ) : (
                      <span className="journal-hash journal-hash--none">No hash yet — do not resubmit</span>
                    )}
                    <span className="journal-signer">{shortAddress(entry.signer)}</span>
                    {["SUBMITTED", "UNVERIFIED", "SUBMISSION_UNKNOWN", "WAITING"].includes(entry.phase) && entry.pending ? (
                      <button className="btn btn--small" disabled={wallet.busy} onClick={() => void wallet.recheck(entry.id).catch(() => undefined)}>
                        Recheck
                      </button>
                    ) : null}
                    {entry.error ? <span className="journal-error">{entry.error}</span> : null}
                  </li>
                ))}
            </ul>
          )}
        </div>
      ) : null}
    </section>
  );
}
