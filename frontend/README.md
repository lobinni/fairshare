# Browser workspace

The workspace is a single-page React application served from the repository root and built into one self-contained HTML file. It has two halves that are kept deliberately separate:

- **Overview** — the stored, clearly labelled examples and the protocol explanation. Read only, no wallet needed.
- **Live** — reads and writes against the address recorded in `deployment.json`. Never falls back to example data.

Run from the repository root with `npm install` then `npm run dev`; build a distributable bundle with `npm run build`.

## Architecture

| Layer | File | Responsibility |
| --- | --- | --- |
| Release record | `src/lib/release.ts` | imports `deployment.json`, resolves the address (override first, then the manifest), explorer link, address shortening |
| Network | `sdk/net.ts` | chain constants and client factories; isomorphic, no filesystem access |
| Integration | `sdk/client.ts` | `connectWallet`, `verifySource`, `readBook`, `listBooks`, `FairShareApi.submit` / `resume`, receipt checks |
| Wallet state | `src/lib/wallet.tsx` | connection, session signer, source verification, the write path, the operation journal |
| Journal | `src/lib/liveJournal.ts` | persisted per-operation phase and hash, outstanding-operation guard |
| Draft | `src/lib/storage.ts` | seal-form draft persistence and local validation with the contract's own codes |
| View model | `src/lib/protocol.ts` | formatting, coalition helpers, stored examples |
| Prepared book | `src/lib/demo.ts` | loads `examples/demo-book.json`, roster membership checks |
| Overview sections | `src/components/PreparedBook.tsx`, `Workspace.tsx`, `Content.tsx` | prepared book, stored examples, protocol and go-live |
| Chrome | `src/components/Chrome.tsx` | top strip, masthead, rail, footer |
| Live pages | `src/components/live/` | catalogue, workspace, transaction record, seal form |

`WalletProvider` sits above the router, so every page can sign. `sdk/config.ts` remains the script-side resolver; the browser never reads the filesystem.

Two rules keep sections visible and honest:

- `useRevealAll` is re-run on every route change. Sections remount on navigation, so a one-shot observer would leave them stuck at opacity 0. Anything already inside the viewport is revealed synchronously as well.
- The prepared book's live state comes from `usePreparedBook`, shared by the overview section and the catalogue card, so both always agree on the identifier, on whether the connected wallet may sign, and on what sealing does.

## Wallet

The wallet panel offers two signers:

| Control | What it does |
| --- | --- |
| **Connect wallet** | Requests accounts through EIP-1193, switches to the configured chain, adds it if the wallet reports an unknown chain, then verifies the release source before any signing is possible |
| **Create session signer** | Generates a key in this tab's memory and signs real transactions with capped testnet fees. Lost on reload |
| **Verify source** | Reads the deployed bytes, hashes them and compares against `sourceSha256`. Read only |
| **Journal** | Opens the operation record: phase, method, hash and signer for every broadcast |

Signing is refused while the source is unverified, while the wallet is on another network, or while an unresolved operation already targets the same book.

## Live routes

| Route | Purpose |
| --- | --- |
| `#/` | Overview: hero, the prepared book, the stored examples, the benchmark and the go-live guide |
| `#/prepared` | Jumps to the prepared book on the overview |
| `#/live` | The prepared book first, then open a book by identifier or list every book an organiser created |
| `#/live/new` | The seal form, seeded with the prepared book; a tab switches it to a blank draft |
| `#/live/:owner/:tag` | One book in latest-final state, with its coalition ledger and action buttons |
| `#/live/transactions/:hash` | What was signed and what the receipt proved |
| `#/live/new` | Seal a quotation and its roster |

## Actions on a live book

| State | Available action | Guard |
| --- | --- | --- |
| `SEALED` | Assess with consensus | connected wallet is on the roster |
| `READY` | Approve exact allocation | on the roster, not already approved, confirm dialog shows the per-member split |
| any nonterminal | Cancel book | on the roster, permanent for every member |
| `COMMITTED`, `CANCELLED` | none | terminal |

Each action writes through `FairShareApi.submit`, persists the returned hash immediately, then polls that hash only. A timeout or a readback problem keeps the pending record and offers *Recheck*; nothing is ever resubmitted automatically.

## Address changes

Every component resolves the address through `src/lib/release.ts`. Editing `deployment.json` and rebuilding is the whole change. `VITE_FAIRSHARE_CONTRACT_ADDRESS` overrides it for a single build.

## Checks

```
npx tsx --test tests/frontend.test.ts   # journal, draft validation, release record
npx tsc --noEmit                        # whole application
npm run build                           # self-contained bundle
```

`scripts/browser-accept.mjs` drives the built bundle with Playwright and asserts that a deployed manifest renders the live view and an unconfigured one renders the empty state.
