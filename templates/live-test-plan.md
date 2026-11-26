# Live test plan

A checklist for exercising the deployed contract on the live network. Every step talks to the address recorded in
`deployment.json`. Nothing here is filled in from a previous run, and no result is pre-recorded: run it, then let the
commands write their own evidence.

## Before you start

- [ ] `deployment.json` reports `DEPLOYED` with a non-null address.
- [ ] `npx tsx scripts/verify.ts` re-hashes the local source and matches the deployed bytes.
- [ ] The signer funded for the run is available and `ENABLE_DEPLOY` / `ENABLE_WRITE` are unset until you need them.
- [ ] `templates/quotation.json` has been completed for this run, with distinct roster wallets.

## Positive path

| # | Action | Expected outcome | Evidence to keep |
| --- | --- | --- | --- |
| 1 | Seal the completed quotation under a fresh tag | Returns an owner-qualified book identifier, state `SEALED`, revision `0` | pending hash persisted before polling |
| 2 | Read the book back | Envelope matches the sealed input; `input_hash` is present | final receipt |
| 3 | Assess the book as a named member | State becomes `READY`, `REVIEW` or `BLOCKED`; revision `1` | `evidence/receipts/assess.json` |
| 4 | Read the proof | `costs[0]` is zero, charges sum to the grand-coalition cost, `rounding_order` is a permutation | — |
| 5 | Approve from each named wallet in turn | Revision increments per approval; last approval moves the state to `COMMITTED` | one receipt per approval |
| 6 | Read the committed book | `approvals` contains every roster wallet exactly once | final read-back |

## Negative path

| # | Action | Expected outcome |
| --- | --- | --- |
| 1 | Assess a book that is already assessed | `NOT_SEALED`, state unchanged |
| 2 | Approve while the state is `SEALED` | `NOT_READY` |
| 3 | Approve twice from the same wallet | `ALREADY_APPROVED` |
| 4 | Approve with a stale revision | `STALE_REVISION` |
| 5 | Approve with a different allocation digest | `ALLOCATION_MISMATCH` |
| 6 | Cancel a `COMMITTED` book | `TERMINAL` |
| 7 | Seal from a wallet that is not on the roster | `OWNER_MUST_BE_MEMBER` |

A rejected call that finalizes without mutating state is the expected result. Record the receipt either way.

## Interpretation paths

Force each of these by choosing the quotation deliberately for the run, not by editing stored evidence:

- **Review** — leave one coalition price unstated or ambiguous so at least one row is accepted as `UNKNOWN`. The book
  must report `REVIEW` with the unresolved masks and must expose no allocation.
- **Blocked by the benchmark** — quote a superadditive total so no nonnegative split can keep both singletons at or
  below their standalone price. The book must report `BLOCKED` with `NO_STABLE_INTEGER` and a non-empty `blockers` list.
- **Blocked by monotonicity** — quote a total below one of its subsets. The book must report `BLOCKED` with a
  `nonmonotone` witness before any split is attempted.

## After the run

- [ ] `npx tsx scripts/milestone.ts` reports the expected state distribution for the local signer.
- [ ] `evidence/live.json` contains one verified entry per operation, each bound to its own transaction hash.
- [ ] No address changed during the run. If it did, the diff of `deployment.json` is the record of that change.
- [ ] Delete `evidence/live.json` only when you intend to start a fresh sequence against a new deployment.
