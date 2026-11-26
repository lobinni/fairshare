/** Seal a new book. The form validates locally with the contract's own rules. */
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useWallet } from "../../lib/wallet.js";
import { clearDraft, emptyDraft, finalizeDraft, loadDraft, preparedDraft, saveDraft, withSigner, type SealDraft } from "../../lib/storage.js";
import { isDeployedRelease } from "../../lib/release.js";
const CURRENCIES = ["GBP", "USD", "EUR"] as const;

export function NewBook() {
  const wallet = useWallet();
  const navigate = useNavigate();
  const [search] = useSearchParams();
  const [seed, setSeed] = useState<"prepared" | "blank">(search.get("blank") === "1" ? "blank" : "prepared");
  const [draft, setDraft] = useState<SealDraft>(() =>
    search.get("blank") === "1" ? (loadDraft()?.draft ?? emptyDraft()) : preparedDraft(),
  );

  const switchSeed = (next: "prepared" | "blank") => {
    setSeed(next);
    setDraft(next === "prepared" ? preparedDraft() : (loadDraft()?.draft ?? emptyDraft()));
  };
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<string | null>(null);

  useEffect(() => {
    setDraft((current) => withSigner(current, wallet.signer));
  }, [wallet.signer]);

  const payload = useMemo(() => finalizeDraft(draft), [draft]);

  const patch = (next: SealDraft) => setDraft(next);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    if (!payload.ok) {
      setError(payload.error);
      return;
    }
    try {
      saveDraft(draft);
      await wallet.send({ method: "seal", tag: payload.tag, specification: payload.specification });
      const owner = wallet.signer?.toLowerCase();
      navigate(`/live/${owner}/${payload.tag}`);
    } catch (e) {
      setError(String((e as Error).message ?? e));
    }
  };

  const members = draft.specification.members;

  return (
    <div className="livepage">
      <header className="livepage-head">
        <span className="eyebrow accent-dark">New book</span>
        <h2 className="display" style={{ fontSize: "clamp(28px, 3.4vw, 44px)", marginTop: 14 }}>
          Seal a quotation and its <span className="accent-dark">roster</span>
        </h2>
        <p className="livepage-sub">
          Sealing fixes the quotation, the currency and the wallets permanently. Replaying an identical specification is
          idempotent; changing it at the same identifier is rejected.
        </p>
      </header>

      <div className="seedrow">
        <div className="tabs" role="tablist" aria-label="Starting point">
          <button className="tab" role="tab" aria-selected={seed === "prepared"} onClick={() => switchSeed("prepared")}>
            Prepared book
          </button>
          <button className="tab" role="tab" aria-selected={seed === "blank"} onClick={() => switchSeed("blank")}>
            Blank form
          </button>
        </div>
        <span className="t-chip t-chip--flat">
          {seed === "prepared" ? "Sample quotation · three default wallets" : "Start from an empty draft"}
        </span>
      </div>

      {!isDeployedRelease() || !wallet.sourceReady ? (
        <div className="empty">
          <span className="t-chip t-chip--warn">Live access locked</span>
          <h3>Verify the release source before sealing</h3>
          <p>Connect a wallet and verify the deployed source from the panel above. Sealing always signs a real transaction.</p>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <a className="btn btn--small" href="#/live">
              Back to the live catalogue
            </a>
          </div>
        </div>
      ) : (
        <form className="sealform" onSubmit={(event) => void submit(event)}>
          <div className="sealrow">
            <label className="field">
              <span>Tag</span>
              <input
                className="input mono"
                value={draft.tag}
                placeholder="shared-print-run"
                onChange={(e) => patch({ ...draft, tag: e.target.value })}
              />
              <small>3 to 32 lowercase letters, digits or hyphens. The book identifier becomes wallet:tag.</small>
            </label>
            <label className="field">
              <span>Currency</span>
              <select
                className="input"
                value={draft.specification.currency}
                onChange={(e) =>
                  patch({
                    ...draft,
                    specification: {
                      ...draft.specification,
                      currency: e.target.value as SealDraft["specification"]["currency"],
                    },
                  })
                }
              >
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <small>All figures are in minor units; two decimals.</small>
            </label>
          </div>

          <label className="field">
            <span>Title</span>
            <input
              className="input"
              value={draft.specification.title}
              placeholder="Spring exhibition shared print run"
              onChange={(e) => patch({ ...draft, specification: { ...draft.specification, title: e.target.value } })}
            />
            <small>3 to 120 characters.</small>
          </label>

          <label className="field">
            <span>Quotation</span>
            <textarea
              className="input"
              rows={7}
              value={draft.specification.quotation}
              placeholder="State, for every combination of participants the supplier serves, the total standalone cost of serving exactly that combination."
              onChange={(e) => patch({ ...draft, specification: { ...draft.specification, quotation: e.target.value } })}
            />
            <small>20 to 6000 characters. A price the supplier did not state becomes an unresolved coalition.</small>
          </label>

          <label className="field">
            <span>Source locator (optional)</span>
            <input
              className="input"
              value={draft.specification.source_locator}
              placeholder="Supplier portal reference held by the organiser"
              onChange={(e) => patch({ ...draft, specification: { ...draft.specification, source_locator: e.target.value } })}
            />
            <small>Stored as a declaration. It is never fetched and is not treated as authenticated.</small>
          </label>

          <div className="rosterhead">
            <span className="eyebrow accent-dark">Roster · two to four wallets</span>
            <span className="t-chip t-chip--flat">{members.length} of 4</span>
          </div>

          <div className="membergrid">
            {members.map((member, index) => (
              <div className="membercard" key={index}>
                <div className="membercard-head">
                  <img src={new URL(`../../assets/avatar-${(index % 4) + 1}.jpg`, import.meta.url).href} alt="" />
                  <b>{index === 0 ? "Organiser" : `Member ${index + 1}`}</b>
                  {index === 0 && wallet.signer ? <span className="t-chip">Connected wallet</span> : null}
                </div>
                <label className="field">
                  <span>Name</span>
                  <input
                    className="input"
                    value={member.name}
                    onChange={(e) => {
                      const next = [...members];
                      next[index] = { ...member, name: e.target.value };
                      patch({ ...draft, specification: { ...draft.specification, members: next } });
                    }}
                  />
                </label>
                <label className="field">
                  <span>Wallet address</span>
                  <input
                    className="input mono"
                    value={member.address}
                    placeholder="0x…"
                    onChange={(e) => {
                      const next = [...members];
                      next[index] = { ...member, address: e.target.value };
                      patch({ ...draft, specification: { ...draft.specification, members: next } });
                    }}
                  />
                </label>
                <label className="field">
                  <span>Contribution</span>
                  <input
                    className="input"
                    value={member.description}
                    onChange={(e) => {
                      const next = [...members];
                      next[index] = { ...member, description: e.target.value };
                      patch({ ...draft, specification: { ...draft.specification, members: next } });
                    }}
                  />
                </label>
                {members.length > 2 ? (
                  <button
                    type="button"
                    className="btn btn--small"
                    onClick={() =>
                      patch({
                        ...draft,
                        specification: { ...draft.specification, members: members.filter((_, i) => i !== index) },
                      })
                    }
                  >
                    Remove
                  </button>
                ) : null}
              </div>
            ))}
          </div>

          {members.length < 4 ? (
            <button
              type="button"
              className="btn btn--small"
              onClick={() =>
                patch({
                  ...draft,
                  specification: {
                    ...draft.specification,
                    members: [...members, { name: "", address: "", description: "" }],
                  },
                })
              }
            >
              Add a member
            </button>
          ) : null}

          {error ? (
            <p role="alert" className="form-error">
              {error}
            </p>
          ) : null}

          <div className="sealactions">
            <button className="btn btn--accent" disabled={wallet.busy || !payload.ok}>
              {wallet.busy ? "Signing…" : "Seal with a real transaction"}
            </button>
            <button
              type="button"
              className="btn btn--small"
              onClick={() => {
                saveDraft(draft);
                setSaved(new Date().toLocaleTimeString());
              }}
            >
              Save draft
            </button>
            <button
              type="button"
              className="btn btn--small"
              onClick={() => {
                clearDraft();
                setDraft(withSigner(emptyDraft(), wallet.signer));
                setSaved(null);
              }}
            >
              Discard
            </button>
            {saved ? <span className="t-chip t-chip--flat">Draft saved at {saved}</span> : null}
            {!payload.ok && !error ? <span className="t-chip t-chip--flat">Draft incomplete</span> : null}
          </div>
        </form>
      )}
    </div>
  );
}
