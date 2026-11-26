# Manual test script

A hands-on walkthrough for one person, run against the deployed contract recorded in `deployment.json`. It uses the
block explorer, read-only commands and the browser workspace. Nothing is prepared in advance: every result you record
comes from the network during this session.

**Contract under test:** `0x6587663A7F5e2fBe74e0AFF34E8B1Cfb33CF8711`
**Explorer:** https://explorer-studio.genlayer.com/address/0x6587663A7F5e2fBe74e0AFF34E8B1Cfb33CF8711
**Network:** Stable Studionet, chain 61999

Record pass or fail in the last column. Leave a cell blank if you could not run it — do not guess.

## A. Configuration

| Step | Action | Expected | Pass |
| --- | --- | --- | --- |
| A1 | Open `deployment.json` | `status` is `DEPLOYED`, `address` matches the contract above, `chainId` is `61999` | |
| A2 | Run `npx tsx scripts/record.ts` | Prints `matchesLocalSource: true` and rewrites `updatedAt` | |
| A3 | Open the explorer link above | The contract page loads and shows a deployed contract | |

## B. Read-only verification

| Step | Action | Expected | Pass |
| --- | --- | --- | --- |
| B1 | Run `npx tsx scripts/verify.ts` | Prints the same `sourceSha256` as `deployment.json`, protocol `fairshare-1`, `maxMembers` 4, `currencyDecimals` 2 | |
| B2 | Run `npx tsx scripts/milestone.ts` | `sourceVerified: true`, `addressFrom: "deployment.json"`, `resolvedWith: true` | |
| B3 | Confirm no transaction was sent | The explorer shows no new transaction from your account after B1 and B2 | |

## C. Unit suite

| Step | Action | Expected | Pass |
| --- | --- | --- | --- |
| C1 | `python3 -m unittest discover -s tests -v` | All tests pass; consensus tests skip only when `py-genlayer` is absent | |
| C2 | `npx tsx --test tests/sdk.test.ts` | All tests pass | |
| C3 | `npx tsx scripts/schema.ts` | `acceptedKeys` are the five schema keys; `rejectionCodes` contain `MEMBER_COUNT`, `CURRENCY`, `TEXT_BOUND`, `INPUT_SCHEMA`, `ADDRESS` | |

## D. Workspace, manual

| Step | Action | Expected | Pass |
| --- | --- | --- | --- |
| D1 | `npm install && npm run dev`, open the app | Top strip reads *Contract configured* with a pulsing mint dot | |
| D2 | Read the rail card | Heading is *Address on record*, not *No address yet* | |
| D3 | Open **Live ledger** | Heading is *Reading latest-final state* with a *Contract configured* chip; no example content appears in this view | |
| D4 | Open **Stored example** | Three example tabs; the ready example lists seven coalition rows and a subgroup inspector | |
| D5 | Click coalition `03` | The inspector shows the standalone price, exact share, signed charge and the quotation excerpt | |
| D6 | Switch to the blocked example | Every row reads *Over limit* and the state chip reads `BLOCKED` | |
| D7 | Switch to the review example | Rows read *Unresolved* and no signed charge is shown anywhere | |
| D8 | Resize to 375 px wide | Rows stack with inline labels; nothing overflows horizontally | |

## E. Live writes

Run these only when you intend to spend a real transaction. Each step is a separate command.

| Step | Action | Expected | Pass |
| --- | --- | --- | --- |
| E1 | `ENABLE_WRITE=STABLE_STUDIONET_61999 npx tsx scripts/accept.ts` | Seals a quotation from `examples/cooperative-print.json` and waits for a final receipt | |
| E2 | Open the returned book in `evidence/live.json` | State is `SEALED`, revision `0` | |
| E3 | `ENABLE_WRITE=STABLE_STUDIONET_61999 npx tsx scripts/live.ts` | Seal → assess → approve → `COMMITTED`, one receipt per operation | |
| E4 | Re-run the same command | It resumes and reports the run as already verified; it does not re-send | |

## F. Negative paths

Each call must finalize with the stated code and leave the book unchanged.

| Step | Action | Expected code |
| --- | --- | --- |
| F1 | Assess a book that is already assessed | `NOT_SEALED` |
| F2 | Approve while the state is `SEALED` | `NOT_READY` |
| F3 | Approve twice from the same wallet | `ALREADY_APPROVED` |
| F4 | Approve with a stale revision | `STALE_REVISION` |
| F5 | Approve with a different allocation digest | `ALLOCATION_MISMATCH` |
| F6 | Cancel a `COMMITTED` book | `TERMINAL` |
| F7 | Seal from a wallet that is not on the roster | `OWNER_MUST_BE_MEMBER` |

## G. Prepared book on the overview

| Step | Action | Expected | Pass |
| --- | --- | --- | --- |
| G1 | Open the overview and scroll to the prepared book | Title *Spring exhibition shared print run*, three roster entries, seven coalition rows | |
| G2 | Read the roster addresses | Organiser `0xc782a9…fd6246`, Studio `0x0794F5…e3abE`, Venue `0x62830D…652f`, shown shortened, full value in the tooltip only | |
| G3 | Read the state chip | *PREPARED* and *Not yet sealed on this deployment* while no roster wallet has sealed it | |
| G4 | Read the preview note | States that the figures are derived from the sample quotation and are not chain state | |
| G5 | Connect a wallet that is not on the roster | The primary action offers the prepared form rather than a seal | |
| G6 | Connect `0xc782a9…fd6246`, verify the source | The primary action becomes *Seal this book live* | |
| G7 | Seal | A real transaction; the page then shows the live state and routes to `#/live/0xc782…/spring-exhibition` | |
| G8 | Reload the overview | The chip now reports the chain state, not *PREPARED* | |
| G9 | Open the prepared form with no connected wallet | The form is seeded with the tag, quotation and all three default wallets | |

A prepared book that is already sealed must never be re-sealed; the journal's outstanding guard refuses a duplicate and the contract answers `ID_CONFLICT` for a changed specification.

## Sign-off

| Question | Answer |
| --- | --- |
| Sections A–D all pass? | |
| Live writes reached `COMMITTED`? | |
| Every negative path returned its documented code? | |
| Evidence written under `evidence/`? | |
| Tester and date | |
