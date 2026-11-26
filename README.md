# FairShare

> FairShare turns a shared-service quotation for two to four participants into an exact Shapley cost allocation every member can inspect and sign. Validators price every coalition, the contract splits the total in integer minor units, and each subgroup is checked against its own standalone price before any wallet signs. One manifest file holds the contract address for every script and for the browser.

Protocol `fairshare-1` · Stable Studionet · chain 61999 · contract `0x6587663A7F5e2fBe74e0AFF34E8B1Cfb33CF8711`

## How it works

1. **Seal.** A participating organizer submits `seal(tag, payload)` with the supplier quotation, the currency and a roster of two to four distinct wallets. The contract validates an exact schema, rejects duplicate JSON keys and duplicate names, and stores an immutable `SEALED` book under an owner-qualified identifier.
2. **Assess.** A named member calls `assess`. The leader and the validators independently price every nonempty coalition of the roster out of the sealed quotation. Each accepted figure must be a literal excerpt of that quotation. Model disagreement or a failed audit aborts before any state changes; a genuinely missing price is recorded as `UNKNOWN`.
3. **Derive.** The contract computes integer Shapley numerators over `n!`, asserts efficiency, floors the shares and hands the remaining minor units to the largest fractional remainders. It then compares every subgroup's share with that subgroup's standalone price. If any subgroup would pay less alone, a solver searches for a nonnegative minor-unit split that keeps every subgroup at or below its own price. No such split means `BLOCKED`; missing prices mean `REVIEW`; otherwise the book is `READY`.
4. **Commit.** In `READY` each named wallet calls `approve` with the digest of the same exact split. The contract re-derives the proof first and refuses a mismatch. Every signature is required for `COMMITTED`. Any member may `cancel` before commitment.

## What the steward should see after following the instructions

After running the setup, test and publish steps below, the steward should observe all of the following — nothing here depends on stored or demo data:

- **A configured live record.** `deployment.json` reports `status: DEPLOYED` with the address above, the explorer link and a `sourceSha256` that matches `contracts/fairshare.py`.
- **A clean verification pass.** `npx tsx scripts/verify.ts` re-hashes the local source, reads the deployed bytes back and prints the on-chain protocol record with version `fairshare-1`, `max_members` 4 and `currency_decimals` 2 — without signing anything.
- **A green test suite.** `python3 -m unittest discover -s tests -v` and `npx tsx --test tests/sdk.test.ts` both pass, and `npx tsx scripts/schema.ts` reports the accepted schema plus the expected rejection codes.
- **A live workspace.** The top strip shows a pulsing mint dot and the words *Contract configured*; the rail card reads *Address on record*; the workspace opened on **Live ledger** shows *Reading latest-final state* instead of the empty state.
- **A live acceptance run.** `ENABLE_WRITE=STABLE_STUDIONET_61999 npx tsx scripts/live.ts` moves a freshly supplied quotation from `SEALED` to `COMMITTED`, writing one verified entry per operation into `evidence/live.json` and one normalized receipt per operation into `evidence/receipts/`.
- **A truthful milestone report.** `npx tsx scripts/milestone.ts` prints `sourceVerified: true`, the book counts read back from the network and `addressFrom: "deployment.json"`.

If any one of those is missing, stop and follow the failure table in [docs/OPERATIONS.md](docs/OPERATIONS.md).

## Live deployment record

| Field | Value |
| --- | --- |
| Protocol | `fairshare-1` |
| Network | Stable Studionet |
| Chain ID | 61999 |
| RPC | `https://studio.genlayer.com/api` |
| Contract | `0x6587663A7F5e2fBe74e0AFF34E8B1Cfb33CF8711` |
| Explorer | https://explorer-studio.genlayer.com/address/0x6587663A7F5e2fBe74e0AFF34E8B1Cfb33CF8711 |
| Source SHA-256 | `ac787b1e42f62a5d86de6db352ad314a5c53f555c8fe323d64e97685886e211d` |
| Client SDK | `genlayer-js@2.0.0-rc.3` |

`deployTransaction` is null because the deployment was broadcast outside this repository. Refresh the whole record from the chain with `npx tsx scripts/record.ts`.

## Layout

```
contracts/fairshare.py     the contract: schema, consensus boundary, allocation, state machine
sdk/                       types, shared validation, integration client, address resolution
scripts/                   deploy, record, verify, live acceptance, schema checks, fixture export
tests/                     contract unit tests and SDK unit tests
examples/                  operator-supplied quotation and derived offline fixtures
templates/                 blank quotation template, manual test script and live test plan
docs/                      product, protocol, API, interface, operations, milestone, validation
evidence/                  transcripts written by live commands
src/                       the browser workspace served by Vite
deployment.json            the single source of truth for the deployed address
```

## One address, one file

`sdk/config.ts` is the only reader for scripts and the SDK; the workspace reads the same manifest and honours `VITE_FAIRSHARE_CONTRACT_ADDRESS` as an override. `FAIRSHARE_CONTRACT_ADDRESS` overrides it for command-line runs.

To retarget the project after a redeploy, edit the `address` field in `deployment.json` — or run `npx tsx scripts/record.ts` and let the chain fill it in. Nothing else changes: verification, acceptance runs, milestone reads and the browser workspace all resolve through the same reader.

## Setup

```
npm install genlayer-js@2.0.0-rc.3 tsx typescript
python3 -m pip install -r requirements-validation.txt
```

Copy `.env.example` and fill in local values. `STUDIO_PRIVATE_KEY` and `ENABLE_DEPLOY` are only needed for a deliberate redeploy.

## Test

Unit tests, no network:

```
python3 -m unittest discover -s tests -v
npx tsx --test tests/sdk.test.ts
npx tsx --test tests/frontend.test.ts
npx tsx scripts/schema.ts
```

Live verification, read only:

```
npx tsx scripts/verify.ts
npx tsx scripts/milestone.ts
npx tsx scripts/tx.ts <transaction-hash>
```

`scripts/tx.ts` prints the normalized receipt for one or more transactions — status, agreement, consensus mode, fee fields and the leader result — so a failed or suspicious write can be diagnosed without signing anything.

Manual and live testing, step by step:

- [templates/manual-test-script.md](templates/manual-test-script.md) — a hands-on script a person walks through against the deployed contract.
- [templates/live-test-plan.md](templates/live-test-plan.md) — the positive, negative and interpretation paths with the evidence to keep.
- [docs/OPERATIONS.md](docs/OPERATIONS.md) — the full command sequence and the failure-handling table.

Live acceptance, signs real transactions:

```
ENABLE_WRITE=STABLE_STUDIONET_61999 npx tsx scripts/live.ts
```

## Publish

### GitHub

```
git init
git add .
git commit -m "FairShare: quotation to agreement on Stable Studionet"
git branch -M main
git remote add origin https://github.com/<your-account>/fairshare-genlayer.git
git push -u origin main
```

### Vercel, no database URL

The workspace is a static single-file bundle. It needs **no database, no `DATABASE_URL` and no other secret** to build or to render; the contract address is compiled in from `deployment.json`.

```
npm install -g vercel
vercel link
vercel env pull .env.local        # optional, empty by default
vercel --prod
```

Or import the repository in the Vercel dashboard; `vercel.json` already pins the settings:

| Setting | Value |
| --- | --- |
| Framework preset | Vite |
| Build command | `npm run build` |
| Output directory | `dist` |
| Install command | `npm install` |
| Environment variables | none required |

Optional, only if you want a build to point at a different deployment: `VITE_FAIRSHARE_CONTRACT_ADDRESS`. Never add `DATABASE_URL`, `POSTGRES_*` or any other data-store variable — this project has no data store.

Redeploys after an address change are a single commit: edit `deployment.json`, push, and Vercel rebuilds.

## Workspace

```
npm install
npm run dev
```

The overview opens on a **prepared book** — the sample quotation with the project's three default wallets as the roster:

| Role | Wallet |
| --- | --- |
| Organiser (owner) | `0xc782a9C1Ee1cFdc7D26AAa3c0649Cd6827fd6246` |
| Studio | `0x0794F5b0Bd86B5631DC839d06E8121d6256e3abE` |
| Venue | `0x62830DB71D59e23Adfc470FD196Ce7252B57652f` |

Its identifier is `0xc782a9c1ee1cfdc7d26aaa3c0649cd6827fd6246:spring-exhibition`. The card reads that identifier's live state, so it reports *Not yet sealed on this deployment* until a roster wallet seals it and the real state afterwards. Its split preview is derived locally from the quotation by `contracts/fairshare.py` and is labelled as such. Every action on it is a live transaction.

The live half is at `#/live`:

1. Choose **Connect wallet** (your own EIP-1193 wallet) or **Create session signer** (a key in this tab's memory, lost on reload).
2. The panel verifies the deployed source against the recorded digest before any signing is offered.
3. Open a book from the live catalogue, or seal one at `#/live/new`. The form validates the draft with the contract's own codes before it will sign.
4. On a book, **Assess with consensus**, **Approve exact allocation** or **Cancel book** sign real transactions. Each hash is persisted before it is polled, and a recheck never resends.

Example controls never write, and live views never fall back to example data. The full page-by-page breakdown is in [frontend/README.md](frontend/README.md).

## Scope

Only public quotation data belongs on-chain. Independent extraction and auditing can still share a common interpretation error. The contract supports complete monotone price tables and nonnegative minor-unit charges for up to four members. The fallback picks the first feasible vector in roster order and can be sensitive to that order. Approval records agreement to the allocation. Supplier authenticity, pricing enforceability, procurement and payment are outside the protocol.
