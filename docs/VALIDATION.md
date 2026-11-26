# Validation

## Layers

| Layer | Command | What it proves |
| --- | --- | --- |
| Contract unit | `python3 -m unittest discover -s tests -v` | input schema, row grounding, allocation arithmetic, block conditions |
| SDK unit | `npx tsx --test tests/sdk.test.ts` | shared draft validation and coalition helpers match the contract |
| Frontend unit | `npx tsx --test tests/frontend.test.ts` | draft validation, journal guard, invitation parsing, release record |
| Schema checks | `npx tsx scripts/schema.ts` | the accepted key set and every documented rejection code |
| Source integrity | `npx tsx scripts/verify.ts` | deployed bytes equal the recorded release digest, and the local release source equals the deployed document |
| Receipt inspection | `npx tsx scripts/tx.ts <hash>` | status, agreement, consensus mode and fee fields of a specific transaction |

## Line endings

The deployment pipeline emits the contract with CRLF, so the deployed artifact and a freshly written local file differ in line endings and in nothing else. Two separate checks keep that honest:

1. `verifySource` hashes the bytes exactly as the chain returns them and compares that digest with `sourceSha256` in `deployment.json`. No normalisation, no trimming.
2. The local-versus-deployed content comparison normalises both sides with `sameSource`, which performs exactly one transformation — `\r\n` to `\n` — and nothing else.

A real content difference still fails. `scripts/record.ts` applies the same rule before writing, so it refuses to record a release it cannot reproduce.

## Recorded transcripts

| File | Produced by |
| --- | --- |
| `evidence/contract-tests.txt` | `python3 -m unittest discover -s tests -v` |
| `evidence/sdk-tests.txt` | `npx tsx --test tests/sdk.test.ts` |
| `evidence/source-verification.json` | `npx tsx scripts/verify.ts` |

Regenerate them by rerunning the commands; never edit them by hand.
| Live readback | `npx tsx scripts/milestone.ts` | configured address answers, protocol constants hold, books re-read |
| Live acceptance | `ENABLE_WRITE=… npx tsx scripts/live.ts` | real transactions move a book from `SEALED` to `COMMITTED` |
| Browser | `npx tsx scripts/verify-browser.ts` | the workspace reads latest-final state and never falls back to examples |

## What the contract tests assert

- `specification` rejects an unknown top-level key, duplicate member names, a zero address and a roster outside 2–4 members.
- `decode` rejects duplicate JSON keys and payloads over 150000 characters.
- `findings` requires exactly `2^n - 1` rows in ascending mask order and refuses a `KNOWN` cost whose quote is not a literal excerpt of the sealed quotation.
- `derive` returns `REVIEW` when any row is `UNKNOWN`, `BLOCKED` before splitting when the table is nonmonotone, `READY` with `SHAPLEY` when every coalition passes the benchmark, and `BLOCKED` with `NO_STABLE_INTEGER` when no nonnegative split fits.
- Efficiency, budget and solver invariants are asserted inside the contract itself, so a violated invariant aborts before state mutation.

## Reproducing a fixture

`examples/offline-fixtures.json` is regenerated from `derive()` rather than hand-edited:

```
python3 scripts/export_fixtures.py
```

The stored figures for the ready example are numerators `[80000, 110000, 62000]`, denominator `6` and charges `[13334, 18333, 10333]`, summing to the grand-coalition cost `42000` minor units. The blocked example reports `NO_STABLE_INTEGER` with two blockers. The review example reports unresolved masks `[2, 3]`.

## Live evidence

Evidence is written only by commands that talk to the network:

- `evidence/live.json` — the ordered live acceptance record, updated after each phase so an interrupted run resumes its original hash.
- `evidence/receipts/<operation>.json` — normalized receipts for each finalized operation.
- `artifacts/deployment.json` — the receipt-derived deployment record written alongside `deployment.json`.

Stored evidence is a transcript of what happened, not a source of truth for current state. Any current-state question is answered by reading the configured address again.

## Negative paths worth running live

1. `approve` while the book is `SEALED` must fail with `NOT_READY`.
2. A second `approve` from the same wallet must fail with `ALREADY_APPROVED`.
3. `assess` with a stale revision must fail with `STALE_REVISION`.
4. `cancel` after `COMMITTED` must fail with `TERMINAL`.
5. `seal` from a wallet that is not on the roster must fail with `OWNER_MUST_BE_MEMBER`.

Each of these finalizes without mutating state, which is the expected outcome.
